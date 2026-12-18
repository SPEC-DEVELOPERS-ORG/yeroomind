import { CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Service, ServiceStatus } from "@shared/types";
import { SECTION_HOVER, statusTone } from "@shared/utils/styles";
import Card from "@shared/components/common/Card";

export interface ServiceDraft {
  name: string;
  prefix: string;
  dailyCap: number;
  defaultDurationMins: number;
  requiredDocs: string;
}

export interface ServiceConfigCardProps {
  service: Service;
  isEditing: boolean;
  draft: ServiceDraft | null;
  pending: string | null;
  onStartEdit: (service: Service) => void;
  onCancelEdit: () => void;
  onChangeDraft: (draft: ServiceDraft) => void;
  onSaveEdit: () => void;
  onChangeStatus: (service: Service, status: ServiceStatus) => void;
}

export default function ServiceConfigCard({
  service,
  isEditing,
  draft,
  pending,
  onStartEdit,
  onCancelEdit,
  onChangeDraft,
  onSaveEdit,
  onChangeStatus,
}: ServiceConfigCardProps) {
  const { t } = useTranslation();

  if (isEditing && draft) {
    return (
      <Card className={`p-5 ${SECTION_HOVER}`}>
        <div className="space-y-3">
          <label className="type-label block">
            {t("supervisor.serviceName")}
            <input
              value={draft.name}
              onChange={(event) =>
                onChangeDraft({ ...draft, name: event.target.value })
              }
              className="form-control mt-1.5"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="type-label">
              {t("supervisor.prefix")}
              <input
                value={draft.prefix}
                onChange={(event) =>
                  onChangeDraft({ ...draft, prefix: event.target.value })
                }
                className="form-control mt-1.5 uppercase"
              />
            </label>
            <label className="type-label">
              {t("supervisor.dailyCap")}
              <input
                type="number"
                min={0}
                value={draft.dailyCap}
                onChange={(event) =>
                  onChangeDraft({
                    ...draft,
                    dailyCap: Number(event.target.value),
                  })
                }
                className="form-control mt-1.5"
              />
            </label>
          </div>
          <label className="type-label block">
            {t("supervisor.defaultDuration")}
            <input
              type="number"
              min={1}
              value={draft.defaultDurationMins}
              onChange={(event) =>
                onChangeDraft({
                  ...draft,
                  defaultDurationMins: Number(event.target.value),
                })
              }
              className="form-control mt-1.5"
            />
          </label>
          <label className="type-label block">
            {t("supervisor.requiredDocs")}
            <textarea
              value={draft.requiredDocs}
              onChange={(event) =>
                onChangeDraft({ ...draft, requiredDocs: event.target.value })
              }
              rows={3}
              className="form-control mt-1.5 min-h-24 py-2"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onSaveEdit}
              disabled={pending !== null}
              className="min-h-10 rounded-lg bg-[#BE185D] px-4 text-sm font-bold text-white transition hover:bg-[#9D174D] disabled:opacity-50"
            >
              {pending === `service-save-${service.id}`
                ? t("common.loading")
                : t("supervisor.save")}
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-10 rounded-lg border border-gray-200 px-4 text-sm font-bold text-gray-700"
            >
              {t("supervisor.cancel")}
            </button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className={`p-5 ${SECTION_HOVER}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-pink-200 bg-pink-50 px-2 py-1 text-xs font-black text-[#9D174D]">
              {service.prefix}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-black uppercase tracking-wide ${statusTone(service.status)}`}
            >
              {t(`supervisor.status.${service.status.toLowerCase()}`)}
            </span>
          </div>
          <h2 className="type-card-title mt-2 text-[#111827]">{service.name}</h2>
          <p className="type-copy mt-1 font-semibold">
            {t("supervisor.dailyCap")}: {service.dailyCap} ·{" "}
            {t("supervisor.defaultDuration")}: {service.defaultDurationMins}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartEdit(service)}
          className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm font-bold text-[#111827] transition hover:border-pink-300"
        >
          {t("supervisor.edit")}
        </button>
      </div>

      <ul className="mt-3 space-y-1">
        {service.requiredDocs.map((document) => (
          <li key={document} className="flex items-center gap-2 text-sm text-gray-600">
            <CheckCircle2 size={14} className="text-[#10B981]" aria-hidden="true" />
            {document}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2">
        {(["OPEN", "PAUSED", "CLOSED"] as ServiceStatus[]).map((status) => (
          <button
            key={status}
            type="button"
            disabled={pending !== null || service.status === status}
            onClick={() => onChangeStatus(service, status)}
            className={`min-h-10 flex-1 rounded-lg px-3 text-xs font-black uppercase tracking-wide transition disabled:opacity-100 ${
              service.status === status
                ? statusTone(status)
                : "border border-gray-200 bg-white text-gray-600 hover:border-pink-300"
            }`}
          >
            {t(`supervisor.status.${status.toLowerCase()}`)}
          </button>
        ))}
      </div>
    </Card>
  );
}
