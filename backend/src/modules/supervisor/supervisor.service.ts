import crypto from "node:crypto";
import type { Knex } from "knex";
import { db } from "../../config/db.js";
import type { AuthenticatedStaff } from "../../middleware/auth.js";
import { getCenterLocalDate } from "../../utils/dateTime.js";
import { AppError } from "../../utils/errors.js";
import {
  mapBoothRow,
  mapServiceRow,
  UUID_PARAM_REGEX,
  type BoothDto,
  type BoothRow,
  type ServiceDto,
  type ServiceRow,
  type ServiceStatus,
} from "../../utils/platformMappers.js";
import {
  enrichTokenById,
  getServiceRequestDtoById,
  listCenterServiceRequests,
  type CenterAnnouncementDto,
  type CenterDto,
  type QueueCallDto,
  type ServiceRequestDetailDto,
  type ServiceRequestDto,
  type ServiceRequestStatus,
  type TokenDto,
  type TokenStatus,
  type VisitPhase,
} from "../citizen/citizen.service.js";
import {
  calculateEwtMinutes,
  getEffectiveDurationMins,
} from "../ewt/ewt.service.js";
import type {
  AutomationConfigInput,
  ProgressRequestInput,
  ReviewDecisionInput,
  UpdateSupervisorServiceInput,
} from "./supervisor.schema.js";

export interface DailyStatsDto {
  date: string;
  tokensIssued: number;
  completed: number;
  noShowRate: number;
  missingDocsRate: number;
  averageWaitMinutes: number;
  averageCaptureMinutes: number;
}

export interface QueueAutomationConfigDto {
  autoCallEnabled: boolean;
  responseTimeoutSeconds: number;
  recallLimit: number;
}

export interface ServiceQueueSummaryDto {
  serviceId: string;
  status: ServiceStatus;
  waitingCount: number;
  calledCount: number;
  inServiceCount: number;
  completedCount: number;
  noShowCount: number;
  deferredCount: number;
  activeBooths: number;
  ewtMinutes: number | "unavailable";
  current: QueueCallDto[];
  nextWaiting: string[];
}

export interface QueueEventDto {
  id: string;
  at: string;
  type: string;
  actor: "AUTOMATION" | "SUPERVISOR" | "STAFF" | "CITIZEN";
  serviceId: string | null;
  tokenCode: string | null;
  boothNumber: number | null;
}

export interface SupervisorDataDto {
  center: CenterDto;
  services: ServiceDto[];
  booths: BoothDto[];
  stats: DailyStatsDto;
  tokens: TokenDto[];
  queues: ServiceQueueSummaryDto[];
  events: QueueEventDto[];
  requests: ServiceRequestDto[];
  config: QueueAutomationConfigDto;
  version: number;
  generatedAt: string;
}

interface OfficeFullRow {
  id: string;
  name: string;
  code: string;
  location: string;
  timezone: string;
  is_open: boolean;
  is_active: boolean;
  announcement: CenterAnnouncementDto | null;
  auto_call_enabled: boolean;
  response_timeout_seconds: number;
  recall_limit: number;
}

interface ServiceRequestRawRow {
  id: string;
  request_code: string;
  office_id: string;
  service_id: string;
  pickup_service_id: string | null;
  applicant_name: string;
  phone_hash: string;
  phone_last4: string;
  access_hash: string;
  status: ServiceRequestStatus;
  biometric_token_id: string | null;
  pickup_token_id: string | null;
  active_token_id: string | null;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toIsoOrNull(value: Date | string | null): string | null {
  return value === null || value === undefined ? null : toIso(value);
}

function toDateString(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function staffEventActor(
  user: AuthenticatedStaff,
): "SUPERVISOR" | "STAFF" {
  return user.role === "SUPERVISOR" || user.role === "OFFICE_MANAGER"
    ? "SUPERVISOR"
    : "STAFF";
}

function requireStaffOfficeId(user: AuthenticatedStaff): string {
  if (!user.officeId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "No office is assigned to this staff account.",
    );
  }
  return user.officeId;
}

function minutesBetween(
  from: Date | string | null,
  to: Date | string | null,
): number | null {
  if (!from || !to) return null;
  const start = from instanceof Date ? from.getTime() : Date.parse(from);
  const end = to instanceof Date ? to.getTime() : Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }
  return (end - start) / 60_000;
}

function averageRounded(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

function parseAnnouncement(raw: unknown): CenterAnnouncementDto | null {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (
      typeof obj.id === "string" &&
      typeof obj.message === "string" &&
      typeof obj.updatedAt === "string"
    ) {
      return {
        id: obj.id,
        message: obj.message,
        updatedAt: obj.updatedAt,
      };
    }
  }
  return null;
}

async function getOfficeOrThrow(
  officeId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<OfficeFullRow> {
  const office = (await conn("offices")
    .select(
      "id",
      "name",
      "code",
      "location",
      "timezone",
      "is_open",
      "is_active",
      "announcement",
      "auto_call_enabled",
      "response_timeout_seconds",
      "recall_limit",
    )
    .where({ id: officeId })
    .first()) as OfficeFullRow | undefined;

  if (!office) {
    throw new AppError(404, "CENTER_NOT_FOUND", "Enrollment center not found.");
  }
  return office;
}

// ---------- Shared Dual-Visit Helpers (also reused by booths.service.ts) ----------

export async function pushRequestNotification(
  trx: Knex.Transaction,
  params: {
    requestId: string;
    officeId: string;
    serviceId: string;
    stage: "READY" | "COME_ON";
    visitPhase: VisitPhase;
    title: string;
    message: string;
    tokenCode: string | null;
    boothNumber: number | null;
    actor: "SUPERVISOR" | "STAFF" | "AUTOMATION";
  },
): Promise<void> {
  await trx("citizen_notifications").insert({
    request_id: params.requestId,
    stage: params.stage,
    visit_phase: params.visitPhase,
    title: params.title,
    message: params.message,
    token_code: params.tokenCode,
    booth_number: params.boothNumber,
  });

  await trx("queue_events").insert({
    office_id: params.officeId,
    type: params.stage === "READY" ? "NOTIFICATION_READY" : "NOTIFICATION_COME_ON",
    actor: params.actor,
    service_id: params.serviceId,
    token_code: params.tokenCode,
    booth_number: params.boothNumber,
  });
}

export async function notifyComeOnForToken(
  trx: Knex.Transaction,
  token: {
    id: string;
    office_id: string;
    service_id: string;
    request_id: string | null;
    visit_phase: VisitPhase | null;
    token_code: string;
  },
  boothNumber: number | null,
  actor: "SUPERVISOR" | "STAFF",
): Promise<void> {
  if (!token.request_id) return;

  const visitPhase: VisitPhase = token.visit_phase ?? "BIOMETRIC";
  const boothLabel =
    boothNumber !== null
      ? visitPhase === "PICKUP"
        ? `Pickup Desk / Booth ${boothNumber}`
        : `Booth ${boothNumber}`
      : "your assigned booth";

  await pushRequestNotification(trx, {
    requestId: token.request_id,
    officeId: token.office_id,
    serviceId: token.service_id,
    stage: "COME_ON",
    visitPhase,
    title:
      visitPhase === "PICKUP"
        ? `Come on — Collect your ID at ${boothLabel}`
        : `Come on — Proceed to ${boothLabel}`,
    message:
      visitPhase === "PICKUP"
        ? `Ticket ${token.token_code} is called! Come now to ${boothLabel} to collect your prepared National ID.`
        : `Ticket ${token.token_code} is called! Please come immediately to ${boothLabel} for biometric enrollment.`,
    tokenCode: token.token_code,
    boothNumber,
    actor,
  });
}

export async function syncRequestAfterTokenCompletion(
  trx: Knex.Transaction,
  token: {
    id: string;
    office_id: string;
    service_id: string;
    request_id: string | null;
    token_code: string;
  },
  boothNumber: number | null,
  user: AuthenticatedStaff,
): Promise<void> {
  if (!token.request_id) return;

  const reqRow = (await trx("service_requests as sr")
    .join("services as s", "s.id", "sr.service_id")
    .select(
      "sr.id",
      "sr.status",
      "sr.applicant_name",
      "sr.biometric_token_id",
      "sr.pickup_token_id",
      "sr.service_id",
      "sr.pickup_service_id",
      "s.name as service_name",
    )
    .where("sr.id", token.request_id)
    .forUpdate("sr")
    .first()) as
    | {
        id: string;
        status: ServiceRequestStatus;
        applicant_name: string;
        biometric_token_id: string | null;
        pickup_token_id: string | null;
        service_id: string;
        pickup_service_id: string | null;
        service_name: string;
      }
    | undefined;

  if (!reqRow) return;

  const eventActor = staffEventActor(user);

  if (reqRow.status === "APPROVED" && reqRow.biometric_token_id === token.id) {
    const preparingSummary = {
      citizenName: reqRow.applicant_name,
      serviceLabel: reqRow.service_name,
      statusLabel: "Preparing",
    };

    await trx("service_requests")
      .where({ id: reqRow.id })
      .update({
        status: "PREPARING",
        active_token_id: null,
        preparing_started_at: trx.fn.now(),
        preparing_summary: JSON.stringify(preparingSummary),
        updated_at: trx.fn.now(),
      });

    await trx("service_request_audits").insert({
      request_id: reqRow.id,
      from_status: "APPROVED",
      to_status: "PREPARING",
      actor_name: user.name,
      actor_role: user.role,
      note: `Biometric enrollment ticket ${token.token_code} completed; ID card is now preparing.`,
    });

    await trx("queue_events").insert({
      office_id: token.office_id,
      type: "REQUEST_PREPARING",
      actor: eventActor,
      service_id: reqRow.service_id,
      token_code: token.token_code,
      booth_number: boothNumber,
    });
    return;
  }

  if (
    reqRow.status === "READY_FOR_PICKUP" &&
    reqRow.pickup_token_id === token.id
  ) {
    await trx("service_requests")
      .where({ id: reqRow.id })
      .update({
        status: "COMPLETED",
        active_token_id: null,
        preparing_summary: null,
        completed_by: user.name,
        completed_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      });

    await trx("service_request_audits").insert({
      request_id: reqRow.id,
      from_status: "READY_FOR_PICKUP",
      to_status: "COMPLETED",
      actor_name: user.name,
      actor_role: user.role,
      note: `Pickup ticket ${token.token_code} completed; National ID delivered to citizen.`,
    });

    await trx("queue_events").insert({
      office_id: token.office_id,
      type: "REQUEST_COMPLETED",
      actor: eventActor,
      service_id: reqRow.pickup_service_id ?? reqRow.service_id,
      token_code: token.token_code,
      booth_number: boothNumber,
    });
  }
}

async function mintLinkedToken(
  trx: Knex.Transaction,
  params: {
    serviceId: string;
    officeId: string;
    timezone: string;
    request: ServiceRequestRawRow;
    visitPhase: VisitPhase;
    actor: "SUPERVISOR" | "STAFF";
  },
): Promise<{ tokenId: string; tokenCode: string }> {
  const service = (await trx("services")
    .select("id", "prefix", "daily_cap", "status")
    .where({ id: params.serviceId, office_id: params.officeId })
    .forUpdate()
    .first()) as
    | { id: string; prefix: string; daily_cap: number; status: ServiceStatus }
    | undefined;

  if (!service) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Target service not found.");
  }

  const serviceDate = getCenterLocalDate(params.timezone);

  await trx.raw(
    `INSERT INTO daily_counters (service_id, service_date, last_seq)
     VALUES (?, ?, 0)
     ON CONFLICT (service_id, service_date) DO NOTHING`,
    [service.id, serviceDate],
  );

  const counterRow = await trx("daily_counters")
    .select("last_seq")
    .where({ service_id: service.id, service_date: serviceDate })
    .forUpdate()
    .first<{ last_seq: number }>();

  const issuedRow = await trx("queue_tokens")
    .where({ service_id: service.id, service_date: serviceDate })
    .count<{ count: string }>("id as count")
    .first();

  if (service.daily_cap > 0 && Number(issuedRow?.count ?? 0) >= service.daily_cap) {
    throw new AppError(
      409,
      "CAP_REACHED",
      "This service has reached its daily ticket limit.",
    );
  }

  const nextSeq = Number(counterRow?.last_seq ?? 0) + 1;
  const tokenCode = `${service.prefix}-${String(nextSeq).padStart(3, "0")}`;

  let createdId: string;
  try {
    const [created] = (await trx("queue_tokens")
      .insert({
        office_id: params.officeId,
        service_id: service.id,
        request_id: params.request.id,
        visit_phase: params.visitPhase,
        service_date: serviceDate,
        sequence_num: nextSeq,
        token_code: tokenCode,
        status: "WAITING",
        applicant_name: params.request.applicant_name,
        phone_hash: params.request.phone_hash,
        phone_last4: params.request.phone_last4,
        access_hash: params.request.access_hash,
        docs_confirmed: true,
      })
      .returning("id")) as Array<{ id: string }>;
    createdId = created.id;
  } catch (error) {
    const pgErr = error as { code?: string; constraint?: string };
    if (pgErr?.code === "23505" && pgErr?.constraint === "ux_one_active") {
      throw new AppError(
        409,
        "DUPLICATE_TOKEN",
        "This citizen already has an active ticket in the target queue today.",
      );
    }
    throw error;
  }

  await trx("daily_counters")
    .where({ service_id: service.id, service_date: serviceDate })
    .update({ last_seq: nextSeq });

  await trx("queue_events").insert({
    office_id: params.officeId,
    type: "TOKEN_JOINED",
    actor: params.actor,
    service_id: service.id,
    token_code: tokenCode,
    booth_number: null,
  });

  return { tokenId: createdId, tokenCode };
}

async function buildServiceRequestDetail(
  requestId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<ServiceRequestDetailDto> {
  const request = await getServiceRequestDtoById(requestId, conn);

  const biometricToken = request.biometricTokenId
    ? await enrichTokenById(request.biometricTokenId, conn)
    : null;
  const pickupToken = request.pickupTokenId
    ? await enrichTokenById(request.pickupTokenId, conn)
    : null;

  let activeToken: TokenDto | null = null;
  if (request.activeTokenId) {
    if (request.activeTokenId === biometricToken?.id) {
      activeToken = biometricToken;
    } else if (request.activeTokenId === pickupToken?.id) {
      activeToken = pickupToken;
    } else {
      activeToken = await enrichTokenById(request.activeTokenId, conn);
    }
  }

  return {
    request,
    activeToken,
    biometricToken,
    pickupToken,
  };
}

// ---------- Supervisor Overview & Config ----------

export async function getSupervisorData(
  user: AuthenticatedStaff,
  requestedOfficeId?: string,
): Promise<SupervisorDataDto> {
  const staffOfficeId = requireStaffOfficeId(user);
  if (requestedOfficeId && requestedOfficeId.trim() !== staffOfficeId) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this office.");
  }

  const office = await getOfficeOrThrow(staffOfficeId);
  const today = getCenterLocalDate(office.timezone);

  const serviceRows = (await db("services")
    .select(
      "id",
      "office_id",
      "name",
      "prefix",
      "daily_cap",
      "default_duration_mins",
      "required_docs",
      "status",
    )
    .where({ office_id: office.id })
    .orderBy("created_at", "asc")) as ServiceRow[];

  const boothRows = (await db("booths")
    .select(
      "id",
      "office_id",
      "service_id",
      "booth_number",
      "label",
      "assigned_officer_id",
      "status",
    )
    .where({ office_id: office.id })
    .orderBy("booth_number", "asc")) as BoothRow[];

  const tokenRows = (await db("queue_tokens as t")
    .leftJoin("booths as b", "b.id", "t.booth_id")
    .select(
      "t.id",
      "t.service_id",
      "t.request_id",
      "t.visit_phase",
      "t.service_date",
      "t.sequence_num",
      "t.token_code",
      "t.booth_id",
      "b.booth_number",
      "t.status",
      "t.applicant_name",
      "t.phone_last4",
      "t.recall_count",
      "t.rescheduled_count",
      "t.joined_at",
      "t.called_at",
      "t.started_at",
      "t.completed_at",
    )
    .where("t.office_id", office.id)
    .andWhere("t.service_date", today)
    .orderBy("t.sequence_num", "asc")) as Array<{
    id: string;
    service_id: string;
    request_id: string | null;
    visit_phase: VisitPhase | null;
    service_date: Date | string;
    sequence_num: number;
    token_code: string;
    booth_id: string | null;
    booth_number: number | null;
    status: TokenStatus;
    applicant_name: string;
    phone_last4: string;
    recall_count: number;
    rescheduled_count: number;
    joined_at: Date | string;
    called_at: Date | string | null;
    started_at: Date | string | null;
    completed_at: Date | string | null;
  }>;

  const eventRows = (await db("queue_events")
    .select("id", "at", "type", "actor", "service_id", "token_code", "booth_number")
    .where({ office_id: office.id })
    .orderBy("at", "desc")
    .limit(150)) as Array<{
    id: string;
    at: Date | string;
    type: string;
    actor: QueueEventDto["actor"];
    service_id: string | null;
    token_code: string | null;
    booth_number: number | null;
  }>;

  const versionRow = await db("queue_events")
    .where({ office_id: office.id })
    .count<{ count: string }>("id as count")
    .first();

  const requests = await listCenterServiceRequests(office.code);

  const serviceById = new Map<string, ServiceRow>(
    serviceRows.map((s) => [s.id, s]),
  );

  const activeBoothsByService = new Map<string, number>();
  for (const b of boothRows) {
    if (b.status === "ACTIVE") {
      activeBoothsByService.set(
        b.service_id,
        (activeBoothsByService.get(b.service_id) ?? 0) + 1,
      );
    }
  }

  const effectiveDurationByService = new Map<string, number>();
  for (const s of serviceRows) {
    const dur = await getEffectiveDurationMins(s.id, s.default_duration_mins);
    effectiveDurationByService.set(s.id, dur);
  }

  const waitingCountByService = new Map<string, number>();
  for (const t of tokenRows) {
    if (t.status === "WAITING") {
      waitingCountByService.set(
        t.service_id,
        (waitingCountByService.get(t.service_id) ?? 0) + 1,
      );
    }
  }

  const waitingPositionCounter = new Map<string, number>();
  const tokens: TokenDto[] = tokenRows.map((t) => {
    const svc = serviceById.get(t.service_id);
    const activeBooths = activeBoothsByService.get(t.service_id) ?? 0;
    const queueTotal = waitingCountByService.get(t.service_id) ?? 0;
    const duration =
      effectiveDurationByService.get(t.service_id) ??
      svc?.default_duration_mins ??
      8;

    let applicantsAhead = 0;
    if (t.status === "WAITING") {
      applicantsAhead = waitingPositionCounter.get(t.service_id) ?? 0;
      waitingPositionCounter.set(t.service_id, applicantsAhead + 1);
    }

    const ewtMinutes =
      t.status === "WAITING"
        ? calculateEwtMinutes(
            svc?.status ?? "CLOSED",
            duration,
            activeBooths,
            applicantsAhead,
          )
        : t.status === "CALLED" ||
            t.status === "RECALLED" ||
            t.status === "IN_SERVICE"
          ? 0
          : "unavailable";

    const dto: TokenDto = {
      id: t.id,
      centerCode: office.code,
      centerName: office.name,
      serviceId: t.service_id,
      serviceName: svc?.name ?? "",
      serviceDate: toDateString(t.service_date),
      sequenceNum: t.sequence_num,
      tokenCode: t.token_code,
      boothId: t.booth_id,
      boothNumber: t.booth_number ?? null,
      status: t.status,
      applicantsAhead,
      queueTotal,
      activeBooths,
      serviceDurationMins: duration,
      ewtMinutes,
      recallCount: t.recall_count,
      rescheduledCount: t.rescheduled_count,
      joinedAt: toIso(t.joined_at),
      calledAt: toIsoOrNull(t.called_at),
      startedAt: toIsoOrNull(t.started_at),
      completedAt: toIsoOrNull(t.completed_at),
      applicantName: t.applicant_name,
      phoneLast4: t.phone_last4.trim(),
    };
    if (t.request_id) dto.requestId = t.request_id;
    if (t.visit_phase) dto.visitPhase = t.visit_phase;
    return dto;
  });

  const queues: ServiceQueueSummaryDto[] = serviceRows.map((svc) => {
    const svcTokens = tokens.filter((t) => t.serviceId === svc.id);
    const waiting = svcTokens.filter((t) => t.status === "WAITING");
    const called = svcTokens.filter(
      (t) => t.status === "CALLED" || t.status === "RECALLED",
    );
    const inService = svcTokens.filter((t) => t.status === "IN_SERVICE");
    const completed = svcTokens.filter((t) => t.status === "COMPLETED");
    const noShow = svcTokens.filter((t) => t.status === "NO_SHOW");
    const deferred = svcTokens.filter((t) => t.status === "DEFERRED_DOCS");
    const activeBooths = activeBoothsByService.get(svc.id) ?? 0;
    const duration =
      effectiveDurationByService.get(svc.id) ?? svc.default_duration_mins;

    const current: QueueCallDto[] = [...called, ...inService]
      .sort((a, b) => Date.parse(a.calledAt ?? "") - Date.parse(b.calledAt ?? ""))
      .map((t) => ({
        tokenCode: t.tokenCode,
        boothNumber: t.boothNumber,
        status: t.status as "CALLED" | "RECALLED" | "IN_SERVICE",
        at: t.calledAt ?? t.joinedAt,
        recallCount: t.recallCount,
      }));

    return {
      serviceId: svc.id,
      status: svc.status,
      waitingCount: waiting.length,
      calledCount: called.length,
      inServiceCount: inService.length,
      completedCount: completed.length,
      noShowCount: noShow.length,
      deferredCount: deferred.length,
      activeBooths,
      ewtMinutes: calculateEwtMinutes(
        svc.status,
        duration,
        activeBooths,
        waiting.length,
      ),
      current,
      nextWaiting: waiting.slice(0, 5).map((t) => t.tokenCode),
    };
  });

  const completedRows = tokenRows.filter((t) => t.status === "COMPLETED");
  const noShowCount = tokenRows.filter((t) => t.status === "NO_SHOW").length;
  const deferredCount = tokenRows.filter(
    (t) => t.status === "DEFERRED_DOCS",
  ).length;
  const waits = tokenRows
    .map((t) => minutesBetween(t.joined_at, t.called_at))
    .filter((v): v is number => v !== null);
  const captures = completedRows
    .map((t) => minutesBetween(t.started_at ?? t.called_at, t.completed_at))
    .filter((v): v is number => v !== null);

  const stats: DailyStatsDto = {
    date: today,
    tokensIssued: tokenRows.length,
    completed: completedRows.length,
    noShowRate: tokenRows.length
      ? Math.round((noShowCount / tokenRows.length) * 100)
      : 0,
    missingDocsRate: tokenRows.length
      ? Math.round((deferredCount / tokenRows.length) * 100)
      : 0,
    averageWaitMinutes: averageRounded(waits),
    averageCaptureMinutes: averageRounded(captures),
  };

  const services: ServiceDto[] = serviceRows.map(mapServiceRow);
  const booths: BoothDto[] = boothRows.map(mapBoothRow);
  const events: QueueEventDto[] = eventRows.map((ev) => ({
    id: ev.id,
    at: toIso(ev.at),
    type: ev.type,
    actor: ev.actor,
    serviceId: ev.service_id,
    tokenCode: ev.token_code,
    boothNumber: ev.booth_number,
  }));

  return {
    center: {
      id: office.id,
      name: office.name,
      code: office.code,
      city: office.location,
      timezone: office.timezone,
      isOpen: office.is_open,
      announcement: parseAnnouncement(office.announcement),
    },
    services,
    booths,
    stats,
    tokens,
    queues,
    events,
    requests,
    config: {
      autoCallEnabled: office.auto_call_enabled,
      responseTimeoutSeconds: office.response_timeout_seconds,
      recallLimit: office.recall_limit,
    },
    version: Number(versionRow?.count ?? 0),
    generatedAt: new Date().toISOString(),
  };
}

export async function updateSupervisorService(
  user: AuthenticatedStaff,
  serviceId: string,
  patch: UpdateSupervisorServiceInput,
): Promise<ServiceDto> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(serviceId)) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
  }

  return db.transaction(async (trx) => {
    const existing = (await trx("services")
      .select(
        "id",
        "office_id",
        "name",
        "prefix",
        "daily_cap",
        "default_duration_mins",
        "required_docs",
        "status",
      )
      .where({ id: serviceId })
      .first()) as ServiceRow | undefined;

    if (!existing) {
      throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
    }
    if (existing.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this service.");
    }

    if (patch.prefix !== undefined && patch.prefix !== existing.prefix) {
      const dup = await trx("services")
        .select("id")
        .where({ office_id: officeId, prefix: patch.prefix })
        .andWhereNot({ id: serviceId })
        .first();
      if (dup) {
        throw new AppError(
          409,
          "REQUEST_FAILED",
          "Another service in this office already uses that prefix.",
        );
      }
    }

    const updateFields: Record<string, unknown> = {};
    if (patch.name !== undefined) updateFields.name = patch.name;
    if (patch.prefix !== undefined) updateFields.prefix = patch.prefix;
    if (patch.dailyCap !== undefined) updateFields.daily_cap = patch.dailyCap;
    if (patch.defaultDurationMins !== undefined) {
      updateFields.default_duration_mins = patch.defaultDurationMins;
    }
    if (patch.requiredDocs !== undefined) {
      updateFields.required_docs = JSON.stringify(patch.requiredDocs);
    }
    if (patch.status !== undefined) updateFields.status = patch.status;

    const [updated] = (await trx("services")
      .where({ id: serviceId, office_id: officeId })
      .update(updateFields)
      .returning([
        "id",
        "office_id",
        "name",
        "prefix",
        "daily_cap",
        "default_duration_mins",
        "required_docs",
        "status",
      ])) as ServiceRow[];

    const eventType =
      patch.status !== undefined &&
      patch.status !== existing.status &&
      Object.keys(patch).length === 1
        ? patch.status === "OPEN"
          ? "SERVICE_OPENED"
          : patch.status === "PAUSED"
            ? "SERVICE_PAUSED"
            : "SERVICE_CLOSED"
        : "SERVICE_UPDATED";

    await trx("queue_events").insert({
      office_id: officeId,
      type: eventType,
      actor: staffEventActor(user),
      service_id: serviceId,
      token_code: null,
      booth_number: null,
    });

    return mapServiceRow(updated);
  });
}

export async function updateCenterAnnouncement(
  user: AuthenticatedStaff,
  message: string,
): Promise<CenterAnnouncementDto | null> {
  const officeId = requireStaffOfficeId(user);
  const trimmed = message.trim();
  const next: CenterAnnouncementDto | null = trimmed
    ? {
        id: `ann-${crypto.randomUUID().slice(0, 8)}`,
        message: trimmed,
        updatedAt: new Date().toISOString(),
      }
    : null;

  await db("offices")
    .where({ id: officeId })
    .update({
      announcement: next ? JSON.stringify(next) : null,
    });

  return next;
}

export async function updateAutomationConfig(
  user: AuthenticatedStaff,
  patch: AutomationConfigInput,
): Promise<QueueAutomationConfigDto> {
  const officeId = requireStaffOfficeId(user);

  return db.transaction(async (trx) => {
    const updateFields: Record<string, unknown> = {};
    if (patch.autoCallEnabled !== undefined) {
      updateFields.auto_call_enabled = patch.autoCallEnabled;
    }
    if (patch.responseTimeoutSeconds !== undefined) {
      updateFields.response_timeout_seconds = patch.responseTimeoutSeconds;
    }
    if (patch.recallLimit !== undefined) {
      updateFields.recall_limit = patch.recallLimit;
    }

    const [updated] = (await trx("offices")
      .where({ id: officeId })
      .update(updateFields)
      .returning([
        "auto_call_enabled",
        "response_timeout_seconds",
        "recall_limit",
      ])) as Array<{
      auto_call_enabled: boolean;
      response_timeout_seconds: number;
      recall_limit: number;
    }>;

    if (!updated) {
      throw new AppError(404, "CENTER_NOT_FOUND", "Office not found.");
    }

    await trx("queue_events").insert({
      office_id: officeId,
      type: "CONFIG_UPDATED",
      actor: staffEventActor(user),
      service_id: null,
      token_code: null,
      booth_number: null,
    });

    return {
      autoCallEnabled: updated.auto_call_enabled,
      responseTimeoutSeconds: updated.response_timeout_seconds,
      recallLimit: updated.recall_limit,
    };
  });
}

// ---------- ServiceRequest Dual-Visit Lifecycle ----------

export async function listStaffServiceRequests(
  user: AuthenticatedStaff,
  centerCode?: string,
): Promise<ServiceRequestDto[]> {
  const officeId = requireStaffOfficeId(user);
  const office = await getOfficeOrThrow(officeId);

  if (centerCode && centerCode.trim().toUpperCase() !== office.code) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this office.");
  }

  return listCenterServiceRequests(office.code);
}

export async function reviewServiceRequest(
  user: AuthenticatedStaff,
  requestId: string,
  input: ReviewDecisionInput,
): Promise<ServiceRequestDetailDto> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(requestId)) {
    throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
  }

  return db.transaction(async (trx) => {
    const reqRow = (await trx("service_requests")
      .select(
        "id",
        "request_code",
        "office_id",
        "service_id",
        "pickup_service_id",
        "applicant_name",
        "phone_hash",
        "phone_last4",
        "access_hash",
        "status",
        "biometric_token_id",
        "pickup_token_id",
        "active_token_id",
      )
      .where({ id: requestId })
      .forUpdate()
      .first()) as ServiceRequestRawRow | undefined;

    if (!reqRow) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
    }
    if (reqRow.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this request.");
    }
    if (reqRow.status !== "PENDING") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        `Request ${reqRow.request_code} has already been reviewed.`,
      );
    }

    const eventActor = staffEventActor(user);

    if (input.decision === "REJECT") {
      await trx("service_requests")
        .where({ id: reqRow.id })
        .update({
          status: "REJECTED",
          rejection_reason: input.reason ?? null,
          active_token_id: null,
          preparing_summary: null,
          reviewed_by: user.name,
          reviewed_at: trx.fn.now(),
          updated_at: trx.fn.now(),
        });

      await trx("service_request_audits").insert({
        request_id: reqRow.id,
        from_status: "PENDING",
        to_status: "REJECTED",
        actor_name: user.name,
        actor_role: user.role,
        note: input.reason,
      });

      await trx("queue_events").insert({
        office_id: officeId,
        type: "REQUEST_REJECTED",
        actor: eventActor,
        service_id: reqRow.service_id,
        token_code: null,
        booth_number: null,
      });

      return buildServiceRequestDetail(reqRow.id, trx);
    }

    // APPROVE -> atomically mint Ticket 1 (BIOMETRIC)
    const office = await getOfficeOrThrow(officeId, trx);
    const service = await trx("services")
      .select("id", "status")
      .where({ id: reqRow.service_id, office_id: officeId })
      .first<{ id: string; status: ServiceStatus }>();

    if (!service) {
      throw new AppError(
        404,
        "SERVICE_NOT_FOUND",
        "Requested service could not be found.",
      );
    }
    if (!office.is_open || service.status !== "OPEN") {
      throw new AppError(
        403,
        "SERVICE_CLOSED",
        "Cannot approve and issue Ticket 1 while this service is closed.",
      );
    }

    const biometricToken = await mintLinkedToken(trx, {
      serviceId: service.id,
      officeId,
      timezone: office.timezone,
      request: reqRow,
      visitPhase: "BIOMETRIC",
      actor: eventActor,
    });

    await trx("service_requests")
      .where({ id: reqRow.id })
      .update({
        status: "APPROVED",
        rejection_reason: null,
        biometric_token_id: biometricToken.tokenId,
        active_token_id: biometricToken.tokenId,
        reviewed_by: user.name,
        reviewed_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      });

    await trx("service_request_audits").insert({
      request_id: reqRow.id,
      from_status: "PENDING",
      to_status: "APPROVED",
      actor_name: user.name,
      actor_role: user.role,
      note: `Approved request and issued Ticket 1 (${biometricToken.tokenCode}).`,
    });

    await trx("queue_events").insert({
      office_id: officeId,
      type: "REQUEST_APPROVED",
      actor: eventActor,
      service_id: service.id,
      token_code: biometricToken.tokenCode,
      booth_number: null,
    });

    return buildServiceRequestDetail(reqRow.id, trx);
  });
}

export async function advanceServiceRequest(
  user: AuthenticatedStaff,
  requestId: string,
  input: ProgressRequestInput,
): Promise<ServiceRequestDetailDto> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(requestId)) {
    throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
  }

  return db.transaction(async (trx) => {
    const reqRow = (await trx("service_requests as sr")
      .join("services as s", "s.id", "sr.service_id")
      .select(
        "sr.id",
        "sr.request_code",
        "sr.office_id",
        "sr.service_id",
        "sr.pickup_service_id",
        "sr.applicant_name",
        "sr.phone_hash",
        "sr.phone_last4",
        "sr.access_hash",
        "sr.status",
        "sr.biometric_token_id",
        "sr.pickup_token_id",
        "sr.active_token_id",
        "s.name as service_name",
      )
      .where("sr.id", requestId)
      .forUpdate("sr")
      .first()) as (ServiceRequestRawRow & { service_name: string }) | undefined;

    if (!reqRow) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
    }
    if (reqRow.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this request.");
    }

    const eventActor = staffEventActor(user);

    if (input.action === "MARK_PREPARING") {
      if (reqRow.status !== "APPROVED") {
        throw new AppError(
          409,
          "INVALID_TRANSITION",
          `Request ${reqRow.request_code} must be APPROVED before moving to PREPARING.`,
        );
      }

      if (reqRow.biometric_token_id) {
        const ticket1 = (await trx("queue_tokens as t")
          .leftJoin("booths as b", "b.id", "t.booth_id")
          .select("t.id", "t.status", "t.token_code", "b.booth_number")
          .where("t.id", reqRow.biometric_token_id)
          .forUpdate("t")
          .first()) as
          | {
              id: string;
              status: TokenStatus;
              token_code: string;
              booth_number: number | null;
            }
          | undefined;

        if (ticket1 && ticket1.status !== "COMPLETED") {
          await trx("queue_tokens")
            .where({ id: ticket1.id })
            .update({
              status: "COMPLETED",
              booth_id: null,
              completed_at: trx.fn.now(),
            });

          await trx("queue_events").insert({
            office_id: officeId,
            type: "TOKEN_COMPLETED",
            actor: eventActor,
            service_id: reqRow.service_id,
            token_code: ticket1.token_code,
            booth_number: ticket1.booth_number ?? null,
          });
        }
      }

      const preparingSummary = {
        citizenName: reqRow.applicant_name,
        serviceLabel: reqRow.service_name,
        statusLabel: "Preparing",
      };

      await trx("service_requests")
        .where({ id: reqRow.id })
        .update({
          status: "PREPARING",
          active_token_id: null,
          preparing_started_at: trx.fn.now(),
          preparing_summary: JSON.stringify(preparingSummary),
          updated_at: trx.fn.now(),
        });

      await trx("service_request_audits").insert({
        request_id: reqRow.id,
        from_status: "APPROVED",
        to_status: "PREPARING",
        actor_name: user.name,
        actor_role: user.role,
        note:
          input.note?.trim() ||
          "Biometric capture finished; National ID is preparing.",
      });

      await trx("queue_events").insert({
        office_id: officeId,
        type: "REQUEST_PREPARING",
        actor: eventActor,
        service_id: reqRow.service_id,
        token_code: null,
        booth_number: null,
      });

      return buildServiceRequestDetail(reqRow.id, trx);
    }

    if (input.action === "MARK_READY_FOR_PICKUP") {
      if (reqRow.status !== "PREPARING") {
        throw new AppError(
          409,
          "INVALID_TRANSITION",
          `Request ${reqRow.request_code} must be PREPARING before issuing the pickup ticket.`,
        );
      }

      const office = await getOfficeOrThrow(officeId, trx);
      if (!office.is_open) {
        throw new AppError(
          403,
          "SERVICE_CLOSED",
          "Cannot issue Ticket 2 while this center is closed.",
        );
      }

      // Resolve open PKP service first, falling back to linked pickup_service_id or original service
      let pickupService = (await trx("services")
        .select("id")
        .where({ office_id: officeId, prefix: "PKP", status: "OPEN" })
        .first()) as { id: string } | undefined;

      if (!pickupService && reqRow.pickup_service_id) {
        pickupService = (await trx("services")
          .select("id")
          .where({ id: reqRow.pickup_service_id, office_id: officeId, status: "OPEN" })
          .first()) as { id: string } | undefined;
      }

      if (!pickupService) {
        pickupService = (await trx("services")
          .select("id")
          .where({ id: reqRow.service_id, office_id: officeId, status: "OPEN" })
          .first()) as { id: string } | undefined;
      }

      if (!pickupService) {
        throw new AppError(
          409,
          "SERVICE_CLOSED",
          "No open Printed ID Pickup service is available to issue Ticket 2.",
        );
      }

      const pickupToken = await mintLinkedToken(trx, {
        serviceId: pickupService.id,
        officeId,
        timezone: office.timezone,
        request: reqRow,
        visitPhase: "PICKUP",
        actor: eventActor,
      });

      await trx("service_requests")
        .where({ id: reqRow.id })
        .update({
          status: "READY_FOR_PICKUP",
          pickup_service_id: pickupService.id,
          pickup_token_id: pickupToken.tokenId,
          active_token_id: pickupToken.tokenId,
          ready_for_pickup_at: trx.fn.now(),
          updated_at: trx.fn.now(),
        });

      await trx("service_request_audits").insert({
        request_id: reqRow.id,
        from_status: "PREPARING",
        to_status: "READY_FOR_PICKUP",
        actor_name: user.name,
        actor_role: user.role,
        note:
          input.note?.trim() ||
          `ID card ready for pickup; Ticket 2 (${pickupToken.tokenCode}) issued.`,
      });

      await trx("queue_events").insert({
        office_id: officeId,
        type: "REQUEST_READY_FOR_PICKUP",
        actor: eventActor,
        service_id: pickupService.id,
        token_code: pickupToken.tokenCode,
        booth_number: null,
      });

      await pushRequestNotification(trx, {
        requestId: reqRow.id,
        officeId,
        serviceId: pickupService.id,
        stage: "READY",
        visitPhase: "PICKUP",
        title: "Ready — Your National ID is ready for pickup",
        message: `Ticket ${pickupToken.tokenCode} has been issued for your ID pickup visit. Please bring your claim slip and Kebele ID.`,
        tokenCode: pickupToken.tokenCode,
        boothNumber: null,
        actor: eventActor,
      });

      return buildServiceRequestDetail(reqRow.id, trx);
    }

    // MARK_COMPLETED
    if (
      reqRow.status !== "READY_FOR_PICKUP" &&
      reqRow.status !== "PREPARING"
    ) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        `Request ${reqRow.request_code} cannot be completed from ${reqRow.status}.`,
      );
    }

    if (reqRow.pickup_token_id) {
      const ticket2 = (await trx("queue_tokens as t")
        .leftJoin("booths as b", "b.id", "t.booth_id")
        .select("t.id", "t.service_id", "t.status", "t.token_code", "b.booth_number")
        .where("t.id", reqRow.pickup_token_id)
        .forUpdate("t")
        .first()) as
        | {
            id: string;
            service_id: string;
            status: TokenStatus;
            token_code: string;
            booth_number: number | null;
          }
        | undefined;

      if (ticket2 && ticket2.status !== "COMPLETED") {
        await trx("queue_tokens")
          .where({ id: ticket2.id })
          .update({
            status: "COMPLETED",
            booth_id: null,
            completed_at: trx.fn.now(),
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_COMPLETED",
          actor: eventActor,
          service_id: ticket2.service_id,
          token_code: ticket2.token_code,
          booth_number: ticket2.booth_number ?? null,
        });
      }
    }

    await trx("service_requests")
      .where({ id: reqRow.id })
      .update({
        status: "COMPLETED",
        active_token_id: null,
        preparing_summary: null,
        completed_by: user.name,
        completed_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      });

    await trx("service_request_audits").insert({
      request_id: reqRow.id,
      from_status: reqRow.status,
      to_status: "COMPLETED",
      actor_name: user.name,
      actor_role: user.role,
      note:
        input.note?.trim() || "Prepared National ID delivered to citizen.",
    });

    await trx("queue_events").insert({
      office_id: officeId,
      type: "REQUEST_COMPLETED",
      actor: eventActor,
      service_id: reqRow.pickup_service_id ?? reqRow.service_id,
      token_code: null,
      booth_number: null,
    });

    return buildServiceRequestDetail(reqRow.id, trx);
  });
}

export async function sendRequestNotification(
  user: AuthenticatedStaff,
  requestId: string,
  stage: "READY" | "COME_ON",
): Promise<ServiceRequestDetailDto> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(requestId)) {
    throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
  }

  return db.transaction(async (trx) => {
    const reqRow = (await trx("service_requests")
      .select("id", "office_id", "status", "active_token_id")
      .where({ id: requestId })
      .first()) as
      | {
          id: string;
          office_id: string;
          status: ServiceRequestStatus;
          active_token_id: string | null;
        }
      | undefined;

    if (!reqRow) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
    }
    if (reqRow.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this request.");
    }
    if (!reqRow.active_token_id) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "No active queue ticket is linked to this request right now.",
      );
    }

    const activeToken = (await trx("queue_tokens as t")
      .leftJoin("booths as b", "b.id", "t.booth_id")
      .select("t.id", "t.service_id", "t.token_code", "b.booth_number")
      .where("t.id", reqRow.active_token_id)
      .first()) as
      | {
          id: string;
          service_id: string;
          token_code: string;
          booth_number: number | null;
        }
      | undefined;

    if (!activeToken) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "No active queue ticket is linked to this request right now.",
      );
    }

    const visitPhase: VisitPhase =
      reqRow.status === "READY_FOR_PICKUP" ? "PICKUP" : "BIOMETRIC";
    const boothLabel =
      activeToken.booth_number !== null
        ? `Booth ${activeToken.booth_number}`
        : "your assigned counter";

    await pushRequestNotification(trx, {
      requestId: reqRow.id,
      officeId,
      serviceId: activeToken.service_id,
      stage,
      visitPhase,
      title:
        stage === "READY"
          ? visitPhase === "PICKUP"
            ? "Ready — Your ID pickup turn is approaching"
            : "Ready — Your biometric turn is approaching"
          : visitPhase === "PICKUP"
            ? `Come on — Collect your ID at ${boothLabel}`
            : `Come on — Proceed to ${boothLabel}`,
      message:
        stage === "READY"
          ? `Reminder from ${user.name}: Ticket ${activeToken.token_code} will be called shortly. Please get ready.`
          : `Urgent call from ${user.name}: Come now to ${boothLabel} with ticket ${activeToken.token_code}.`,
      tokenCode: activeToken.token_code,
      boothNumber: activeToken.booth_number ?? null,
      actor: staffEventActor(user),
    });

    return buildServiceRequestDetail(reqRow.id, trx);
  });
}
