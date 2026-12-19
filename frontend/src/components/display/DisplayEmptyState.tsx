import { CheckCircle2, PauseCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface DisplayEmptyStateProps {
  waitingTotal: number;
  openCount: number;
  autoCallEnabled: boolean;
}

export default function DisplayEmptyState({
  waitingTotal,
  openCount,
  autoCallEnabled,
}: DisplayEmptyStateProps) {
  const { t } = useTranslation();

  const hasOpenCounters = openCount > 0;
  const Icon = hasOpenCounters ? CheckCircle2 : PauseCircle;

  return (
    <div className="display-empty-enter flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
      <span
        className={`grid size-12 place-items-center rounded-full border ${
          hasOpenCounters
            ? "border-blue-400/25 bg-blue-500/10 text-blue-200"
            : "border-amber-300/25 bg-amber-400/10 text-amber-200"
        }`}
      >
        <Icon size={22} aria-hidden="true" />
      </span>

      <h3 className="mt-4 text-xl font-semibold tracking-tight text-white">
        {waitingTotal > 0
          ? autoCallEnabled
            ? t("display.readyTitle")
            : t("display.manualTitle")
          : hasOpenCounters
            ? t("display.queueClearTitle")
            : t("display.pausedTitle")}
      </h3>

      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400 sm:text-sm">
        {waitingTotal > 0
          ? autoCallEnabled
            ? t("display.readyBody")
            : t("display.manualBody")
          : hasOpenCounters
            ? t("display.queueClearBody")
            : t("display.pausedBody")}
      </p>
    </div>
  );
}
