import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { db } from "../src/config/db.js";
import { hashPassword } from "../src/utils/crypto.js";

// Disable HTTP rate limiter ONLY inside this concurrency stress test so
// 500 parallel joins actually reach the PostgreSQL atomic transaction layer.
process.env.DISABLE_RATE_LIMIT = "true";

describe("Phase 7 — Concurrency Stress Tests", () => {
  const app = createApp();
  let testOfficeId = "";
  let testServiceId = "";
  let testOfficerId = "";
  let officerCookie = "";
  const testBoothIds: string[] = [];

  beforeAll(async () => {
    const [office] = await db("offices")
      .insert({
        name: "Concurrency Test Center",
        code: "TST-CONC-01",
        location: "Test City",
        timezone: "Africa/Addis_Ababa",
        is_open: true,
        is_active: true,
      })
      .returning("id");
    testOfficeId = office.id;

    const [service] = await db("services")
      .insert({
        office_id: testOfficeId,
        name: "Concurrency Service",
        prefix: "CONC",
        daily_cap: 1000,
        default_duration_mins: 5,
        required_docs: JSON.stringify(["ID"]),
        status: "OPEN",
      })
      .returning("id");
    testServiceId = service.id;

    const pwHash = await hashPassword("Officer@123");
    const [officer] = await db("staff_users")
      .insert({
        office_id: testOfficeId,
        full_name: "Concurrency Officer",
        email: "conc-officer@test.local",
        password_hash: pwHash,
        role: "BOOTH_OFFICER",
        is_active: true,
      })
      .returning("id");
    testOfficerId = officer.id;

    // Create 100 ACTIVE booths so all 100 parallel call-next calls can compete simultaneously
    const boothRows = await db("booths")
      .insert(
        Array.from({ length: 100 }, (_, i) => ({
          office_id: testOfficeId,
          service_id: testServiceId,
          booth_number: i + 1,
          label: `Booth ${i + 1}`,
          status: "ACTIVE",
        })),
      )
      .returning("id");
    for (const row of boothRows) {
      testBoothIds.push(row.id);
    }

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "conc-officer@test.local", password: "Officer@123" });
    expect(loginRes.status).toBe(200);
    officerCookie = (loginRes.headers["set-cookie"][0] as string).split(";")[0];
  });

  afterAll(async () => {
    if (testServiceId) {
      await db("queue_tokens").where({ service_id: testServiceId }).del();
      await db("daily_counters").where({ service_id: testServiceId }).del();
    }
    if (testBoothIds.length) {
      await db("booths").whereIn("id", testBoothIds).del();
    }
    if (testOfficeId) {
      await db("queue_events").where({ office_id: testOfficeId }).del();
    }
    if (testOfficerId) {
      await db("staff_users").where({ id: testOfficerId }).del();
    }
    if (testServiceId) {
      await db("services").where({ id: testServiceId }).del();
    }
    if (testOfficeId) {
      await db("offices").where({ id: testOfficeId }).del();
    }
    delete process.env.DISABLE_RATE_LIMIT;
  });

  it("handles 500 parallel joins with 0 duplicate tokenCodes", async () => {
    const TOTAL = 500;
    const responses = await Promise.all(
      Array.from({ length: TOTAL }, (_, idx) =>
        request(app)
          .post(`/api/services/${testServiceId}/join`)
          .send({
            applicantName: `Citizen ${idx}`,
            phone: `09${String(10000000 + idx)}`,
            docsConfirmed: true,
          }),
      ),
    );

    const tokenCodes = new Set<string>();
    const tokenIds = new Set<string>();

    for (const res of responses) {
      expect(res.status).toBe(201);
      expect(res.body.tokenCode).toMatch(/^CONC-\d{3,}$/);
      expect(tokenCodes.has(res.body.tokenCode)).toBe(false);
      expect(tokenIds.has(res.body.tokenId)).toBe(false);
      tokenCodes.add(res.body.tokenCode);
      tokenIds.add(res.body.tokenId);
    }

    expect(tokenCodes.size).toBe(TOTAL);
  });

  it("handles 100 parallel call-next requests with 0 double-called tokens", async () => {
    const TOTAL = 100;
    const responses = await Promise.all(
      Array.from({ length: TOTAL }, () =>
        request(app)
          .post(`/api/services/${testServiceId}/call-next`)
          .set("Cookie", officerCookie),
      ),
    );

    const calledTokenIds = new Set<string>();
    const usedBoothIds = new Set<string>();
    let calledCount = 0;

    for (const res of responses) {
      expect([200, 409]).toContain(res.status);
      if (res.status === 200 && res.body && res.body.id) {
        calledCount += 1;
        expect(calledTokenIds.has(res.body.id)).toBe(false);
        expect(usedBoothIds.has(res.body.boothId)).toBe(false);
        calledTokenIds.add(res.body.id);
        usedBoothIds.add(res.body.boothId);
      }
    }

    expect(calledCount).toBeGreaterThan(0);
    expect(calledTokenIds.size).toBe(calledCount);
    expect(usedBoothIds.size).toBe(calledCount);

    // Confirm directly in PostgreSQL that zero tokens share a booth_id among active statuses
    const dupBooths = await db("queue_tokens")
      .select("booth_id")
      .where({ service_id: testServiceId })
      .whereIn("status", ["CALLED", "RECALLED", "IN_SERVICE"])
      .groupBy("booth_id")
      .havingRaw("COUNT(*) > 1");
    expect(dupBooths.length).toBe(0);
  });
});
