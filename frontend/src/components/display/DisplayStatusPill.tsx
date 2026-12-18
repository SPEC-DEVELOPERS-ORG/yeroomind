import { useTranslation } from "react-i18next";
import type { ServiceStatus } from "@shared/types";

const STATUS_META: Record<
  ServiceStatus,
  { pill: string; dot: string }
> = {
  OPEN: {
    pill: "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
    dot: "bg-emerald-400",
  },
  PAUSED: {
    pill: "border-amber-300/25 bg-amber-400/10 text-amber-200",
    dot: "bg-amber-400",
  },
  CLOSED: {
    pill: "border-white/10 bg-white/[0.04] text-slate-400",
    dot: "bg-slate-500",
  },
};

export interface DisplayStatusPillProps {
  status: ServiceStatus;
}

export default function DisplayStatusPill({ status }: DisplayStatusPillProps) {
  const { t } = useTranslation();
  const meta = STATUS_META[status];

  return (
    <span
      className={`display-status-pill inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] ${meta.pill}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {t(`display.${status.toLowerCase()}`)}
    </span>
  );
}
