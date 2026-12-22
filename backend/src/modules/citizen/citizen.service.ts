import type { Knex } from "knex";
import { db } from "../../config/db.js";
import {
  generateAccessSecret,
  getPhoneLast4,
  hashAccessSecret,
  hashPhone,
} from "../../utils/crypto.js";
import { getCenterLocalDate } from "../../utils/dateTime.js";
import { AppError } from "../../utils/errors.js";
import {
  UUID_PARAM_REGEX,
  type ServiceStatus,
} from "../../utils/platformMappers.js";
import {
  calculateEwtMinutes,
  getEffectiveDurationMins,
} from "../ewt/ewt.service.js";
import type {
  ApplicantSubmission,
  LookupRequestInput,
} from "./citizen.schema.js";

export type TokenStatus =
  | "WAITING"
  | "CALLED"
  | "RECALLED"
  | "IN_SERVICE"
  | "COMPLETED"
  | "NO_SHOW"
  | "DEFERRED_DOCS"
  | "CANCELLED"
  | "EXPIRED";

export type ServiceRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "PREPARING"
  | "READY_FOR_PICKUP"
  | "COMPLETED";

export type VisitPhase = "BIOMETRIC" | "PICKUP";

export interface CenterAnnouncementDto {
  id: string;
  message: string;
  updatedAt: string;
}

export interface CenterDto {
  id: string;
  name: string;
  code: string;
  city?: string;
  timezone: string;
  isOpen: boolean;
  activeBooths?: number;
  waitingCount?: number;
  announcement?: CenterAnnouncementDto | null;
}

export interface CitizenServiceDto {
  id: string;
  centerId: string;
  name: string;
  prefix: string;
  requiredDocs: string[];
  dailyCap: number;
  defaultDurationMins: number;
  status: ServiceStatus;
  activeBooths: number;
  waitingCount: number;
  ewtMinutes: number | "unavailable";
}

export interface QueueCallDto {
  tokenCode: string;
  boothNumber: number | null;
  status: "CALLED" | "RECALLED" | "IN_SERVICE";
  at: string;
  recallCount: number;
}

export interface PublicServiceBoardDto {
  serviceId: string;
  name: string;
  prefix: string;
  status: ServiceStatus;
  waitingCount: number;
  ewtMinutes: number | "unavailable";
  current: QueueCallDto[];
}

export interface PublicQueueDataDto {
  center: CenterDto;
  boards: PublicServiceBoardDto[];
  recentCalls: QueueCallDto[];
  config: { autoCallEnabled: boolean };
  version: number;
  updatedAt: string;
}

export interface TokenDto {
  id: string;
  centerCode: string;
  centerName: string;
  serviceId: string;
  serviceName: string;
  serviceDate: string;
  sequenceNum: number;
  tokenCode: string;
  boothId: string | null;
  boothNumber: number | null;
  status: TokenStatus;
  applicantsAhead: number;
  queueTotal: number;
  activeBooths: number;
  serviceDurationMins: number;
  ewtMinutes: number | "unavailable";
  recallCount: number;
  rescheduledCount: number;
  joinedAt: string;
  calledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  applicantName: string;
  phoneLast4: string;
  requestId?: string;
  visitPhase?: VisitPhase;
}

export interface JoinResponseDto {
  tokenCode: string;
  status: TokenStatus;
  applicantsAhead: number;
  ewtMinutes: number | "unavailable";
  accessSecret: string;
  tokenId: string;
}

export interface CitizenNotificationDto {
  id: string;
  stage: "READY" | "COME_ON";
  visitPhase: VisitPhase;
  title: string;
  message: string;
  tokenCode: string | null;
  boothNumber: number | null;
  createdAt: string;
}

export interface ServiceRequestAuditDto {
  id: string;
  at: string;
  fromStatus: ServiceRequestStatus | null;
  toStatus: ServiceRequestStatus;
  actorName: string;
  actorRole:
    | "SUPER_ADMIN"
    | "OFFICE_MANAGER"
    | "SUPERVISOR"
    | "BOOTH_OFFICER"
    | "CITIZEN"
    | "AUTOMATION";
  note?: string;
}

export interface PreparingSummaryDto {
  citizenName: string;
  serviceLabel: string;
  statusLabel: "Preparing";
}

export interface ServiceRequestDto {
  id: string;
  requestCode: string;
  centerId: string;
  centerCode: string;
  centerName: string;
  serviceId: string;
  serviceName: string;
  pickupServiceId: string | null;
  applicantName: string;
  phone: string;
  phoneLast4: string;
  docsConfirmed: true;
  confirmedDocs: string[];
  status: ServiceRequestStatus;
  rejectionReason: string | null;
  biometricTokenId: string | null;
  biometricTokenCode: string | null;
  pickupTokenId: string | null;
  pickupTokenCode: string | null;
  activeTokenId: string | null;
  preparingSummary: PreparingSummaryDto | null;
  notifications: CitizenNotificationDto[];
  auditHistory: ServiceRequestAuditDto[];
  reviewedBy: string | null;
  reviewedAt: string | null;
  preparingStartedAt: string | null;
  readyForPickupAt: string | null;
  completedBy: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmitServiceRequestResponseDto {
  requestId: string;
  requestCode: string;
  status: ServiceRequestStatus;
  accessSecret: string;
  request: ServiceRequestDto;
}

export interface ServiceRequestDetailDto {
  request: ServiceRequestDto;
  activeToken: TokenDto | null;
  biometricToken: TokenDto | null;
  pickupToken: TokenDto | null;
}

interface OfficeRow {
  id: string;
  name: string;
  code: string;
  location: string;
  timezone: string;
  is_open: boolean;
  is_active: boolean;
  announcement: CenterAnnouncementDto | null;
  auto_call_enabled: boolean;
}

interface ServiceRow {
  id: string;
  office_id: string;
  name: string;
  prefix: string;
  daily_cap: number;
  default_duration_mins: number;
  required_docs: string[] | string;
  status: ServiceStatus;
}

interface TokenJoinedRow {
  id: string;
  office_id: string;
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
  center_code: string;
  center_name: string;
  service_name: string;
  service_status: ServiceStatus;
  default_duration_mins: number;
}

interface ServiceRequestJoinedRow {
  id: string;
  request_code: string;
  office_id: string;
  service_id: string;
  pickup_service_id: string | null;
  applicant_name: string;
  phone_last4: string;
  docs_confirmed: boolean;
  confirmed_docs: string[] | string;
  status: ServiceRequestStatus;
  rejection_reason: string | null;
  biometric_token_id: string | null;
  pickup_token_id: string | null;
  active_token_id: string | null;
  preparing_summary: PreparingSummaryDto | null;
  reviewed_by: string | null;
  reviewed_at: Date | string | null;
  preparing_started_at: Date | string | null;
  ready_for_pickup_at: Date | string | null;
  completed_by: string | null;
  completed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
  center_code: string;
  center_name: string;
  service_name: string;
  biometric_token_code: string | null;
  pickup_token_code: string | null;
}

const REQUEST_CODE_LOCK_KEY = 42001001;

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toIsoOrNull(value: Date | string | null): string | null {
  return value === null || value === undefined ? null : toIso(value);
}

function toDateString(value: Date | string): string {
  if (typeof value === "string") {
    return value.slice(0, 10);
  }
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

function parseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === "string");
  }
  return [];
}

function parsePreparingSummary(raw: unknown): PreparingSummaryDto | null {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (
      typeof obj.citizenName === "string" &&
      typeof obj.serviceLabel === "string" &&
      obj.statusLabel === "Preparing"
    ) {
      return {
        citizenName: obj.citizenName,
        serviceLabel: obj.serviceLabel,
        statusLabel: "Preparing",
      };
    }
  }
  return null;
}

function mapCenter(
  row: OfficeRow,
  activeBooths?: number,
  waitingCount?: number,
): CenterDto {
  const dto: CenterDto = {
    id: row.id,
    name: row.name,
    code: row.code,
    city: row.location,
    timezone: row.timezone,
    isOpen: row.is_open,
    announcement: parseAnnouncement(row.announcement),
  };
  if (activeBooths !== undefined) dto.activeBooths = activeBooths;
  if (waitingCount !== undefined) dto.waitingCount = waitingCount;
  return dto;
}

function isPgUniqueViolationOn(err: unknown, constraintName: string): boolean {
  if (typeof err !== "object" || err === null) return false;
  const pgErr = err as { code?: string; constraint?: string };
  return pgErr.code === "23505" && pgErr.constraint === constraintName;
}

async function getOfficeByCodeOrThrow(code: string): Promise<OfficeRow> {
  const office = (await db("offices")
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
    )
    .where({ code: code.trim().toUpperCase(), is_active: true })
    .first()) as OfficeRow | undefined;

  if (!office) {
    throw new AppError(404, "CENTER_NOT_FOUND", "Enrollment center not found.");
  }
  return office;
}

async function loadServiceStatsMap(
  serviceIds: string[],
  serviceDate: string,
  conn: Knex | Knex.Transaction = db,
): Promise<{
  activeBoothsByService: Map<string, number>;
  waitingByService: Map<string, number>;
}> {
  const activeBoothsByService = new Map<string, number>();
  const waitingByService = new Map<string, number>();

  if (serviceIds.length === 0) {
    return { activeBoothsByService, waitingByService };
  }

  const boothCounts = (await conn("booths")
    .select("service_id")
    .count<{ service_id: string; count: string }[]>("id as count")
    .whereIn("service_id", serviceIds)
    .andWhere({ status: "ACTIVE" })
    .groupBy("service_id")) as Array<{ service_id: string; count: string }>;

  const waitingCounts = (await conn("queue_tokens")
    .select("service_id")
    .count<{ service_id: string; count: string }[]>("id as count")
    .whereIn("service_id", serviceIds)
    .andWhere({ service_date: serviceDate, status: "WAITING" })
    .groupBy("service_id")) as Array<{ service_id: string; count: string }>;

  for (const row of boothCounts) {
    activeBoothsByService.set(row.service_id, Number(row.count));
  }
  for (const row of waitingCounts) {
    waitingByService.set(row.service_id, Number(row.count));
  }

  return { activeBoothsByService, waitingByService };
}

export async function enrichTokenById(
  tokenId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<TokenDto> {
  if (!UUID_PARAM_REGEX.test(tokenId)) {
    throw new AppError(404, "TOKEN_NOT_FOUND", "Ticket not found.");
  }

  const row = (await conn("queue_tokens as t")
    .join("offices as o", "o.id", "t.office_id")
    .join("services as s", "s.id", "t.service_id")
    .leftJoin("booths as b", "b.id", "t.booth_id")
    .select(
      "t.id",
      "t.office_id",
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
      "o.code as center_code",
      "o.name as center_name",
      "s.name as service_name",
      "s.status as service_status",
      "s.default_duration_mins",
    )
    .where("t.id", tokenId)
    .first()) as TokenJoinedRow | undefined;

  if (!row) {
    throw new AppError(404, "TOKEN_NOT_FOUND", "Ticket not found.");
  }

  const serviceDate = toDateString(row.service_date);

  const activeBoothsRow = await conn("booths")
    .where({ service_id: row.service_id, status: "ACTIVE" })
    .count<{ count: string }>("id as count")
    .first();

  const queueTotalRow = await conn("queue_tokens")
    .where({
      service_id: row.service_id,
      service_date: serviceDate,
      status: "WAITING",
    })
    .count<{ count: string }>("id as count")
    .first();

  const aheadRow =
    row.status === "WAITING"
      ? await conn("queue_tokens")
          .where({
            service_id: row.service_id,
            service_date: serviceDate,
            status: "WAITING",
          })
          .andWhere("sequence_num", "<", row.sequence_num)
          .count<{ count: string }>("id as count")
          .first()
      : { count: "0" };

  const effectiveDuration = await getEffectiveDurationMins(
    row.service_id,
    row.default_duration_mins,
    conn,
  );

  const activeBooths = Number(activeBoothsRow?.count ?? 0);
  const queueTotal = Number(queueTotalRow?.count ?? 0);
  const applicantsAhead =
    row.status === "WAITING" ? Number(aheadRow?.count ?? 0) : 0;

  const ewtMinutes =
    row.status === "WAITING"
      ? calculateEwtMinutes(
          row.service_status,
          effectiveDuration,
          activeBooths,
          applicantsAhead,
        )
      : row.status === "CALLED" ||
          row.status === "RECALLED" ||
          row.status === "IN_SERVICE"
        ? 0
        : "unavailable";

  const dto: TokenDto = {
    id: row.id,
    centerCode: row.center_code,
    centerName: row.center_name,
    serviceId: row.service_id,
    serviceName: row.service_name,
    serviceDate,
    sequenceNum: row.sequence_num,
    tokenCode: row.token_code,
    boothId: row.booth_id,
    boothNumber: row.booth_number ?? null,
    status: row.status,
    applicantsAhead,
    queueTotal,
    activeBooths,
    serviceDurationMins: effectiveDuration,
    ewtMinutes,
    recallCount: row.recall_count,
    rescheduledCount: row.rescheduled_count,
    joinedAt: toIso(row.joined_at),
    calledAt: toIsoOrNull(row.called_at),
    startedAt: toIsoOrNull(row.started_at),
    completedAt: toIsoOrNull(row.completed_at),
    applicantName: row.applicant_name,
    phoneLast4: row.phone_last4.trim(),
  };

  if (row.request_id) {
    dto.requestId = row.request_id;
  }
  if (row.visit_phase) {
    dto.visitPhase = row.visit_phase;
  }

  return dto;
}

async function hydrateServiceRequests(
  rows: ServiceRequestJoinedRow[],
  conn: Knex | Knex.Transaction = db,
): Promise<ServiceRequestDto[]> {
  if (rows.length === 0) return [];

  const requestIds = rows.map((row) => row.id);

  const notificationRows = (await conn("citizen_notifications")
    .select(
      "id",
      "request_id",
      "stage",
      "visit_phase",
      "title",
      "message",
      "token_code",
      "booth_number",
      "created_at",
    )
    .whereIn("request_id", requestIds)
    .orderBy("created_at", "asc")) as Array<{
    id: string;
    request_id: string;
    stage: "READY" | "COME_ON";
    visit_phase: VisitPhase;
    title: string;
    message: string;
    token_code: string | null;
    booth_number: number | null;
    created_at: Date | string;
  }>;

  const auditRows = (await conn("service_request_audits")
    .select(
      "id",
      "request_id",
      "at",
      "from_status",
      "to_status",
      "actor_name",
      "actor_role",
      "note",
    )
    .whereIn("request_id", requestIds)
    .orderBy("at", "asc")) as Array<{
    id: string;
    request_id: string;
    at: Date | string;
    from_status: ServiceRequestStatus | null;
    to_status: ServiceRequestStatus;
    actor_name: string;
    actor_role: ServiceRequestAuditDto["actorRole"];
    note: string | null;
  }>;

  const notificationsByRequest = new Map<string, CitizenNotificationDto[]>();
  for (const n of notificationRows) {
    const list = notificationsByRequest.get(n.request_id) ?? [];
    list.push({
      id: n.id,
      stage: n.stage,
      visitPhase: n.visit_phase,
      title: n.title,
      message: n.message,
      tokenCode: n.token_code,
      boothNumber: n.booth_number,
      createdAt: toIso(n.created_at),
    });
    notificationsByRequest.set(n.request_id, list);
  }

  const auditsByRequest = new Map<string, ServiceRequestAuditDto[]>();
  for (const a of auditRows) {
    const list = auditsByRequest.get(a.request_id) ?? [];
    const entry: ServiceRequestAuditDto = {
      id: a.id,
      at: toIso(a.at),
      fromStatus: a.from_status,
      toStatus: a.to_status,
      actorName: a.actor_name,
      actorRole: a.actor_role,
    };
    if (a.note !== null && a.note !== undefined) {
      entry.note = a.note;
    }
    list.push(entry);
    auditsByRequest.set(a.request_id, list);
  }

  return rows.map((row) => {
    const last4 = row.phone_last4.trim();
    return {
      id: row.id,
      requestCode: row.request_code,
      centerId: row.office_id,
      centerCode: row.center_code,
      centerName: row.center_name,
      serviceId: row.service_id,
      serviceName: row.service_name,
      pickupServiceId: row.pickup_service_id,
      applicantName: row.applicant_name,
      phone: `****${last4}`,
      phoneLast4: last4,
      docsConfirmed: true,
      confirmedDocs: parseStringArray(row.confirmed_docs),
      status: row.status,
      rejectionReason: row.rejection_reason,
      biometricTokenId: row.biometric_token_id,
      biometricTokenCode: row.biometric_token_code,
      pickupTokenId: row.pickup_token_id,
      pickupTokenCode: row.pickup_token_code,
      activeTokenId: row.active_token_id,
      preparingSummary: parsePreparingSummary(row.preparing_summary),
      notifications: notificationsByRequest.get(row.id) ?? [],
      auditHistory: auditsByRequest.get(row.id) ?? [],
      reviewedBy: row.reviewed_by,
      reviewedAt: toIsoOrNull(row.reviewed_at),
      preparingStartedAt: toIsoOrNull(row.preparing_started_at),
      readyForPickupAt: toIsoOrNull(row.ready_for_pickup_at),
      completedBy: row.completed_by,
      completedAt: toIsoOrNull(row.completed_at),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    };
  });
}

function baseServiceRequestQuery(conn: Knex | Knex.Transaction = db) {
  return conn("service_requests as sr")
    .join("offices as o", "o.id", "sr.office_id")
    .join("services as s", "s.id", "sr.service_id")
    .leftJoin("queue_tokens as bt", "bt.id", "sr.biometric_token_id")
    .leftJoin("queue_tokens as pt", "pt.id", "sr.pickup_token_id")
    .select(
      "sr.id",
      "sr.request_code",
      "sr.office_id",
      "sr.service_id",
      "sr.pickup_service_id",
      "sr.applicant_name",
      "sr.phone_last4",
      "sr.docs_confirmed",
      "sr.confirmed_docs",
      "sr.status",
      "sr.rejection_reason",
      "sr.biometric_token_id",
      "sr.pickup_token_id",
      "sr.active_token_id",
      "sr.preparing_summary",
      "sr.reviewed_by",
      "sr.reviewed_at",
      "sr.preparing_started_at",
      "sr.ready_for_pickup_at",
      "sr.completed_by",
      "sr.completed_at",
      "sr.created_at",
      "sr.updated_at",
      "o.code as center_code",
      "o.name as center_name",
      "s.name as service_name",
      "bt.token_code as biometric_token_code",
      "pt.token_code as pickup_token_code",
    );
}

export async function getServiceRequestDtoById(
  requestId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<ServiceRequestDto> {
  const row = (await baseServiceRequestQuery(conn)
    .where("sr.id", requestId)
    .first()) as ServiceRequestJoinedRow | undefined;

  if (!row) {
    throw new AppError(404, "REQUEST_NOT_FOUND", "Service request not found.");
  }

  const [dto] = await hydrateServiceRequests([row], conn);
  return dto;
}

// ---------- Public Center & Queue Endpoints ----------

export async function listCenters(): Promise<CenterDto[]> {
  const offices = (await db("offices")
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
    )
    .where({ is_active: true })
    .orderBy("created_at", "asc")) as OfficeRow[];

  if (offices.length === 0) return [];

  const officeIds = offices.map((o) => o.id);
  const openServices = (await db("services")
    .select("id", "office_id")
    .whereIn("office_id", officeIds)
    .andWhere({ status: "OPEN" })) as Array<{ id: string; office_id: string }>;

  const activeBoothRows = (await db("booths")
    .select("office_id")
    .count<{ office_id: string; count: string }[]>("id as count")
    .whereIn("office_id", officeIds)
    .andWhere({ status: "ACTIVE" })
    .groupBy("office_id")) as Array<{ office_id: string; count: string }>;

  const boothCountByOffice = new Map<string, number>(
    activeBoothRows.map((r) => [r.office_id, Number(r.count)]),
  );

  // Compute waiting counts per office using each office's center-local date
  const waitingByOffice = new Map<string, number>();
  const serviceIdsByOffice = new Map<string, string[]>();
  for (const svc of openServices) {
    const list = serviceIdsByOffice.get(svc.office_id) ?? [];
    list.push(svc.id);
    serviceIdsByOffice.set(svc.office_id, list);
  }

  await Promise.all(
    offices.map(async (office) => {
      const svcIds = serviceIdsByOffice.get(office.id) ?? [];
      if (svcIds.length === 0) {
        waitingByOffice.set(office.id, 0);
        return;
      }
      const today = getCenterLocalDate(office.timezone);
      const row = await db("queue_tokens")
        .whereIn("service_id", svcIds)
        .andWhere({ service_date: today, status: "WAITING" })
        .count<{ count: string }>("id as count")
        .first();
      waitingByOffice.set(office.id, Number(row?.count ?? 0));
    }),
  );

  return offices.map((office) =>
    mapCenter(
      office,
      boothCountByOffice.get(office.id) ?? 0,
      waitingByOffice.get(office.id) ?? 0,
    ),
  );
}

export async function getCenterWithServices(code: string): Promise<{
  center: CenterDto;
  services: CitizenServiceDto[];
}> {
  const office = await getOfficeByCodeOrThrow(code);
  const today = getCenterLocalDate(office.timezone);

  const services = (await db("services")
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

  const serviceIds = services.map((s) => s.id);
  const { activeBoothsByService, waitingByService } = await loadServiceStatsMap(
    serviceIds,
    today,
  );

  const enrichedServices: CitizenServiceDto[] = await Promise.all(
    services.map(async (svc) => {
      const activeBooths = activeBoothsByService.get(svc.id) ?? 0;
      const waitingCount = waitingByService.get(svc.id) ?? 0;
      const effectiveDuration =
        svc.status === "OPEN" && activeBooths > 0
          ? await getEffectiveDurationMins(svc.id, svc.default_duration_mins)
          : svc.default_duration_mins;

      return {
        id: svc.id,
        centerId: svc.office_id,
        name: svc.name,
        prefix: svc.prefix,
        requiredDocs: parseStringArray(svc.required_docs),
        dailyCap: svc.daily_cap,
        defaultDurationMins: svc.default_duration_mins,
        status: svc.status,
        activeBooths,
        waitingCount,
        ewtMinutes: calculateEwtMinutes(
          svc.status,
          effectiveDuration,
          activeBooths,
          waitingCount,
        ),
      };
    }),
  );

  const totalActiveBooths = enrichedServices.reduce(
    (sum, s) => sum + s.activeBooths,
    0,
  );
  const totalWaiting = enrichedServices
    .filter((s) => s.status === "OPEN")
    .reduce((sum, s) => sum + s.waitingCount, 0);

  return {
    center: mapCenter(office, totalActiveBooths, totalWaiting),
    services: enrichedServices,
  };
}

export async function getPublicQueue(code: string): Promise<PublicQueueDataDto> {
  const office = await getOfficeByCodeOrThrow(code);
  const today = getCenterLocalDate(office.timezone);

  const [services, activeTokens, recentEventRows, versionRow] =
    await Promise.all([
      db("services")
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
        .orderBy("created_at", "asc") as Promise<ServiceRow[]>,
      db("queue_tokens as t")
        .leftJoin("booths as b", "b.id", "t.booth_id")
        .select(
          "t.service_id",
          "t.token_code",
          "b.booth_number",
          "t.status",
          "t.called_at",
          "t.recall_count",
        )
        .where("t.office_id", office.id)
        .andWhere("t.service_date", today)
        .whereIn("t.status", ["CALLED", "RECALLED", "IN_SERVICE"])
        .orderBy("t.called_at", "asc") as Promise<
        Array<{
          service_id: string;
          token_code: string;
          booth_number: number | null;
          status: "CALLED" | "RECALLED" | "IN_SERVICE";
          called_at: Date | string | null;
          recall_count: number;
        }>
      >,
      db("queue_events")
        .select("at", "token_code", "booth_number")
        .where({ office_id: office.id })
        .whereIn("type", ["TOKEN_CALLED", "TOKEN_RECALLED"])
        .orderBy("at", "desc")
        .limit(10) as Promise<
        Array<{
          at: Date | string;
          token_code: string | null;
          booth_number: number | null;
        }>
      >,
      db("queue_events")
        .where({ office_id: office.id })
        .count<{ count: string }>("id as count")
        .first(),
    ]);

  const serviceIds = services.map((s) => s.id);
  const { activeBoothsByService, waitingByService } = await loadServiceStatsMap(
    serviceIds,
    today,
  );

  const activeByService = new Map<string, QueueCallDto[]>();
  const activeByCode = new Map<string, QueueCallDto>();

  for (const row of activeTokens) {
    const call: QueueCallDto = {
      tokenCode: row.token_code,
      boothNumber: row.booth_number ?? null,
      status: row.status,
      at: toIso(row.called_at ?? new Date()),
      recallCount: row.recall_count,
    };
    const list = activeByService.get(row.service_id) ?? [];
    list.push(call);
    activeByService.set(row.service_id, list);
    activeByCode.set(row.token_code, call);
  }

  const boards: PublicServiceBoardDto[] = await Promise.all(
    services.map(async (svc) => {
      const waitingCount = waitingByService.get(svc.id) ?? 0;
      const activeBooths = activeBoothsByService.get(svc.id) ?? 0;
      const effectiveDuration =
        svc.status === "OPEN" && activeBooths > 0 && waitingCount > 0
          ? await getEffectiveDurationMins(svc.id, svc.default_duration_mins)
          : svc.default_duration_mins;

      return {
        serviceId: svc.id,
        name: svc.name,
        prefix: svc.prefix,
        status: svc.status,
        waitingCount,
        ewtMinutes: calculateEwtMinutes(
          svc.status,
          effectiveDuration,
          activeBooths,
          waitingCount,
        ),
        current: activeByService.get(svc.id) ?? [],
      };
    }),
  );

  const recentCalls: QueueCallDto[] = recentEventRows.map((ev) => {
    const codeKey = ev.token_code ?? "";
    const active = activeByCode.get(codeKey);
    return {
      tokenCode: codeKey,
      boothNumber: ev.booth_number ?? active?.boothNumber ?? null,
      status: active?.status ?? "CALLED",
      at: toIso(ev.at),
      recallCount: active?.recallCount ?? 0,
    };
  });

  return {
    center: mapCenter(office),
    boards,
    recentCalls,
    config: { autoCallEnabled: office.auto_call_enabled },
    version: Number(versionRow?.count ?? 0),
    updatedAt: new Date().toISOString(),
  };
}

export async function listCenterServiceRequests(
  code: string,
): Promise<ServiceRequestDto[]> {
  const office = await getOfficeByCodeOrThrow(code);
  const rows = (await baseServiceRequestQuery()
    .where("sr.office_id", office.id)
    .orderBy("sr.updated_at", "desc")) as ServiceRequestJoinedRow[];

  return hydrateServiceRequests(rows);
}

// ---------- Service Requests ----------

export async function submitServiceRequest(
  serviceId: string,
  input: ApplicantSubmission,
): Promise<SubmitServiceRequestResponseDto> {
  if (!UUID_PARAM_REGEX.test(serviceId)) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
  }

  return db.transaction(async (trx) => {
    const service = (await trx("services as s")
      .join("offices as o", "o.id", "s.office_id")
      .select(
        "s.id",
        "s.office_id",
        "s.name",
        "s.required_docs",
        "s.status",
        "o.is_open as office_is_open",
        "o.is_active as office_is_active",
      )
      .where("s.id", serviceId)
      .first()) as
      | {
          id: string;
          office_id: string;
          name: string;
          required_docs: string[] | string;
          status: ServiceStatus;
          office_is_open: boolean;
          office_is_active: boolean;
        }
      | undefined;

    if (!service) {
      throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
    }

    if (
      !service.office_is_active ||
      !service.office_is_open ||
      service.status !== "OPEN"
    ) {
      throw new AppError(
        403,
        "SERVICE_CLOSED",
        "This service is currently closed.",
      );
    }

    const pickupService = await trx("services")
      .select("id")
      .where({ office_id: service.office_id, prefix: "PKP" })
      .first<{ id: string }>();

    // Serialize sequential request_code generation safely under concurrency
    await trx.raw("SELECT pg_advisory_xact_lock(?)", [REQUEST_CODE_LOCK_KEY]);
    const maxRow = (await trx.raw(
      `SELECT COALESCE(MAX(NULLIF(regexp_replace(request_code, '\\D', '', 'g'), '')::int), 0) AS max_num
       FROM service_requests`,
    )) as { rows: Array<{ max_num: number | string }> };
    const nextNum = Number(maxRow.rows[0]?.max_num ?? 0) + 1;
    const requestCode = `REQ-${String(nextNum).padStart(3, "0")}`;

    const accessSecret = generateAccessSecret();
    const defaultDocs = parseStringArray(service.required_docs);
    const confirmedDocs =
      input.confirmedDocs && input.confirmedDocs.length > 0
        ? input.confirmedDocs
        : defaultDocs;

    const [created] = (await trx("service_requests")
      .insert({
        request_code: requestCode,
        office_id: service.office_id,
        service_id: service.id,
        pickup_service_id: pickupService?.id ?? null,
        applicant_name: input.applicantName,
        phone_hash: hashPhone(input.phone),
        phone_last4: getPhoneLast4(input.phone),
        access_hash: hashAccessSecret(accessSecret),
        docs_confirmed: true,
        confirmed_docs: JSON.stringify(confirmedDocs),
        status: "PENDING",
      })
      .returning("id")) as Array<{ id: string }>;

    await trx("service_request_audits").insert({
      request_id: created.id,
      from_status: null,
      to_status: "PENDING",
      actor_name: input.applicantName,
      actor_role: "CITIZEN",
      note: "Submitted service request for staff verification.",
    });

    await trx("queue_events").insert({
      office_id: service.office_id,
      type: "REQUEST_SUBMITTED",
      actor: "CITIZEN",
      service_id: service.id,
      token_code: null,
      booth_number: null,
    });

    const requestDto = await getServiceRequestDtoById(created.id, trx);

    return {
      requestId: requestDto.id,
      requestCode: requestDto.requestCode,
      status: requestDto.status,
      accessSecret,
      request: requestDto,
    };
  });
}

export async function lookupServiceRequest(
  input: LookupRequestInput,
): Promise<SubmitServiceRequestResponseDto> {
  return db.transaction(async (trx) => {
    const row = (await trx("service_requests")
      .select("id")
      .whereRaw("UPPER(request_code) = ?", [input.requestCode])
      .andWhere("phone_last4", input.phoneLast4)
      .first()) as { id: string } | undefined;

    if (!row) {
      throw new AppError(
        404,
        "REQUEST_NOT_FOUND",
        "No service request matched that code and last 4 phone digits.",
      );
    }

    // Rotate secret on recovery lookup so the returned secret is immediately valid
    const accessSecret = generateAccessSecret();
    await trx("service_requests")
      .where({ id: row.id })
      .update({
        access_hash: hashAccessSecret(accessSecret),
        updated_at: trx.fn.now(),
      });

    const requestDto = await getServiceRequestDtoById(row.id, trx);

    return {
      requestId: requestDto.id,
      requestCode: requestDto.requestCode,
      status: requestDto.status,
      accessSecret,
      request: requestDto,
    };
  });
}

export async function getServiceRequestDetail(
  requestId: string,
): Promise<ServiceRequestDetailDto> {
  const request = await getServiceRequestDtoById(requestId);

  const [biometricToken, pickupToken] = await Promise.all([
    request.biometricTokenId
      ? enrichTokenById(request.biometricTokenId)
      : Promise.resolve(null),
    request.pickupTokenId
      ? enrichTokenById(request.pickupTokenId)
      : Promise.resolve(null),
  ]);

  let activeToken: TokenDto | null = null;
  if (request.activeTokenId) {
    if (request.activeTokenId === biometricToken?.id) {
      activeToken = biometricToken;
    } else if (request.activeTokenId === pickupToken?.id) {
      activeToken = pickupToken;
    } else {
      activeToken = await enrichTokenById(request.activeTokenId);
    }
  }

  return {
    request,
    activeToken,
    biometricToken,
    pickupToken,
  };
}

// ---------- Direct Queue Join & Citizen Token Actions ----------

export async function joinServiceQueue(
  serviceId: string,
  input: ApplicantSubmission,
): Promise<JoinResponseDto> {
  if (!UUID_PARAM_REGEX.test(serviceId)) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
  }

  return db.transaction(async (trx) => {
    const service = (await trx("services as s")
      .join("offices as o", "o.id", "s.office_id")
      .select(
        "s.id",
        "s.office_id",
        "s.prefix",
        "s.daily_cap",
        "s.default_duration_mins",
        "s.status",
        "o.timezone",
        "o.is_open as office_is_open",
        "o.is_active as office_is_active",
      )
      .where("s.id", serviceId)
      .forUpdate("s")
      .first()) as
      | {
          id: string;
          office_id: string;
          prefix: string;
          daily_cap: number;
          default_duration_mins: number;
          status: ServiceStatus;
          timezone: string;
          office_is_open: boolean;
          office_is_active: boolean;
        }
      | undefined;

    if (!service) {
      throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
    }

    if (
      !service.office_is_active ||
      !service.office_is_open ||
      service.status !== "OPEN"
    ) {
      throw new AppError(
        403,
        "SERVICE_CLOSED",
        "This service is currently closed.",
      );
    }

    const serviceDate = getCenterLocalDate(service.timezone);
    const phoneHash = hashPhone(input.phone);
    const phoneLast4 = getPhoneLast4(input.phone);

    // Ensure daily_counters row exists, then lock it for atomic sequence allocation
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

    // Check daily cap against total tickets actually issued today
    const issuedRow = await trx("queue_tokens")
      .where({ service_id: service.id, service_date: serviceDate })
      .count<{ count: string }>("id as count")
      .first();

    const issuedToday = Number(issuedRow?.count ?? 0);
    if (service.daily_cap > 0 && issuedToday >= service.daily_cap) {
      throw new AppError(
        409,
        "CAP_REACHED",
        "This service has reached its daily ticket limit.",
      );
    }

    const nextSeq = Number(counterRow?.last_seq ?? 0) + 1;
    const tokenCode = `${service.prefix}-${String(nextSeq).padStart(3, "0")}`;
    const accessSecret = generateAccessSecret();

    let createdId: string;
    try {
      const [created] = (await trx("queue_tokens")
        .insert({
          office_id: service.office_id,
          service_id: service.id,
          service_date: serviceDate,
          sequence_num: nextSeq,
          token_code: tokenCode,
          status: "WAITING",
          applicant_name: input.applicantName,
          phone_hash: phoneHash,
          phone_last4: phoneLast4,
          access_hash: hashAccessSecret(accessSecret),
          docs_confirmed: true,
        })
        .returning("id")) as Array<{ id: string }>;
      createdId = created.id;
    } catch (error) {
      if (isPgUniqueViolationOn(error, "ux_one_active")) {
        throw new AppError(
          409,
          "DUPLICATE_TOKEN",
          "You already have an active ticket in this service queue today.",
        );
      }
      throw error;
    }

    await trx("daily_counters")
      .where({ service_id: service.id, service_date: serviceDate })
      .update({ last_seq: nextSeq });

    await trx("queue_events").insert({
      office_id: service.office_id,
      type: "TOKEN_JOINED",
      actor: "CITIZEN",
      service_id: service.id,
      token_code: tokenCode,
      booth_number: null,
    });

    const tokenDto = await enrichTokenById(createdId, trx);

    return {
      tokenCode: tokenDto.tokenCode,
      status: tokenDto.status,
      applicantsAhead: tokenDto.applicantsAhead,
      ewtMinutes: tokenDto.ewtMinutes,
      accessSecret,
      tokenId: tokenDto.id,
    };
  });
}

export async function getCitizenToken(tokenId: string): Promise<TokenDto> {
  return enrichTokenById(tokenId);
}

export async function cancelCitizenToken(tokenId: string): Promise<TokenDto> {
  return db.transaction(async (trx) => {
    const token = await trx("queue_tokens")
      .select("id", "office_id", "service_id", "token_code", "status", "booth_id")
      .where({ id: tokenId })
      .forUpdate()
      .first<{
        id: string;
        office_id: string;
        service_id: string;
        token_code: string;
        status: TokenStatus;
        booth_id: string | null;
      }>();

    if (!token) {
      throw new AppError(404, "TOKEN_NOT_FOUND", "Ticket not found.");
    }

    if (
      token.status !== "WAITING" &&
      token.status !== "CALLED" &&
      token.status !== "RECALLED"
    ) {
      throw new AppError(
        409,
        "TOKEN_NOT_CANCELLABLE",
        "Only waiting or called tickets can be cancelled from the citizen tracker.",
      );
    }

    await trx("queue_tokens")
      .where({ id: token.id })
      .update({
        status: "CANCELLED",
        booth_id: null,
      });

    await trx("queue_events").insert({
      office_id: token.office_id,
      type: "TOKEN_CANCELLED",
      actor: "CITIZEN",
      service_id: token.service_id,
      token_code: token.token_code,
      booth_number: null,
    });

    return enrichTokenById(token.id, trx);
  });
}

export async function rescheduleCitizenToken(tokenId: string): Promise<TokenDto> {
  return db.transaction(async (trx) => {
    const token = await trx("queue_tokens")
      .select(
        "id",
        "office_id",
        "service_id",
        "service_date",
        "token_code",
        "status",
        "rescheduled_count",
      )
      .where({ id: tokenId })
      .forUpdate()
      .first<{
        id: string;
        office_id: string;
        service_id: string;
        service_date: Date | string;
        token_code: string;
        status: TokenStatus;
        rescheduled_count: number;
      }>();

    if (!token) {
      throw new AppError(404, "TOKEN_NOT_FOUND", "Ticket not found.");
    }

    if (
      token.status !== "WAITING" &&
      token.status !== "CALLED" &&
      token.status !== "RECALLED"
    ) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Only waiting or called tickets can be rescheduled.",
      );
    }

    const serviceDate = toDateString(token.service_date);

    await trx.raw(
      `INSERT INTO daily_counters (service_id, service_date, last_seq)
       VALUES (?, ?, 0)
       ON CONFLICT (service_id, service_date) DO NOTHING`,
      [token.service_id, serviceDate],
    );

    const counterRow = await trx("daily_counters")
      .select("last_seq")
      .where({ service_id: token.service_id, service_date: serviceDate })
      .forUpdate()
      .first<{ last_seq: number }>();

    const nextSeq = Number(counterRow?.last_seq ?? 0) + 1;

    await trx("daily_counters")
      .where({ service_id: token.service_id, service_date: serviceDate })
      .update({ last_seq: nextSeq });

    await trx("queue_tokens")
      .where({ id: token.id })
      .update({
        sequence_num: nextSeq,
        status: "WAITING",
        booth_id: null,
        called_at: null,
        started_at: null,
        recall_count: 0,
        rescheduled_count: Number(token.rescheduled_count ?? 0) + 1,
        joined_at: trx.fn.now(),
      });

    await trx("queue_events").insert({
      office_id: token.office_id,
      type: "TOKEN_REQUEUED",
      actor: "CITIZEN",
      service_id: token.service_id,
      token_code: token.token_code,
      booth_number: null,
    });

    return enrichTokenById(token.id, trx);
  });
}
