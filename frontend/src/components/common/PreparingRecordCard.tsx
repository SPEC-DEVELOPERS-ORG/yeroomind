import type { ReactNode } from "react";
import { CheckCircle2, IdCard } from "lucide-react";
import type { PreparingSummary, ServiceRequestStatus } from "../../types/serviceRequest";
import { SECTION_HOVER } from "../../utils/styles";

interface PreparingRecordCardProps {
  summary: PreparingSummary | null;
  status: ServiceRequestStatus;
  compact?: boolean;
  footer?: ReactNode;
}

/**
 * Shared National ID preparation record displayed while an approved request
 * is in the `PREPARING` stage (removed automatically once `COMPLETED`).
 */
export default function PreparingRecordCard({
  summary,
  status,
  compact = false,
  footer,
}: PreparingRecordCardProps) {
  if (!summary || status === "COMPLETED") {
    return null;
  }

  if (compact) {
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pink-200 bg-pink-50/70 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <IdCard size={16} className="text-[#BE185D]" aria-hidden="true" />
          <span>
            <strong>Name of citizen:</strong> {summary.citizenName}
          </span>
          <span>·</span>
          <span>
            <strong>Service:</strong> {summary.serviceLabel}
          </span>
        </div>
        <span className="rounded-full bg-[#BE185D] px-2.5 py-0.5 text-[11px] font-bold text-white">
          Status: {summary.statusLabel}
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label="ID card preparation record"
      className={`rounded-2xl border border-pink-200 bg-white p-6 shadow-sm ${SECTION_HOVER}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-3">
        <div className="flex items-center gap-2">
          <IdCard size={19} className="text-[#BE185D]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#111827]">
            National ID Preparation Record
          </h2>
        </div>
        <span className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-bold text-[#9D174D]">
          {summary.statusLabel}
        </span>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-[#FAFAFC] p-3.5">
          <dt className="text-xs font-semibold text-gray-500">
            Name of citizen
          </dt>
          <dd className="mt-1 text-sm font-bold text-[#111827]">
            {summary.citizenName}
          </dd>
        </div>
        <div className="rounded-xl border border-gray-200 bg-[#FAFAFC] p-3.5">
          <dt className="text-xs font-semibold text-gray-500">Service</dt>
          <dd className="mt-1 text-sm font-bold text-[#111827]">
            {summary.serviceLabel}
          </dd>
        </div>
        <div className="rounded-xl border border-gray-200 bg-[#FAFAFC] p-3.5">
          <dt className="text-xs font-semibold text-gray-500">Status</dt>
          <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#BE185D]">
            <CheckCircle2 size={15} aria-hidden="true" />
            {summary.statusLabel}
          </dd>
        </div>
      </dl>

      {footer}
    </section>
  );
}
