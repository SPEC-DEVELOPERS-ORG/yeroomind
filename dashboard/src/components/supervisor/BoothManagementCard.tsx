import { CircleSlash, PauseCircle, PlayCircle, Settings2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Booth, BoothStatus, Service } from "../../types";
import { SECTION_HOVER, statusTone } from "../../utils/styles";
import Card from "../common/Card";

export interface BoothManagementCardProps {
  booths: Booth[];
  servicesById: Map<string, Service>;
  officerNamesById?: Map<string, string>;
  pending: string | null;
  onChangeStatus: (booth: Booth, status: BoothStatus) => void;
}

export default function BoothManagementCard({
  booths,
  servicesById,
  officerNamesById,
  pending,
  onChangeStatus,
}: BoothManagementCardProps) {
  const { t } = useTranslation();

  return (
    <Card className={`p-5 ${SECTION_HOVER}`}>
      <h2 className="flex items-center gap-2 type-card-title text-[#111827]">
        <Settings2 size={19} className="text-[#BE185D]" aria-hidden="true" />
        {t("supervisor.booths")}
      </h2>
      <ul className="mt-4 space-y-3">
        {booths.map((booth) => {
          const service = servicesById.get(booth.serviceId);
          const customLabel = booth.label?.trim();
          const title =
            customLabel || `${t("supervisor.booth")} ${booth.boothNumber}`;
          const assignedOfficer = booth.assignedOfficerId
            ? officerNamesById?.get(booth.assignedOfficerId)
            : undefined;
          return (
            <li
              key={booth.id}
              className="rounded-xl border border-gray-200 bg-[#FAFAFC] px-3 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-bold text-[#111827]">
                    <span
                      className={`size-2 rounded-full ${
                        booth.status === "ACTIVE"
                          ? "bg-[#10B981]"
                          : booth.status === "PAUSED"
                            ? "bg-amber-500"
                            : "bg-gray-400"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{title}</span>
                    {customLabel && (
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-gray-500 border border-gray-200">
                        #{String(booth.boothNumber).padStart(2, "0")}
                      </span>
                    )}
                  </p>
                  <p className="type-meta mt-0.5">
                    {service?.name ?? "—"}
                    {assignedOfficer ? ` · ${assignedOfficer}` : ""}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-[0.6875rem] font-black uppercase tracking-wide ${statusTone(booth.status)}`}
                >
                  {t(`supervisor.boothStatus.${booth.status.toLowerCase()}`)}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {booth.status !== "ACTIVE" && (
                  <button
                    type="button"
                    disabled={pending !== null}
                    onClick={() => onChangeStatus(booth, "ACTIVE")}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <PlayCircle size={14} aria-hidden="true" />
                    {t("supervisor.activate")}
                  </button>
                )}
                {booth.status === "ACTIVE" && (
                  <button
                    type="button"
                    disabled={pending !== null}
                    onClick={() => onChangeStatus(booth, "PAUSED")}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                  >
                    <PauseCircle size={14} aria-hidden="true" />
                    {t("supervisor.pause")}
                  </button>
                )}
                {booth.status !== "CLOSED" && (
                  <button
                    type="button"
                    disabled={pending !== null}
                    onClick={() => onChangeStatus(booth, "CLOSED")}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                  >
                    <CircleSlash size={14} aria-hidden="true" />
                    {t("supervisor.close")}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
