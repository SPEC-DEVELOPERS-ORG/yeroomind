import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "motion/react";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock3,
  LogOut,
  MapPin,
} from "lucide-react";
import type { Token } from "@shared/types";

export interface QueueAlertBannerProps {
  ticket: Token;
  connection: "connected" | "polling" | "connecting";
  busyAction?: "cancel" | "reschedule" | null;
  onReschedule?: () => void;
  onLeaveLine?: () => void;
  onUnlockAlerts?: () => void;
}

const EASE_CIVIC = [0.22, 1, 0.36, 1] as const;

/**
 * Real-time notification and alert banner for active citizen tickets.
 * Surfaces approaching-turn warnings, booth call-forward directives,
 * and safe inline actions to reschedule or leave the line.
 */
export default function QueueAlertBanner({
  ticket,
  connection,
  busyAction = null,
  onReschedule,
  onLeaveLine,
  onUnlockAlerts,
}: QueueAlertBannerProps) {
  const { t } = useTranslation();
  const [confirmingLeave, setConfirmingLeave] = useState(false);

  const isCalled = ticket.status === "CALLED" || ticket.status === "RECALLED";
  const isInService = ticket.status === "IN_SERVICE";
  const isWaiting = ticket.status === "WAITING";

  const isApproaching =
    isWaiting &&
    ((typeof ticket.ewtMinutes === "number" && ticket.ewtMinutes <= 15) ||
      ticket.applicantsAhead <= 3);

  const canReschedule = isWaiting || isCalled;
  const canLeave = isWaiting || isCalled;

  const toneClasses = isCalled || isInService
    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
    : isApproaching
      ? "border-amber-300 bg-amber-50 text-amber-950"
      : isWaiting
        ? "border-gray-200 bg-white text-[#111827]"
        : "border-gray-200 bg-gray-50 text-[#111827]";

  const Icon = isCalled
    ? MapPin
    : isInService
      ? CheckCircle2
      : isApproaching
        ? BellRing
        : Clock3;

  let heading = t(`tracker.status.${ticket.status}`);
  let detail: string;

  if (isCalled) {
    heading = t("tracker.proceedToBooth", {
      number: ticket.boothNumber ?? "—",
    });
    detail =
      ticket.status === "RECALLED"
        ? t("tracker.calledAgain")
        : t("tracker.calledDetail");
  } else if (isInService) {
    heading = t("tracker.inServiceAtBooth", {
      number: ticket.boothNumber ?? "—",
    });
    detail = t("tracker.inServiceDetail");
  } else if (isApproaching) {
    heading =
      typeof ticket.ewtMinutes === "number" && ticket.ewtMinutes > 0
        ? t("tracker.approachingWithMinutes", { minutes: ticket.ewtMinutes })
        : t("tracker.getReady");
    detail = t("tracker.approachingDetail");
  } else if (isWaiting) {
    heading = t("tracker.waitingHeadline");
    detail = t("tracker.awaitingTurn");
  } else {
    detail = t("tracker.finishedDetail");
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_CIVIC }}
      role={isCalled || isApproaching ? "alert" : "status"}
      aria-live={isCalled ? "assertive" : "polite"}
      className={`rounded-2xl border p-5 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md sm:p-6 ${toneClasses}`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5">
          <span
            className={`grid size-11 shrink-0 place-items-center rounded-xl transition-colors duration-300 ${
              isCalled || isInService
                ? "bg-emerald-700 text-white"
                : isApproaching
                  ? "bg-amber-600 text-white"
                  : "bg-[#BE185D] text-white"
            }`}
          >
            <Icon size={20} aria-hidden="true" />
          </span>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={heading}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_CIVIC }}
                  className="text-base font-bold sm:text-lg"
                >
                  {heading}
                </motion.p>
              </AnimatePresence>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-wide text-[#111827]">
                <span
                  className={`size-1.5 rounded-full ${
                    connection === "connected"
                      ? "civic-live-dot bg-[#10B981]"
                      : "bg-[#DB2777]"
                  }`}
                  aria-hidden="true"
                />
                {connection === "connected"
                  ? t("tracker.live")
                  : t("tracker.polling")}
              </span>
            </div>
            <p className="mt-1 text-sm opacity-90">{detail}</p>
          </div>
        </div>

        {(canReschedule || canLeave || isApproaching) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {isApproaching && onUnlockAlerts && (
              <button
                type="button"
                onClick={onUnlockAlerts}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-bold text-amber-950 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-amber-100 active:scale-[0.98]"
              >
                <BellRing size={15} aria-hidden="true" />
                {t("tracker.enableAlerts")}
              </button>
            )}

            {canReschedule && onReschedule && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setConfirmingLeave(false);
                  onReschedule();
                }}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111827] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-xs active:scale-[0.98] disabled:opacity-50"
              >
                <CalendarClock size={15} className="text-[#BE185D]" aria-hidden="true" />
                {busyAction === "reschedule"
                  ? t("tracker.rescheduling")
                  : t("tracker.reschedule")}
              </button>
            )}

            {canLeave && onLeaveLine && !confirmingLeave && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setConfirmingLeave(true)}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-red-50 active:scale-[0.98] disabled:opacity-50"
              >
                <LogOut size={15} aria-hidden="true" />
                {t("tracker.cancel")}
              </button>
            )}
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {confirmingLeave && canLeave && onLeaveLine && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: "auto", marginTop: 16 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            transition={{ duration: 0.2, ease: EASE_CIVIC }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-[#111827]">
              <p className="font-semibold">{t("tracker.confirmLeave")}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingLeave(false)}
                  className="min-h-9 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 transition-all duration-200 ease-out hover:bg-gray-50 active:scale-[0.98]"
                >
                  {t("tracker.keepSpot")}
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    setConfirmingLeave(false);
                    onLeaveLine();
                  }}
                  className="min-h-9 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white transition-all duration-200 ease-out hover:bg-red-800 active:scale-[0.98] disabled:opacity-50"
                >
                  {busyAction === "cancel"
                    ? t("tracker.cancelling")
                    : t("tracker.confirmLeaveButton")}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
