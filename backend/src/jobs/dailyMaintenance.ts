import pino from "pino";
import { db } from "../config/db.js";
import { getCenterLocalDate } from "../utils/dateTime.js";

const logger = pino({ name: "yeroomind-daily-maintenance" });

const MAINTENANCE_TIMEZONE = "Africa/Addis_Ababa";
const RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

let schedulerTimer: NodeJS.Timeout | null = null;

export interface DailyMaintenanceResult {
  serviceDate: string;
  expiredTokens: number;
  anonymizedTokens: number;
  anonymizedRequests: number;
  prunedIdempotencyKeys: number;
}

/**
 * Returns milliseconds until the next 00:00 in Africa/Addis_Ababa (UTC+3).
 */
export function getMsUntilNextMidnightAddisAbaba(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: MAINTENANCE_TIMEZONE,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now);

  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const second = Number(parts.find((p) => p.type === "second")?.value ?? 0);
  const ms = now.getUTCMilliseconds();

  const elapsedTodayMs = ((hour * 60 + minute) * 60 + second) * 1000 + ms;
  const remainingMs = DAY_MS - elapsedTodayMs;
  return remainingMs > 0 ? remainingMs : DAY_MS;
}

/**
 * Runs daily maintenance:
 * 1. Marks leftover WAITING tokens from previous service_date as EXPIRED.
 * 2. Anonymizes applicant_name and phone_hash on rows older than 30 days.
 * 3. Prunes idempotency keys older than 30 days.
 */
export async function runDailyMaintenance(
  now = new Date(),
): Promise<DailyMaintenanceResult> {
  const serviceDate = getCenterLocalDate(MAINTENANCE_TIMEZONE, now);
  const cutoffDate = new Date(now.getTime() - RETENTION_DAYS * DAY_MS);

  return db.transaction(async (trx) => {
    const expiredTokens = await trx("queue_tokens")
      .where("status", "WAITING")
      .andWhere("service_date", "<", serviceDate)
      .update({
        status: "EXPIRED",
        booth_id: null,
      });

    const anonymizedTokens = await trx("queue_tokens")
      .where("joined_at", "<", cutoffDate)
      .andWhereNot("phone_hash", "ANONYMIZED")
      .update({
        applicant_name: "Anonymized",
        phone_hash: "ANONYMIZED",
      });

    const anonymizedRequests = await trx("service_requests")
      .where("created_at", "<", cutoffDate)
      .andWhereNot("phone_hash", "ANONYMIZED")
      .update({
        applicant_name: "Anonymized",
        phone_hash: "ANONYMIZED",
        updated_at: trx.fn.now(),
      });

    const prunedIdempotencyKeys = await trx("idempotency_keys")
      .where("created_at", "<", cutoffDate)
      .del();

    const result: DailyMaintenanceResult = {
      serviceDate,
      expiredTokens: Number(expiredTokens),
      anonymizedTokens: Number(anonymizedTokens),
      anonymizedRequests: Number(anonymizedRequests),
      prunedIdempotencyKeys: Number(prunedIdempotencyKeys),
    };

    logger.info(result, "Daily maintenance completed");
    return result;
  });
}

function scheduleNextRun(): void {
  const delayMs = getMsUntilNextMidnightAddisAbaba();
  logger.info(
    { delayMinutes: Math.round(delayMs / 60_000), timezone: MAINTENANCE_TIMEZONE },
    "Scheduled next daily maintenance run",
  );

  schedulerTimer = setTimeout(async () => {
    try {
      await runDailyMaintenance();
    } catch (error) {
      logger.error({ error }, "Daily maintenance run failed");
    } finally {
      scheduleNextRun();
    }
  }, delayMs);

  // Do not keep Node alive solely for the background timer.
  schedulerTimer.unref();
}

export function startDailyMaintenanceScheduler(): void {
  if (schedulerTimer) return;
  scheduleNextRun();
}

export function stopDailyMaintenanceScheduler(): void {
  if (schedulerTimer) {
    clearTimeout(schedulerTimer);
    schedulerTimer = null;
  }
}
