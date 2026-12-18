import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "motion/react";
import { Building, Clock3, Layers, Ticket, Users } from "lucide-react";
import type { Token } from "@shared/types";

export interface QueueTokenCardProps {
  ticket: Token | null;
  loading?: boolean;
  serviceName?: string;
  onJoinQueue?: () => void;
}

const FINISHED_STATUSES = new Set([
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "DEFERRED_DOCS",
  "EXPIRED",
]);

const EASE_CIVIC = [0.22, 1, 0.36, 1] as const;

/**
 * Displays the citizen's digital queue token, an active queue position tracker,
 * and dynamic multi-booth estimated wait time (or loading / empty states).
 */
export default function QueueTokenCard({
  ticket,
  loading = false,
  serviceName,
  onJoinQueue,
}: QueueTokenCardProps) {
  const { t } = useTranslation();

  if (loading) {
    return (
      <section
        aria-label={t("common.loading")}
        className="animate-pulse overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
      >
        <div className="bg-gray-200 px-6 py-7">
          <div className="h-4 w-28 rounded bg-gray-300" />
          <div className="mt-3 h-11 w-40 rounded bg-gray-300" />
        </div>
        <div className="space-y-5 p-6">
          <div className="h-16 rounded-xl bg-gray-100" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="h-24 rounded-xl bg-gray-100" />
            <div className="h-24 rounded-xl bg-gray-100" />
          </div>
        </div>
      </section>
    );
  }

  if (!ticket) {
    return (
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: EASE_CIVIC }}
        className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
      >
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-pink-50 text-[#BE185D]">
          <Ticket size={24} aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-[#111827]">
          {t("tracker.emptyTitle")}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-gray-600">
          {t("tracker.emptyDescription")}
        </p>
        {onJoinQueue && (
          <button
            type="button"
            onClick={onJoinQueue}
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D] active:scale-[0.98]"
          >
            {t("tracker.backToCenter")}
          </button>
        )}
      </motion.section>
    );
  }

  const isCalled = ticket.status === "CALLED" || ticket.status === "RECALLED";
  const isInService = ticket.status === "IN_SERVICE";
  const isWaiting = ticket.status === "WAITING";
  const isFinished = FINISHED_STATUSES.has(ticket.status);

  const activeBooths = ticket.activeBooths ?? 1;
  const queueTotal = Math.max(ticket.queueTotal ?? 1, ticket.applicantsAhead + 1);
  const positionNumber = isWaiting ? ticket.applicantsAhead + 1 : 0;

  // Progress bar scales toward 100% as applicants ahead complete capture.
  const progressPercent = isCalled || isInService
    ? 100
    : isFinished
      ? 100
      : Math.max(12, Math.round(((queueTotal - ticket.applicantsAhead) / queueTotal) * 100));

  const headerClasses =
    isCalled || isInService
      ? "bg-emerald-800 text-white"
      : isFinished
        ? "bg-gray-800 text-white"
        : "bg-[#111827] text-white";

  const statusBadgeClasses =
    isCalled || isInService
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : isWaiting
        ? "border-pink-200 bg-pink-50 text-[#9D174D]"
        : "border-gray-200 bg-gray-100 text-gray-800";

  const aheadDisplay = isWaiting ? ticket.applicantsAhead : 0;
  const waitDisplay =
    ticket.ewtMinutes === "unavailable"
      ? t("tracker.unavailable")
      : ticket.ewtMinutes === 0
        ? t("tracker.readyNow")
        : t("tracker.aboutMinutes", { count: ticket.ewtMinutes });

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_CIVIC }}
      aria-labelledby="digital-token-heading"
      className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
    >
      <div
        className={`px-6 py-6 transition-colors duration-300 sm:px-8 ${headerClasses}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-300">
              {t("tracker.yourTicket")}
            </p>
            <h1
              id="digital-token-heading"
              className="mt-1.5 text-4xl font-extrabold tracking-tight tabular-nums text-white sm:text-5xl"
            >
              {ticket.tokenCode}
            </h1>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={ticket.status}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.2, ease: EASE_CIVIC }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusBadgeClasses}`}
            >
              <span
                className={`size-2 rounded-full ${
                  isCalled || isInService
                    ? "civic-live-dot bg-[#10B981]"
                    : isWaiting
                      ? "bg-[#DB2777]"
                      : "bg-gray-500"
                }`}
                aria-hidden="true"
              />
              {t(`tracker.status.${ticket.status}`)}
            </motion.span>
          </AnimatePresence>
        </div>

        {(serviceName || ticket.centerName) && (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-gray-200">
            {serviceName && <span>{serviceName}</span>}
            {ticket.centerName && (
              <span className="inline-flex items-center gap-1.5">
                <Building size={13} aria-hidden="true" />
                {ticket.centerName}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="space-y-6 p-6 sm:p-8">
        {/* Active Queue Position Tracker */}
        <div className="rounded-xl border border-gray-200 bg-[#FAFAFC] p-4 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111827]">
              <Layers size={16} className="text-[#BE185D]" aria-hidden="true" />
              {t("tracker.positionTracker")}
            </span>
            <span className="text-sm font-bold tabular-nums text-[#BE185D]">
              {isCalled || isInService
                ? t("tracker.boothAssigned", { number: ticket.boothNumber ?? "—" })
                : isWaiting
                  ? t("tracker.queueRank", {
                      position: positionNumber,
                      total: queueTotal,
                    })
                  : t(`tracker.status.${ticket.status}`)}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={t("tracker.positionTracker")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-gray-200"
          >
            <motion.div
              initial={false}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.45, ease: EASE_CIVIC }}
              className={`h-full rounded-full transition-colors duration-300 ${
                isCalled || isInService
                  ? "bg-[#10B981]"
                  : isFinished
                    ? "bg-gray-500"
                    : "bg-[#DB2777]"
              }`}
            />
          </div>

          <p className="mt-2.5 text-xs text-gray-600">
            {isWaiting
              ? t("tracker.multiBoothNote", { count: activeBooths })
              : isCalled || isInService
                ? t("tracker.proceedBoothNote", {
                    number: ticket.boothNumber ?? "—",
                  })
                : t("tracker.completedNote")}
          </p>
        </div>

        {/* Metrics Grid: Applicants Ahead & Dynamic Multi-Booth EWT */}
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-xl border border-gray-200 bg-white p-4 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md sm:p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
              <Users size={15} className="text-[#BE185D]" aria-hidden="true" />
              {t("tracker.applicantsAhead")}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={aheadDisplay}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_CIVIC }}
                className="mt-2 text-3xl font-extrabold tabular-nums text-[#111827]"
              >
                {aheadDisplay}
              </motion.p>
            </AnimatePresence>
            <p className="mt-1 text-xs text-gray-600">
              {isWaiting && ticket.applicantsAhead === 0
                ? t("tracker.nextInLine")
                : t("tracker.activeBoothsCount", { count: activeBooths })}
            </p>
          </article>

          <article className="rounded-xl border border-gray-200 bg-white p-4 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md sm:p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
              <Clock3 size={15} className="text-[#BE185D]" aria-hidden="true" />
              {t("tracker.estimatedWait")}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={waitDisplay}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_CIVIC }}
                className="mt-2 text-3xl font-extrabold tabular-nums text-[#111827]"
              >
                {waitDisplay}
              </motion.p>
            </AnimatePresence>
            <p className="mt-1 text-xs text-gray-600">
              {ticket.serviceDurationMins
                ? t("tracker.boothPace", {
                    minutes: ticket.serviceDurationMins,
                    booths: activeBooths,
                  })
                : t("tracker.activeBoothsCount", { count: activeBooths })}
            </p>
          </article>
        </div>
      </div>
    </motion.section>
  );
}
