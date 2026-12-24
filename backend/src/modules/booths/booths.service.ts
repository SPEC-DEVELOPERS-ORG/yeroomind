import type { Knex } from "knex";
import { db } from "../../config/db.js";
import type { AuthenticatedStaff } from "../../middleware/auth.js";
import { getCenterLocalDate } from "../../utils/dateTime.js";
import { AppError } from "../../utils/errors.js";
import {
  mapBoothRow,
  UUID_PARAM_REGEX,
  type BoothDto,
  type BoothRow,
  type BoothStatus,
} from "../../utils/platformMappers.js";
import {
  enrichTokenById,
  type TokenDto,
  type TokenStatus,
  type VisitPhase,
} from "../citizen/citizen.service.js";
import {
  notifyComeOnForToken,
  syncRequestAfterTokenCompletion,
} from "../supervisor/supervisor.service.js";
import type { TokenActionInput } from "./booths.schema.js";

function staffEventActor(user: AuthenticatedStaff): "SUPERVISOR" | "STAFF" {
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

interface LockedTokenRow {
  id: string;
  office_id: string;
  service_id: string;
  request_id: string | null;
  visit_phase: VisitPhase | null;
  service_date: Date | string;
  sequence_num: number;
  token_code: string;
  booth_id: string | null;
  status: TokenStatus;
  recall_count: number;
  called_at: Date | string | null;
}

function toDateString(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function claimNextWaitingToken(
  trx: Knex.Transaction,
  params: {
    serviceId: string;
    officeId: string;
    serviceDate: string;
    boothId: string;
    boothNumber: number;
    actor: "SUPERVISOR" | "STAFF";
  },
): Promise<TokenDto | null> {
  const candidate = (await trx("queue_tokens")
    .select(
      "id",
      "office_id",
      "service_id",
      "request_id",
      "visit_phase",
      "token_code",
    )
    .where({
      service_id: params.serviceId,
      office_id: params.officeId,
      service_date: params.serviceDate,
      status: "WAITING",
    })
    .orderBy("sequence_num", "asc")
    .forUpdate()
    .skipLocked()
    .first()) as
    | {
        id: string;
        office_id: string;
        service_id: string;
        request_id: string | null;
        visit_phase: VisitPhase | null;
        token_code: string;
      }
    | undefined;

  if (!candidate) {
    return null;
  }

  await trx("queue_tokens")
    .where({ id: candidate.id })
    .update({
      status: "CALLED",
      booth_id: params.boothId,
      called_at: trx.fn.now(),
    });

  await trx("queue_events").insert({
    office_id: params.officeId,
    type: "TOKEN_CALLED",
    actor: params.actor,
    service_id: params.serviceId,
    token_code: candidate.token_code,
    booth_number: params.boothNumber,
  });

  await notifyComeOnForToken(trx, candidate, params.boothNumber, params.actor);

  return enrichTokenById(candidate.id, trx);
}

async function lockFreeActiveBoothForService(
  trx: Knex.Transaction,
  officeId: string,
  serviceId: string,
): Promise<{ id: string; booth_number: number } | null> {
  const freeBooth = (await trx("booths as b")
    .select("b.id", "b.booth_number")
    .where({
      "b.office_id": officeId,
      "b.service_id": serviceId,
      "b.status": "ACTIVE",
    })
    .whereNotExists(function () {
      this.select(trx.raw("1"))
        .from("queue_tokens as t")
        .whereRaw("t.booth_id = b.id")
        .whereIn("t.status", ["CALLED", "RECALLED", "IN_SERVICE"]);
    })
    .orderBy("b.booth_number", "asc")
    .forUpdate("b")
    .skipLocked()
    .first()) as { id: string; booth_number: number } | undefined;

  return freeBooth ?? null;
}

// ---------- Booth Status ----------

export async function setBoothStatus(
  user: AuthenticatedStaff,
  boothId: string,
  status: BoothStatus,
): Promise<BoothDto> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(boothId)) {
    throw new AppError(404, "BOOTH_NOT_FOUND", "Booth not found.");
  }

  return db.transaction(async (trx) => {
    const booth = (await trx("booths")
      .select(
        "id",
        "office_id",
        "service_id",
        "booth_number",
        "label",
        "assigned_officer_id",
        "status",
      )
      .where({ id: boothId })
      .forUpdate()
      .first()) as BoothRow | undefined;

    if (!booth) {
      throw new AppError(404, "BOOTH_NOT_FOUND", "Booth not found.");
    }
    if (booth.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this booth.");
    }

    const eventActor = staffEventActor(user);

    // If pausing or closing, handle any token currently occupying this booth
    if (status === "PAUSED" || status === "CLOSED") {
      const activeToken = (await trx("queue_tokens")
        .select("id", "service_id", "token_code", "status")
        .where({ booth_id: booth.id })
        .whereIn("status", ["CALLED", "RECALLED", "IN_SERVICE"])
        .forUpdate()
        .first()) as
        | {
            id: string;
            service_id: string;
            token_code: string;
            status: TokenStatus;
          }
        | undefined;

      if (activeToken) {
        if (activeToken.status === "IN_SERVICE") {
          throw new AppError(
            409,
            "BOOTH_BUSY",
            `Booth ${booth.booth_number} is currently serving ticket ${activeToken.token_code}. Complete it before pausing or closing.`,
          );
        }

        // Return CALLED / RECALLED token back to WAITING keeping its original sequence_num
        await trx("queue_tokens")
          .where({ id: activeToken.id })
          .update({
            status: "WAITING",
            booth_id: null,
            called_at: null,
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_REQUEUED",
          actor: eventActor,
          service_id: activeToken.service_id,
          token_code: activeToken.token_code,
          booth_number: booth.booth_number,
        });
      }
    }

    const [updated] = (await trx("booths")
      .where({ id: booth.id })
      .update({ status })
      .returning([
        "id",
        "office_id",
        "service_id",
        "booth_number",
        "label",
        "assigned_officer_id",
        "status",
      ])) as BoothRow[];

    if (booth.status !== status) {
      await trx("queue_events").insert({
        office_id: officeId,
        type:
          status === "ACTIVE"
            ? "BOOTH_ACTIVATED"
            : status === "PAUSED"
              ? "BOOTH_PAUSED"
              : "BOOTH_CLOSED",
        actor: eventActor,
        service_id: booth.service_id,
        token_code: null,
        booth_number: booth.booth_number,
      });
    }

    return mapBoothRow(updated);
  });
}

// ---------- Atomic Call Next ----------

export async function callNextForService(
  user: AuthenticatedStaff,
  serviceId: string,
): Promise<TokenDto | null> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(serviceId)) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
  }

  return db.transaction(async (trx) => {
    const service = (await trx("services as s")
      .join("offices as o", "o.id", "s.office_id")
      .select("s.id", "s.office_id", "o.timezone")
      .where("s.id", serviceId)
      .first()) as
      | { id: string; office_id: string; timezone: string }
      | undefined;

    if (!service) {
      throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
    }
    if (service.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this service.");
    }

    const today = getCenterLocalDate(service.timezone);

    // Check if there is any waiting ticket first
    const waitingExists = await trx("queue_tokens")
      .select("id")
      .where({
        service_id: serviceId,
        office_id: officeId,
        service_date: today,
        status: "WAITING",
      })
      .first();

    if (!waitingExists) {
      return null;
    }

    const freeBooth = await lockFreeActiveBoothForService(
      trx,
      officeId,
      serviceId,
    );

    if (!freeBooth) {
      const anyActiveRow = await trx("booths")
        .where({ office_id: officeId, service_id: serviceId, status: "ACTIVE" })
        .count<{ count: string }>("id as count")
        .first();

      if (Number(anyActiveRow?.count ?? 0) > 0) {
        throw new AppError(
          409,
          "BOOTH_BUSY",
          "All active booths for this service are currently busy.",
        );
      }
      throw new AppError(
        409,
        "BOOTH_NOT_ACTIVE",
        "No active booth is available for this service.",
      );
    }

    return claimNextWaitingToken(trx, {
      serviceId,
      officeId,
      serviceDate: today,
      boothId: freeBooth.id,
      boothNumber: freeBooth.booth_number,
      actor: staffEventActor(user),
    });
  });
}

export async function callNextForBooth(
  user: AuthenticatedStaff,
  boothId: string,
): Promise<TokenDto | null> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(boothId)) {
    throw new AppError(404, "BOOTH_NOT_FOUND", "Booth not found.");
  }

  return db.transaction(async (trx) => {
    const booth = (await trx("booths as b")
      .join("offices as o", "o.id", "b.office_id")
      .select(
        "b.id",
        "b.office_id",
        "b.service_id",
        "b.booth_number",
        "b.status",
        "o.timezone",
      )
      .where("b.id", boothId)
      .forUpdate("b")
      .first()) as
      | {
          id: string;
          office_id: string;
          service_id: string;
          booth_number: number;
          status: BoothStatus;
          timezone: string;
        }
      | undefined;

    if (!booth) {
      throw new AppError(404, "BOOTH_NOT_FOUND", "Booth not found.");
    }
    if (booth.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this booth.");
    }
    if (booth.status !== "ACTIVE") {
      throw new AppError(
        409,
        "BOOTH_NOT_ACTIVE",
        `Booth ${booth.booth_number} must be ACTIVE to call the next ticket.`,
      );
    }

    const occupied = await trx("queue_tokens")
      .select("token_code")
      .where({ booth_id: booth.id })
      .whereIn("status", ["CALLED", "RECALLED", "IN_SERVICE"])
      .first<{ token_code: string }>();

    if (occupied) {
      throw new AppError(
        409,
        "BOOTH_BUSY",
        `Booth ${booth.booth_number} is currently handling ticket ${occupied.token_code}.`,
      );
    }

    const today = getCenterLocalDate(booth.timezone);

    return claimNextWaitingToken(trx, {
      serviceId: booth.service_id,
      officeId,
      serviceDate: today,
      boothId: booth.id,
      boothNumber: booth.booth_number,
      actor: staffEventActor(user),
    });
  });
}

// ---------- Token Actions ----------

function throwInvalidTransition(tokenCode: string): never {
  throw new AppError(
    409,
    "INVALID_TRANSITION",
    `The ticket ${tokenCode} cannot be changed from its current status.`,
  );
}

export async function applyTokenAction(
  user: AuthenticatedStaff,
  tokenId: string,
  action: TokenActionInput["action"],
): Promise<TokenDto> {
  const officeId = requireStaffOfficeId(user);
  if (!UUID_PARAM_REGEX.test(tokenId)) {
    throw new AppError(404, "TOKEN_NOT_FOUND", "Ticket not found.");
  }

  return db.transaction(async (trx) => {
    const token = (await trx("queue_tokens")
      .select(
        "id",
        "office_id",
        "service_id",
        "request_id",
        "visit_phase",
        "service_date",
        "sequence_num",
        "token_code",
        "booth_id",
        "status",
        "recall_count",
        "called_at",
      )
      .where({ id: tokenId })
      .forUpdate()
      .first()) as LockedTokenRow | undefined;

    if (!token) {
      throw new AppError(404, "TOKEN_NOT_FOUND", "Ticket not found.");
    }
    if (token.office_id !== officeId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this ticket.");
    }

    const office = (await trx("offices")
      .select("recall_limit", "response_timeout_seconds")
      .where({ id: officeId })
      .first()) as { recall_limit: number; response_timeout_seconds: number };

    let currentBoothNumber: number | null = null;
    if (token.booth_id) {
      const b = await trx("booths")
        .select("booth_number")
        .where({ id: token.booth_id })
        .first<{ booth_number: number }>();
      currentBoothNumber = b?.booth_number ?? null;
    }

    const eventActor = staffEventActor(user);

    switch (action) {
      case "CALL_TOKEN": {
        if (token.status !== "WAITING") throwInvalidTransition(token.token_code);

        const freeBooth = await lockFreeActiveBoothForService(
          trx,
          officeId,
          token.service_id,
        );
        if (!freeBooth) {
          throw new AppError(
            409,
            "BOOTH_NOT_ACTIVE",
            "No active booth is available for this service.",
          );
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "CALLED",
            booth_id: freeBooth.id,
            called_at: trx.fn.now(),
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_CALLED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: freeBooth.booth_number,
        });

        await notifyComeOnForToken(trx, token, freeBooth.booth_number, eventActor);
        break;
      }

      case "RECALL": {
        if (token.status !== "CALLED" && token.status !== "RECALLED") {
          throwInvalidTransition(token.token_code);
        }
        if (token.recall_count >= office.recall_limit) {
          throw new AppError(
            409,
            "RECALL_LIMIT",
            "This ticket has reached the recall limit.",
          );
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "RECALLED",
            recall_count: token.recall_count + 1,
            called_at: trx.fn.now(),
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_RECALLED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: currentBoothNumber,
        });

        await notifyComeOnForToken(trx, token, currentBoothNumber, eventActor);
        break;
      }

      case "START_SERVICE": {
        if (token.status !== "CALLED" && token.status !== "RECALLED") {
          throwInvalidTransition(token.token_code);
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "IN_SERVICE",
            started_at: trx.fn.now(),
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "SERVICE_STARTED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: currentBoothNumber,
        });
        break;
      }

      case "COMPLETE": {
        if (
          token.status !== "CALLED" &&
          token.status !== "RECALLED" &&
          token.status !== "IN_SERVICE"
        ) {
          throwInvalidTransition(token.token_code);
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "COMPLETED",
            booth_id: null,
            completed_at: trx.fn.now(),
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_COMPLETED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: currentBoothNumber,
        });

        // Auto-advance linked dual-visit ServiceRequest if applicable
        await syncRequestAfterTokenCompletion(
          trx,
          token,
          currentBoothNumber,
          user,
        );
        break;
      }

      case "NO_SHOW": {
        if (token.status !== "CALLED" && token.status !== "RECALLED") {
          throwInvalidTransition(token.token_code);
        }

        // Enforce grace period (office.response_timeout_seconds, default 180s = 3 mins)
        const calledAtMs =
          token.called_at instanceof Date
            ? token.called_at.getTime()
            : token.called_at
              ? Date.parse(token.called_at)
              : 0;
        const graceMs = office.response_timeout_seconds * 1_000;
        const elapsedMs = Date.now() - calledAtMs;
        if (calledAtMs > 0 && elapsedMs < graceMs) {
          const remainingSecs = Math.ceil((graceMs - elapsedMs) / 1_000);
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            `Cannot mark NO_SHOW yet. Wait ${remainingSecs} more second(s) for the grace period to expire.`,
          );
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "NO_SHOW",
            booth_id: null,
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_NO_SHOW",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: currentBoothNumber,
        });
        break;
      }

      case "DEFER_DOCS": {
        if (
          token.status !== "WAITING" &&
          token.status !== "CALLED" &&
          token.status !== "RECALLED" &&
          token.status !== "IN_SERVICE"
        ) {
          throwInvalidTransition(token.token_code);
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "DEFERRED_DOCS",
            booth_id: null,
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_DEFERRED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: currentBoothNumber,
        });
        break;
      }

      case "CANCEL": {
        if (
          token.status !== "WAITING" &&
          token.status !== "CALLED" &&
          token.status !== "RECALLED" &&
          token.status !== "IN_SERVICE"
        ) {
          throwInvalidTransition(token.token_code);
        }

        await trx("queue_tokens")
          .where({ id: token.id })
          .update({
            status: "CANCELLED",
            booth_id: null,
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_CANCELLED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: currentBoothNumber,
        });
        break;
      }

      case "REQUEUE": {
        if (
          token.status !== "NO_SHOW" &&
          token.status !== "DEFERRED_DOCS" &&
          token.status !== "EXPIRED" &&
          token.status !== "CANCELLED"
        ) {
          throwInvalidTransition(token.token_code);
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
            completed_at: null,
            recall_count: 0,
            joined_at: trx.fn.now(),
          });

        await trx("queue_events").insert({
          office_id: officeId,
          type: "TOKEN_REQUEUED",
          actor: eventActor,
          service_id: token.service_id,
          token_code: token.token_code,
          booth_number: null,
        });
        break;
      }
    }

    return enrichTokenById(token.id, trx);
  });
}
