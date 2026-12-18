import { useTranslation } from "react-i18next";
import {
  BadgeCheck,
  BellRing,
  Clock3,
  FileCheck2,
  History,
  PackageCheck,
  XCircle,
} from "lucide-react";
import type { ServiceRequest, ServiceRequestStatus } from "@shared/types";
import PreparingRecordCard from "@shared/components/common/PreparingRecordCard";
import { dateFormatter, timeFormatter } from "@shared/utils/dateTime";
import { REQUEST_STATUS_META, SECTION_HOVER } from "@shared/utils/styles";

interface ServiceRequestStatusCardProps {
  request: ServiceRequest;
  onStartNewRequest?: () => void;
}

const LIFECYCLE_STEPS: Array<{
  status: Exclude<ServiceRequestStatus, "REJECTED">;
  label: string;
}> = [
  { status: "PENDING", label: "Submitted" },
  { status: "APPROVED", label: "Ticket 1 · Biometric" },
  { status: "PREPARING", label: "Preparing ID" },
  { status: "READY_FOR_PICKUP", label: "Ticket 2 · Pickup" },
  { status: "COMPLETED", label: "Delivered" },
];

function stepIndex(status: ServiceRequestStatus): number {
  if (status === "REJECTED") return -1;
  return LIFECYCLE_STEPS.findIndex((step) => step.status === status);
}

export default function ServiceRequestStatusCard({
  request,
  onStartNewRequest,
}: ServiceRequestStatusCardProps) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage || "en";
  const formatDate = (iso: string) => dateFormatter(language).format(new Date(iso));
  const formatTime = (iso: string) => timeFormatter(language).format(new Date(iso));
  const badge = REQUEST_STATUS_META[request.status];
  const currentStep = stepIndex(request.status);

  return (
    <div className="space-y-6">
      {/* Main Request Lifecycle Card */}
      <section
        aria-label="Service request status"
        className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-7 ${SECTION_HOVER}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#111827] px-2.5 py-1 font-mono text-xs font-bold text-white">
                {request.requestCode}
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${badge.tone}`}
              >
                {badge.label}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#111827]">
              {request.serviceName}
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Applicant:{" "}
              <strong className="font-semibold text-[#111827]">
                {request.applicantName}
              </strong>{" "}
              · {request.centerName} ({request.centerCode})
            </p>
          </div>

          <div className="text-right text-xs text-gray-500">
            <p>Submitted</p>
            <p className="mt-0.5 font-mono font-semibold text-gray-700">
              {formatDate(request.createdAt)} · {formatTime(request.createdAt)}
            </p>
          </div>
        </div>

        {/* Step Progress Indicator */}
        {request.status !== "REJECTED" && (
          <ol
            aria-label="Request progress"
            className="mt-5 grid gap-2 sm:grid-cols-5"
          >
            {LIFECYCLE_STEPS.map((step, index) => {
              const reached = index <= currentStep;
              const isCurrent = index === currentStep;
              return (
                <li
                  key={step.status}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    isCurrent
                      ? "border-[#BE185D] bg-pink-50 text-[#9D174D]"
                      : reached
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-gray-200 bg-[#FAFAFC] text-gray-500"
                  }`}
                >
                  <span className="block font-mono text-[10px] opacity-80">
                    Step {index + 1}
                  </span>
                  <span className="mt-0.5 block">{step.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {/* Stage-specific guidance */}
        {request.status === "PENDING" && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
            <Clock3
              size={19}
              className="mt-0.5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-bold">Awaiting Staff Review &amp; Approval</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                Your documents confirmation ({request.confirmedDocs.join(", ")})
                has been submitted. No queue ticket is issued until authorized
                staff approve your request—your Biometric Ticket (Visit 1) will
                appear here automatically upon approval.
              </p>
            </div>
          </div>
        )}

        {request.status === "REJECTED" && (
          <div
            role="alert"
            className="mt-5 space-y-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <div className="flex items-start gap-3">
              <XCircle
                size={20}
                className="mt-0.5 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold">Service Request Rejected</p>
                <p className="mt-1 text-sm font-medium text-red-800">
                  Reason: {request.rejectionReason || "Did not meet service requirements."}
                </p>
                {request.reviewedAt && (
                  <p className="mt-1 text-xs text-red-700">
                    Reviewed by {request.reviewedBy || "Center Staff"} at{" "}
                    {formatTime(request.reviewedAt)}
                  </p>
                )}
              </div>
            </div>
            {onStartNewRequest && (
              <button
                type="button"
                onClick={onStartNewRequest}
                className="inline-flex min-h-10 items-center rounded-lg bg-[#BE185D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#9D174D]"
              >
                Submit a New Service Request
              </button>
            )}
          </div>
        )}

        {request.status === "COMPLETED" && (
          <div className="mt-5 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
            <div className="flex items-start gap-3">
              <PackageCheck
                size={20}
                className="mt-0.5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold">
                  National ID Service Completed &amp; Delivered
                </p>
                <p className="mt-1 text-xs text-emerald-900">
                  Both visits are complete (Biometric Ticket{" "}
                  <span className="font-mono font-semibold">
                    {request.biometricTokenCode ?? "—"}
                  </span>{" "}
                  and Pickup Ticket{" "}
                  <span className="font-mono font-semibold">
                    {request.pickupTokenCode ?? "—"}
                  </span>
                  ). Your Preparing card has been cleared.
                </p>
              </div>
            </div>
            {onStartNewRequest && (
              <button
                type="button"
                onClick={onStartNewRequest}
                className="inline-flex min-h-10 items-center rounded-lg bg-[#BE185D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#9D174D]"
              >
                Back to Center Services
              </button>
            )}
          </div>
        )}
      </section>

      {/* Preparing Form Card: strictly shown while PREPARING / before COMPLETED, removed upon COMPLETED */}
      <PreparingRecordCard
        summary={request.preparingSummary}
        status={request.status}
        footer={
          request.status === "PREPARING" ? (
            <p className="mt-3 text-xs text-gray-600">
              Your biometric capture (Ticket{" "}
              <span className="font-mono font-semibold text-[#111827]">
                {request.biometricTokenCode ?? "—"}
              </span>
              ) is finished. Keep this page or request ID saved—Ticket 2 for
              printed ID pickup will be issued once your card is ready.
            </p>
          ) : undefined
        }
      />

      {/* Two-Stage Notifications (Ready & Come On) */}
      <section
        aria-label="Citizen turn notifications"
        className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm ${SECTION_HOVER}`}
      >
        <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
          <BellRing size={18} className="text-[#BE185D]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#111827]">
            Turn Notifications (Ready &amp; Come On)
          </h2>
        </div>

        {request.notifications.length === 0 ? (
          <p className="mt-4 text-xs text-gray-600">
            No queue alerts yet. You will receive a <strong>Ready</strong> alert
            when your turn approaches, followed by a <strong>Come On</strong>{" "}
            alert when called to a booth.
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {request.notifications.map((notif) => (
              <li
                key={notif.id}
                className={`rounded-xl border p-3.5 ${
                  notif.stage === "COME_ON"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                    : "border-amber-200 bg-amber-50 text-amber-950"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        notif.stage === "COME_ON"
                          ? "bg-emerald-700 text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      {notif.stage === "COME_ON"
                        ? "Stage 2 · Come On"
                        : "Stage 1 · Ready"}
                    </span>
                    <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-gray-800">
                      {notif.visitPhase === "PICKUP" ? "Visit 2 · Pickup" : "Visit 1 · Biometric"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] opacity-80">
                    {formatTime(notif.createdAt)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-bold">{notif.title}</p>
                <p className="mt-0.5 text-xs">{notif.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Dual-Visit Ticket Summary + Audit History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Issued queue tickets"
          className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm ${SECTION_HOVER}`}
        >
          <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
            <FileCheck2
              size={18}
              className="text-[#BE185D]"
              aria-hidden="true"
            />
            <h2 className="text-base font-bold text-[#111827]">
              Two-Visit Ticket Ledger
            </h2>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-3">
              <div>
                <dt className="text-xs font-semibold text-gray-500">
                  Visit 1 · Biometric Enrollment Ticket
                </dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#111827]">
                  {request.biometricTokenCode ?? "Pending approval"}
                </dd>
              </div>
              {request.biometricTokenCode && (
                <BadgeCheck
                  size={18}
                  className="text-emerald-600"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-3">
              <div>
                <dt className="text-xs font-semibold text-gray-500">
                  Visit 2 · Prepared ID Pickup Ticket
                </dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#111827]">
                  {request.pickupTokenCode ?? "Issued when ID is ready"}
                </dd>
              </div>
              {request.pickupTokenCode && (
                <BadgeCheck
                  size={18}
                  className="text-emerald-600"
                  aria-hidden="true"
                />
              )}
            </div>
          </dl>
        </section>

        <section
          aria-label="Status audit history"
          className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm ${SECTION_HOVER}`}
        >
          <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
            <History size={18} className="text-[#BE185D]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#111827]">
              Status Audit History
            </h2>
          </div>

          <ol className="mt-4 space-y-3">
            {request.auditHistory.map((entry) => (
              <li
                key={entry.id}
                className="rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#111827]">
                    {entry.toStatus.replace(/_/g, " ")}
                  </span>
                  <span className="font-mono text-gray-500">
                    {formatTime(entry.at)}
                  </span>
                </div>
                {entry.note && (
                  <p className="mt-1 text-gray-700">{entry.note}</p>
                )}
                <p className="mt-1 text-[11px] text-gray-500">
                  By {entry.actorName} ({entry.actorRole})
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
