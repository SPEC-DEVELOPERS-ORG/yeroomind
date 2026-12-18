import { MapPin, Timer, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PublicServiceBoard, ServiceStatus } from "@shared/types";
import DisplayStatusPill from "./DisplayStatusPill";

const PREFIX_TONE: Record<ServiceStatus, string> = {
  OPEN: "border-blue-400/25 bg-blue-500/10 text-blue-200",
  PAUSED: "border-amber-300/25 bg-amber-400/10 text-amber-200",
  CLOSED: "border-white/10 bg-white/[0.04] text-slate-400",
};

export interface ServiceBoardCardProps {
  board: PublicServiceBoard;
  serviceName: string;
  autoCallEnabled: boolean;
}

export default function ServiceBoardCard({
  board,
  serviceName,
  autoCallEnabled,
}: ServiceBoardCardProps) {
  const { t } = useTranslation();

  let subtext = t("display.queueClearTitle");
  if (board.status === "PAUSED") {
    subtext = t("display.pausedTitle");
  } else if (board.status === "CLOSED") {
    subtext = t("display.closedTitle");
  } else if (board.current.length > 0) {
    subtext = `${board.current.length} active ${board.current.length === 1 ? "booth" : "booths"}`;
  } else if (board.waitingCount > 0) {
    subtext = autoCallEnabled ? t("display.readyTitle") : t("display.manualTitle");
  }

  return (
    <article
      data-service={board.serviceId}
      data-status={board.status}
      className={`group flex flex-col gap-3 px-5 py-4 transition-colors duration-200 hover:bg-white/[0.035] sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${
        board.status === "CLOSED" ? "opacity-70" : ""
      }`}
    >
      {/* Left: Prefix, Full Service Title, Live Status */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] ${PREFIX_TONE[board.status]}`}
          >
            {board.prefix}
          </span>
          <h3 className="text-[0.95rem] font-semibold tracking-tight text-white">
            {serviceName}
          </h3>
          <DisplayStatusPill status={board.status} />
        </div>

        {/* Active booth badges or quiet sub-status */}
        {board.current.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {board.current.map((call) => (
              <span
                key={`${call.tokenCode}-${call.status}-${call.boothNumber ?? "none"}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-100"
              >
                <span className="font-mono font-bold text-white">
                  {call.tokenCode}
                </span>
                <span className="text-blue-300/60">→</span>
                <MapPin size={11} aria-hidden="true" />
                <span>{t("display.booth", { number: call.boothNumber ?? "—" })}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">{subtext}</p>
        )}
      </div>

      {/* Right: Clean Tabular Metrics */}
      <dl className="flex shrink-0 items-center gap-6 border-t border-white/[0.06] pt-2.5 sm:border-t-0 sm:pt-0">
        <div className="min-w-[4.5rem] sm:text-right">
          <dt className="flex items-center gap-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-slate-400 sm:justify-end">
            <Users size={11} className="text-blue-300/80" aria-hidden="true" />
            {t("display.waiting")}
          </dt>
          <dd className="mt-0.5 font-mono text-lg font-bold leading-none tabular-nums text-white">
            {board.waitingCount}
          </dd>
        </div>

        <div className="h-7 w-px bg-white/[0.08]" aria-hidden="true" />

        <div className="min-w-[5.25rem] sm:text-right">
          <dt className="flex items-center gap-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-slate-400 sm:justify-end">
            <Timer size={11} className="text-blue-300/80" aria-hidden="true" />
            {t("display.estimatedWait")}
          </dt>
          <dd className="mt-0.5 font-mono text-lg font-bold leading-none tabular-nums text-white">
            {board.ewtMinutes === "unavailable"
              ? "—"
              : t("display.minutes", { count: board.ewtMinutes })}
          </dd>
        </div>
      </dl>
    </article>
  );
}
