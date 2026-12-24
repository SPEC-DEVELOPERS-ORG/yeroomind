import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { db } from "../src/config/db.js";
import { hashPassword } from "../src/utils/crypto.js";

async function loginCookie(
  app: ReturnType<typeof createApp>,
  email: string,
  password: string,
): Promise<string> {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password });
  expect(res.status).toBe(200);
  return (res.headers["set-cookie"][0] as string).split(";")[0];
}

describe("Phase 7 — Authorization Matrix & Rate Limiting", () => {
  const app = createApp();
  let officeAId = "";
  let officeBId = "";
  let serviceAId = "";
  let serviceBId = "";
  let boothBId = "";
  let adminCookie = "";
  let managerACookie = "";
  let supervisorACookie = "";
  let officerACookie = "";
  const createdUserIds: string[] = [];
  const createdOfficeIds: string[] = [];
  const createdTokenIds: string[] = [];

  beforeAll(async () => {
    delete process.env.DISABLE_RATE_LIMIT;

    const officeA = await db("offices")
      .where({ code: "JM-NID-01" })
      .first<{ id: string }>();
    expect(officeA).toBeTruthy();
    officeAId = officeA.id;

    const serviceA = await db("services")
      .where({ office_id: officeAId, prefix: "NID" })
      .first<{ id: string }>();
    serviceAId = serviceA.id;

    const [officeB] = await db("offices")
      .insert({
        name: "Authz Isolation Center",
        code: "TST-AUTHZ-02",
        location: "Other City",
        timezone: "Africa/Addis_Ababa",
        is_open: true,
        is_active: true,
      })
      .returning("id");
    officeBId = officeB.id;
    createdOfficeIds.push(officeBId);

    const [serviceB] = await db("services")
      .insert({
        office_id: officeBId,
        name: "Other Office Service",
        prefix: "OTH",
        daily_cap: 100,
        default_duration_mins: 8,
        required_docs: JSON.stringify(["ID"]),
        status: "OPEN",
      })
      .returning("id");
    serviceBId = serviceB.id;

    const [boothB] = await db("booths")
      .insert({
        office_id: officeBId,
        service_id: serviceBId,
        booth_number: 1,
        label: "Other Booth 1",
        status: "ACTIVE",
      })
      .returning("id");
    boothBId = boothB.id;

    // Ensure seeded accounts work
    adminCookie = await loginCookie(
      app,
      process.env.SEED_ADMIN_EMAIL || "admin@yeroomind.gov.et",
      process.env.SEED_ADMIN_PASSWORD || "Admin@123",
    );
    managerACookie = await loginCookie(
      app,
      "manager@yeroomind.gov.et",
      "Manager@123",
    );
    supervisorACookie = await loginCookie(
      app,
      "supervisor@yeroomind.gov.et",
      "Supervisor@123",
    );
    officerACookie = await loginCookie(
      app,
      "officer@yeroomind.gov.et",
      "Officer@123",
    );

    // Extra user solely to test login failure rate limiting without locking seeded users
    const pwHash = await hashPassword("Temp@1234");
    const [tempUser] = await db("staff_users")
      .insert({
        office_id: officeBId,
        full_name: "Rate Limit Test User",
        email: "ratelimit-test@yeroomind.gov.et",
        password_hash: pwHash,
        role: "BOOTH_OFFICER",
        is_active: true,
      })
      .returning("id");
    createdUserIds.push(tempUser.id);
  });

  afterAll(async () => {
    if (createdTokenIds.length) {
      await db("queue_tokens").whereIn("id", createdTokenIds).del();
    }
    if (serviceAId) {
      await db("daily_counters").where({ service_id: serviceAId }).del();
    }
    if (serviceBId) {
      await db("queue_tokens").where({ service_id: serviceBId }).del();
      await db("daily_counters").where({ service_id: serviceBId }).del();
    }
    if (boothBId) {
      await db("booths").where({ id: boothBId }).del();
    }
    if (createdUserIds.length) {
      await db("staff_users").whereIn("id", createdUserIds).del();
    }
    if (createdOfficeIds.length) {
      await db("queue_events").whereIn("office_id", createdOfficeIds).del();
      await db("services").whereIn("office_id", createdOfficeIds).del();
      await db("offices").whereIn("id", createdOfficeIds).del();
    }
    if (officeAId) {
      await db("queue_events")
        .where({ office_id: officeAId, actor: "CITIZEN", type: "TOKEN_JOINED" })
        .del();
    }
  });

  it("rejects unauthenticated access with 401 UNAUTHORIZED", async () => {
    const res1 = await request(app).get("/api/admin/overview");
    expect(res1.status).toBe(401);
    expect(res1.body.code).toBe("UNAUTHORIZED");

    const res2 = await request(app).get(`/api/manager/offices/${officeAId}/overview`);
    expect(res2.status).toBe(401);
    expect(res2.body.code).toBe("UNAUTHORIZED");

    const res3 = await request(app).get("/api/centers/current/supervisor");
    expect(res3.status).toBe(401);
    expect(res3.body.code).toBe("UNAUTHORIZED");
  });

  it("enforces role matrix (wrong-role -> 403 FORBIDDEN)", async () => {
    const nonAdmins = [managerACookie, supervisorACookie, officerACookie];
    for (const cookie of nonAdmins) {
      const res = await request(app)
        .get("/api/admin/overview")
        .set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("FORBIDDEN");
    }

    const nonManagers = [adminCookie, supervisorACookie, officerACookie];
    for (const cookie of nonManagers) {
      const res = await request(app)
        .get(`/api/manager/offices/${officeAId}/overview`)
        .set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("FORBIDDEN");
    }

    // Officer cannot modify automation config
    const cfgRes = await request(app)
      .patch("/api/automation/config")
      .set("Cookie", officerACookie)
      .send({ recallLimit: 1 });
    expect(cfgRes.status).toBe(403);
    expect(cfgRes.body.code).toBe("FORBIDDEN");

    // Admin cannot call supervisor endpoint
    const supRes = await request(app)
      .get("/api/centers/current/supervisor")
      .set("Cookie", adminCookie);
    expect(supRes.status).toBe(403);
    expect(supRes.body.code).toBe("FORBIDDEN");
  });

  it("enforces cross-office isolation (403 FORBIDDEN)", async () => {
    const mgrCross = await request(app)
      .get(`/api/manager/offices/${officeBId}/overview`)
      .set("Cookie", managerACookie);
    expect(mgrCross.status).toBe(403);
    expect(mgrCross.body.code).toBe("FORBIDDEN");

    const supCrossService = await request(app)
      .put(`/api/services/${serviceBId}`)
      .set("Cookie", supervisorACookie)
      .send({ dailyCap: 99 });
    expect(supCrossService.status).toBe(403);
    expect(supCrossService.body.code).toBe("FORBIDDEN");

    const offCrossCall = await request(app)
      .post(`/api/services/${serviceBId}/call-next`)
      .set("Cookie", officerACookie);
    expect(offCrossCall.status).toBe(403);
    expect(offCrossCall.body.code).toBe("FORBIDDEN");

    const offCrossBooth = await request(app)
      .patch(`/api/booths/${boothBId}/status`)
      .set("Cookie", officerACookie)
      .send({ status: "PAUSED" });
    expect(offCrossBooth.status).toBe(403);
    expect(offCrossBooth.body.code).toBe("FORBIDDEN");

    const supCrossQuery = await request(app)
      .get(`/api/centers/current/supervisor?officeId=${officeBId}`)
      .set("Cookie", supervisorACookie);
    expect(supCrossQuery.status).toBe(403);
    expect(supCrossQuery.body.code).toBe("FORBIDDEN");
  });

  it("rate-limits failed logins: 5 failures -> 6th returns 429 RATE_LIMITED", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "ratelimit-test@yeroomind.gov.et", password: "wrong" });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .send({ email: "ratelimit-test@yeroomind.gov.et", password: "wrong" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("RATE_LIMITED");
  });

  it("rate-limits citizen joins: 5 requests / IP -> 6th returns 429 RATE_LIMITED", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post(`/api/services/${serviceAId}/join`)
        .send({
          applicantName: `Rate Citizen ${i}`,
          phone: `09887766${String(i).padStart(2, "0")}`,
          docsConfirmed: true,
        });
      expect(res.status).toBe(201);
      createdTokenIds.push(res.body.tokenId);
    }

    const blocked = await request(app)
      .post(`/api/services/${serviceAId}/join`)
      .send({
        applicantName: "Rate Citizen Blocked",
        phone: "0988776699",
        docsConfirmed: true,
      });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("RATE_LIMITED");
  });
});
