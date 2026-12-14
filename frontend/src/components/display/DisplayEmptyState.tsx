import { Hourglass, PauseCircle, Ticket, Users, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PublicServiceBoard } from "@shared/types";

export interface DisplayEmptyStateProps {
  board: PublicServiceBoard;
  autoCallEnabled: boolean;
}

export default function DisplayEmptyState({
  board,
  autoCallEnabled,
}: DisplayEmptyStateProps) {
  const { t } = useTranslation();

  let icon = Ticket;
  let tone = "border-white/12 bg-white/[0.05] text-slate-300";
  let title = t("display.queueClearTitle");
  let body = t("display.queueClearBody");

  if (board.status === "PAUSED") {
    icon = PauseCircle;
    tone = "border-amber-300/30 bg-amber-400/10 text-amber-200";
    title = t("display.pausedTitle");
    body = t("display.pausedBody");
  } else if (board.status === "CLOSED") {
    icon = XCircle;
    tone = "border-white/10 bg-white/[0.04] text-slate-400";
    title = t("display.closedTitle");
    body = t("display.closedBody");
  } else if (board.waitingCount > 0) {
    icon = autoCallEnabled ? Hourglass : Users;
    tone = "border-blue-300/25 bg-blue-400/10 text-blue-200";
    title = autoCallEnabled
      ? t("display.readyTitle")
      : t("display.manualTitle");
    body = autoCallEnabled ? t("display.readyBody") : t("display.manualBody");
  }

  const Icon = icon;

  return (
    <div className="display-empty-enter flex flex-col items-center justify-center text-center">
      <span
        className={`grid size-11 place-items-center rounded-full border ${tone}`}
      >
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="mt-2.5 text-sm font-bold text-slate-100 sm:text-base">
        {title}
      </p>
      <p className="mt-1 max-w-[24rem] text-xs leading-relaxed text-slate-400 sm:text-sm">
        {body}
      </p>
    </div>
  );
}
