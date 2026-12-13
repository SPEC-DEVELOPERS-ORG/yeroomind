import { MapPin, Timer, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PublicServiceBoard, ServiceStatus } from "@shared/types";
import DisplayEmptyState from "./DisplayEmptyState";
import DisplayStatusPill from "./DisplayStatusPill";

const STATUS_CARD: Record<ServiceStatus, string> = {
  OPEN:
    "border-white/12 from-slate-900/95 via-slate-900/85 to-slate-950/95 shadow-[0_28px_70px_-38px_rgba(0,0,0,0.95)]",
  PAUSED:
    "border-amber-300/25 from-amber-950/35 via-slate-900/90 to-slate-950/95 shadow-[0_28px_70px_-38px_rgba(0,0,0,0.95)]",
  CLOSED:
    "border-white/[0.07] from-slate-900/75 via-slate-950/90 to-slate-950/95 shadow-[0_20px_50px_-40px_rgba(0,0,0,0.9)]",
};

const STATUS_BAR: Record<ServiceStatus, string> = {
  OPEN: "bg-emerald-400",
  PAUSED: "bg-amber-400",
  CLOSED: "bg-slate-600",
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
  const hasMultipleCalls = board.current.length > 1;

  return (
    <article
      data-service={board.serviceId}
      data-status={board.status}
      className={`display-service-card relative flex min-h-[15.5rem] flex-col overflow-hidden rounded-[1.35rem] border bg-gradient-to-b sm:min-h-[16.5rem] lg:min-h-0 ${STATUS_CARD[board.status]}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 z-20 h-1 ${STATUS_BAR[board.status]}`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-7 -right-4 z-0 select-none text-[7rem] font-black leading-none tracking-tighter text-white/[0.025]"
      >
        {board.prefix}
      </span>

      <header className="relative z-10 flex shrink-0 items-start justify-between gap-2.5 border-b border-white/10 px-4 pb-3 pt-4 xl:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-px inline-flex shrink-0 items-center rounded-md border border-blue-300/25 bg-blue-400/10 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-[0.16em] text-blue-100">
            {board.prefix}
          </span>
          <h2
            className="line-clamp-2 text-[0.95rem] font-bold leading-snug text-white xl:text-base"
            title={serviceName}
          >
            {serviceName}
          </h2>
        </div>
        <DisplayStatusPill status={board.status} />
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col px-4 pb-3.5 pt-3 xl:px-5">
        <p className="shrink-0 text-[0.62rem] font-black uppercase tracking-[0.2em] text-slate-400">
          {t("display.nowServing")}
        </p>

        <div
          aria-live="polite"
          className="flex min-h-0 flex-1 items-center justify-center py-2"
        >
          {board.current.length === 0 ? (
            <DisplayEmptyState
              key={`${board.status}-${board.waitingCount}-${
                autoCallEnabled ? "auto" : "manual"
              }`}
              board={board}
              autoCallEnabled={autoCallEnabled}
            />
          ) : (
            <ul className="w-full space-y-2">
              {board.current.map((call) => (
                <li
                  key={`${call.tokenCode}-${call.status}-${call.boothNumber ?? "none"}`}
                  data-token={call.tokenCode}
                  className="display-token-enter flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.055] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:px-4 sm:py-3"
                >
                  <div className="min-w-0">
                    <p
                      className={`whitespace-nowrap font-extrabold leading-none tracking-tight tabular-nums text-white ${
                        hasMultipleCalls
                          ? "display-token-code display-token-code--compact"
                          : "display-token-code"
                      }`}
                    >
                      {call.tokenCode}
                    </p>
                    <p className="mt-1.5 text-[0.6rem] font-black uppercase tracking-[0.18em] text-blue-200/80">
                      {t(`tracker.status.${call.status}`)}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue-300/25 bg-blue-400/10 px-2.5 py-1.5 text-[0.68rem] font-bold text-blue-100 sm:text-xs">
                    <MapPin size={13} aria-hidden="true" />
                    {t("display.booth", { number: call.boothNumber ?? "—" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <dl className="mt-2 grid shrink-0 grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10">
          <div className="flex items-center gap-2.5 bg-slate-950/50 px-3 py-2.5">
            <Users size={16} className="shrink-0 text-blue-300" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                {t("display.waiting")}
              </dt>
              <dd className="text-xl font-black leading-none tabular-nums text-white">
                {board.waitingCount}
              </dd>
            </div>
          </div>
          <div className="flex items-center gap-2.5 bg-slate-950/50 px-3 py-2.5">
            <Timer size={16} className="shrink-0 text-blue-300" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                {t("display.estimatedWait")}
              </dt>
              <dd className="text-xl font-black leading-none tabular-nums text-white">
                {board.ewtMinutes === "unavailable"
                  ? "—"
                  : t("display.minutes", { count: board.ewtMinutes })}
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </article>
  );
}
