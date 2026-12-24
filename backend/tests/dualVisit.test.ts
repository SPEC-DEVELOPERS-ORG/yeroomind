import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { db } from "../src/config/db.js";
import {
  getMsUntilNextMidnightAddisAbaba,
  runDailyMaintenance,
} from "../src/jobs/dailyMaintenance.js";

describe("Phase 7 — Dual-Visit Lifecycle & Daily Maintenance", () => {
  const app = createApp();
  let officeId = "";
  let nidServiceId = "";
  let pkpServiceId = "";
  let supervisorCookie = "";
  let officerCookie = "";
  let createdRequestId: string | null = null;
  const createdTokenIds: string[] = [];

  beforeAll(async () => {
    process.env.DISABLE_RATE_LIMIT = "true";

    const office = await db("offices")
      .where({ code: "JM-NID-01" })
      .first<{ id: string }>();
    officeId = office.id;

    const services = await db("services").where({ office_id: officeId });
    nidServiceId = services.find((s: { prefix: string }) => s.prefix === "NID").id;
    pkpServiceId = services.find((s: { prefix: string }) => s.prefix === "PKP").id;

    const supLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "supervisor@yeroomind.gov.et", password: "Supervisor@123" });
    supervisorCookie = (supLogin.headers["set-cookie"][0] as string).split(";")[0];

    const offLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "officer@yeroomind.gov.et", password: "Officer@123" });
    officerCookie = (offLogin.headers["set-cookie"][0] as string).split(";")[0];
  });

  afterAll(async () => {
    if (createdRequestId) {
      await db("service_requests")
        .where({ id: createdRequestId })
        .update({ biometric_token_id: null, pickup_token_id: null, active_token_id: null });
    }
    if (createdTokenIds.length) {
      await db("queue_tokens").whereIn("id", createdTokenIds).del();
    }
    if (createdRequestId) {
      await db("service_requests").where({ id: createdRequestId }).del();
    }
    await db("daily_counters").whereIn("service_id", [nidServiceId, pkpServiceId]).del();
    await db("queue_events").where({ office_id: officeId }).del();
    delete process.env.DISABLE_RATE_LIMIT;
  });

  it("completes full dual-visit lifecycle: PENDING -> APPROVED -> PREPARING -> READY_FOR_PICKUP -> COMPLETED", async () => {
    // 1. Citizen submits PENDING request (no ticket issued)
    const submitRes = await request(app)
      .post(`/api/services/${nidServiceId}/requests`)
      .send({
        applicantName: "Lifecycle Citizen",
        phone: "0911444555",
        docsConfirmed: true,
        confirmedDocs: ["Existing ID", "Birth certificate"],
      });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.status).toBe("PENDING");
    expect(submitRes.body.request.biometricTokenId).toBeNull();
    createdRequestId = submitRes.body.requestId;
    const accessSecret = submitRes.body.accessSecret as string;

    // 2. Supervisor APPROVES -> mints Ticket 1 (BIOMETRIC)
    const approveRes = await request(app)
      .post(`/api/requests/${createdRequestId}/review`)
      .set("Cookie", supervisorCookie)
      .send({ decision: "APPROVE" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.request.status).toBe("APPROVED");
    expect(approveRes.body.biometricToken.visitPhase).toBe("BIOMETRIC");
    const ticket1Id = approveRes.body.biometricToken.id as string;
    createdTokenIds.push(ticket1Id);

    // 3. Officer calls, starts, and completes Ticket 1 -> auto-moves to PREPARING
    const call1 = await request(app)
      .post(`/api/services/${nidServiceId}/call-next`)
      .set("Cookie", officerCookie);
    expect(call1.status).toBe(200);
    expect(call1.body.id).toBe(ticket1Id);

    await request(app)
      .post(`/api/tokens/${ticket1Id}/actions`)
      .set("Cookie", officerCookie)
      .send({ action: "START_SERVICE" })
      .expect(200);

    await request(app)
      .post(`/api/tokens/${ticket1Id}/actions`)
      .set("Cookie", officerCookie)
      .send({ action: "COMPLETE" })
      .expect(200);

    const preparingRes = await request(app)
      .get(`/api/requests/${createdRequestId}`)
      .set("X-Access-Secret", accessSecret);
    expect(preparingRes.status).toBe(200);
    expect(preparingRes.body.request.status).toBe("PREPARING");
    expect(preparingRes.body.request.preparingSummary).toEqual({
      citizenName: "Lifecycle Citizen",
      serviceLabel: "New Biometric Enrollment",
      statusLabel: "Preparing",
    });

    // 4. Supervisor marks READY_FOR_PICKUP -> mints Ticket 2 (PICKUP) on PKP + READY notification
    const readyRes = await request(app)
      .post(`/api/requests/${createdRequestId}/progress`)
      .set("Cookie", supervisorCookie)
      .send({ action: "MARK_READY_FOR_PICKUP" });
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.request.status).toBe("READY_FOR_PICKUP");
    expect(readyRes.body.pickupToken.visitPhase).toBe("PICKUP");
    expect(readyRes.body.pickupToken.serviceId).toBe(pkpServiceId);
    expect(
      readyRes.body.request.notifications.some(
        (n: { stage: string }) => n.stage === "READY",
      ),
    ).toBe(true);
    const ticket2Id = readyRes.body.pickupToken.id as string;
    createdTokenIds.push(ticket2Id);

    // 5. Officer calls & completes Ticket 2 -> auto-moves to COMPLETED with preparingSummary === null
    const call2 = await request(app)
      .post(`/api/services/${pkpServiceId}/call-next`)
      .set("Cookie", officerCookie);
    expect(call2.status).toBe(200);
    expect(call2.body.id).toBe(ticket2Id);

    await request(app)
      .post(`/api/tokens/${ticket2Id}/actions`)
      .set("Cookie", officerCookie)
      .send({ action: "COMPLETE" })
      .expect(200);

    const finalRes = await request(app)
      .get(`/api/requests/${createdRequestId}`)
      .set("X-Access-Secret", accessSecret);
    expect(finalRes.status).toBe(200);
    expect(finalRes.body.request.status).toBe("COMPLETED");
    expect(finalRes.body.request.preparingSummary).toBeNull();
    expect(finalRes.body.request.activeTokenId).toBeNull();
  });

  it("dailyMaintenance expires old WAITING tokens and anonymizes 30+ day rows", async () => {
    const ms = getMsUntilNextMidnightAddisAbaba(new Date("2026-06-01T20:00:00Z"));
    // 20:00 UTC = 23:00 EAT -> 1 hour until midnight EAT
    expect(ms).toBe(60 * 60 * 1000);

    const oldDate = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
    const [oldTok] = await db("queue_tokens")
      .insert({
        office_id: officeId,
        service_id: nidServiceId,
        service_date: "2026-01-01",
        sequence_num: 8888,
        token_code: "NID-8888",
        status: "WAITING",
        applicant_name: "Old Citizen Name",
        phone_hash: "old-hash-value",
        phone_last4: "9999",
        access_hash: "old-access-hash",
        docs_confirmed: true,
        joined_at: oldDate,
      })
      .returning("id");
    createdTokenIds.push(oldTok.id);

    const [oldReq] = await db("service_requests")
      .insert({
        request_code: "REQ-OLD-888",
        office_id: officeId,
        service_id: nidServiceId,
        applicant_name: "Old Request Citizen",
        phone_hash: "old-req-hash",
        phone_last4: "8888",
        access_hash: "old-req-access",
        docs_confirmed: true,
        confirmed_docs: JSON.stringify(["ID"]),
        status: "COMPLETED",
        created_at: oldDate,
        updated_at: oldDate,
      })
      .returning("id");

    try {
      const result = await runDailyMaintenance();
      expect(result.expiredTokens).toBeGreaterThanOrEqual(1);
      expect(result.anonymizedTokens).toBeGreaterThanOrEqual(1);
      expect(result.anonymizedRequests).toBeGreaterThanOrEqual(1);

      const tokAfter = await db("queue_tokens")
        .select("status", "applicant_name", "phone_hash")
        .where({ id: oldTok.id })
        .first();
      expect(tokAfter.status).toBe("EXPIRED");
      expect(tokAfter.applicant_name).toBe("Anonymized");
      expect(tokAfter.phone_hash).toBe("ANONYMIZED");

      const reqAfter = await db("service_requests")
        .select("applicant_name", "phone_hash")
        .where({ id: oldReq.id })
        .first();
      expect(reqAfter.applicant_name).toBe("Anonymized");
      expect(reqAfter.phone_hash).toBe("ANONYMIZED");
    } finally {
      await db("service_requests").where({ id: oldReq.id }).del();
    }
  });
});
