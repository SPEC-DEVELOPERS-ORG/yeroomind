import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { QueueAutomationConfig } from "@shared/types";
import { SECTION_HOVER } from "@shared/utils/styles";
import Card from "@shared/components/common/Card";

export interface AutomationConfigCardProps {
  configDraft: QueueAutomationConfig;
  pending: string | null;
  onChange: (nextConfig: QueueAutomationConfig) => void;
  onSave: () => void;
}

export default function AutomationConfigCard({
  configDraft,
  pending,
  onChange,
  onSave,
}: AutomationConfigCardProps) {
  const { t } = useTranslation();

  const isConfigValid =
    Number.isFinite(configDraft.responseTimeoutSeconds) &&
    configDraft.responseTimeoutSeconds >= 30 &&
    configDraft.responseTimeoutSeconds <= 3600 &&
    Number.isInteger(configDraft.recallLimit) &&
    configDraft.recallLimit >= 0 &&
    configDraft.recallLimit <= 10;

  return (
    <Card className={`p-5 ${SECTION_HOVER}`}>
      <h2 className="flex items-center gap-2 type-card-title text-[#111827]">
        <RefreshCw size={19} className="text-[#BE185D]" aria-hidden="true" />
        {t("supervisor.automation.title")}
      </h2>
      <p className="mt-1.5 text-xs font-bold uppercase tracking-wide">
        <span
          className={`rounded-full px-2.5 py-1 ${configDraft.autoCallEnabled ? "bg-emerald-50 text-emerald-900 border border-emerald-200" : "bg-amber-50 text-amber-900 border border-amber-200"}`}
        >
          {configDraft.autoCallEnabled
            ? t("supervisor.automation.enabled")
            : t("supervisor.automation.disabled")}
        </span>
      </p>
      <label className="mt-4 flex items-start gap-3 rounded-xl border border-gray-200 px-3 py-3 text-sm font-semibold text-[#111827]">
        <input
          type="checkbox"
          checked={configDraft.autoCallEnabled}
          onChange={(event) =>
            onChange({
              ...configDraft,
              autoCallEnabled: event.target.checked,
            })
          }
          className="mt-0.5 size-4 accent-[#BE185D]"
        />
        {t("supervisor.automation.autoCall")}
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="type-label text-xs">
          {t("supervisor.automation.timeout")}
          <input
            type="number"
            min={30}
            max={3600}
            value={configDraft.responseTimeoutSeconds}
            onChange={(event) =>
              onChange({
                ...configDraft,
                responseTimeoutSeconds: Number(event.target.value),
              })
            }
            className="form-control mt-1"
          />
        </label>
        <label className="type-label text-xs">
          {t("supervisor.automation.recallLimit")}
          <input
            type="number"
            min={0}
            max={10}
            value={configDraft.recallLimit}
            onChange={(event) =>
              onChange({
                ...configDraft,
                recallLimit: Number(event.target.value),
              })
            }
            className="form-control mt-1"
          />
        </label>
      </div>
      <button
        type="button"
        disabled={pending !== null || !isConfigValid}
        onClick={onSave}
        className="mt-3 min-h-10 w-full rounded-lg bg-[#BE185D] px-3 text-sm font-bold text-white transition hover:bg-[#9D174D] disabled:opacity-50"
      >
        {pending === "automation-config"
          ? t("common.loading")
          : t("supervisor.automation.save")}
      </button>
    </Card>
  );
}
