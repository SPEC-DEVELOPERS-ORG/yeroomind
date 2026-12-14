import { CheckCircle2, PauseCircle, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ServiceStatus } from "@shared/types";

const STATUS_PILL: Record<ServiceStatus, string> = {
  OPEN: "border-emerald-300/30 bg-emerald-400/15 text-emerald-200",
  PAUSED: "border-amber-300/30 bg-amber-400/15 text-amber-200",
  CLOSED: "border-white/10 bg-white/[0.06] text-slate-300",
};

export interface DisplayStatusPillProps {
  status: ServiceStatus;
}

export default function DisplayStatusPill({ status }: DisplayStatusPillProps) {
  const { t } = useTranslation();
  const Icon =
    status === "OPEN"
      ? CheckCircle2
      : status === "PAUSED"
        ? PauseCircle
        : XCircle;

  return (
    <span
      className={`display-status-pill inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.62rem] font-black uppercase tracking-[0.12em] ${STATUS_PILL[status]}`}
    >
      <Icon size={12} aria-hidden="true" />
      {t(`display.${status.toLowerCase()}`)}
    </span>
  );
}
