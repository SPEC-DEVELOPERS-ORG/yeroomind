import type { Knex } from "knex";
import { db } from "../../config/db.js";
import type { ServiceStatus } from "../../utils/platformMappers.js";

const ROLLING_WINDOW_SIZE = 15;

export function calculateEwtMinutes(
  serviceStatus: ServiceStatus,
  durationMins: number,
  activeBooths: number,
  applicantsAhead: number,
): number | "unavailable" {
  if (serviceStatus !== "OPEN" || activeBooths <= 0) {
    return "unavailable";
  }
  const safeAhead = Math.max(0, applicantsAhead);
  const safeDuration = Math.max(1, durationMins);
  return Math.max(0, Math.ceil((safeAhead * safeDuration) / activeBooths));
}

export async function getEffectiveDurationMins(
  serviceId: string,
  defaultDurationMins: number,
  conn: Knex | Knex.Transaction = db,
): Promise<number> {
  const rows = (await conn("queue_tokens")
    .select(
      conn.raw(
        "EXTRACT(EPOCH FROM (completed_at - started_at)) / 60.0 AS duration_mins",
      ),
    )
    .where({ service_id: serviceId, status: "COMPLETED" })
    .whereNotNull("started_at")
    .whereNotNull("completed_at")
    .andWhereRaw("completed_at >= started_at")
    .orderBy("completed_at", "desc")
    .limit(ROLLING_WINDOW_SIZE)) as Array<{ duration_mins: string | number }>;

  if (rows.length === 0) {
    return defaultDurationMins;
  }

  const durations = rows
    .map((row) => Number(row.duration_mins))
    .filter((val) => Number.isFinite(val) && val > 0);

  if (durations.length === 0) {
    return defaultDurationMins;
  }

  const average =
    durations.reduce((sum, val) => sum + val, 0) / durations.length;
  return Math.max(1, Math.round(average));
}

export async function computeServiceEwt(
  serviceId: string,
  applicantsAhead: number,
  conn: Knex | Knex.Transaction = db,
): Promise<number | "unavailable"> {
  const service = await conn("services")
    .select("id", "status", "default_duration_mins")
    .where({ id: serviceId })
    .first<{
      id: string;
      status: ServiceStatus;
      default_duration_mins: number;
    }>();

  if (!service || service.status !== "OPEN") {
    return "unavailable";
  }

  const activeBoothRow = await conn("booths")
    .where({ service_id: serviceId, status: "ACTIVE" })
    .count<{ count: string }>("id as count")
    .first();

  const activeBooths = Number(activeBoothRow?.count ?? 0);
  if (activeBooths <= 0) {
    return "unavailable";
  }

  const effectiveDuration = await getEffectiveDurationMins(
    serviceId,
    service.default_duration_mins,
    conn,
  );

  return calculateEwtMinutes(
    service.status,
    effectiveDuration,
    activeBooths,
    applicantsAhead,
  );
}
