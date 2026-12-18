import { useMemo, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  IdCard,
  Megaphone,
  PackageCheck,
  Search,
  Ticket,
  XCircle,
} from "lucide-react";
import type {
  CitizenNotificationStage,
  ServiceRequest,
  ServiceRequestProgressAction,
  ServiceRequestStatus,
} from "@shared/types";
import Button from "@shared/components/common/Button";
import Card from "@shared/components/common/Card";
import PreparingRecordCard from "@shared/components/common/PreparingRecordCard";
import TextInput from "@shared/components/common/TextInput";
import { REQUEST_STATUS_META, SECTION_HOVER } from "@shared/utils/styles";

interface RequestsReviewCardProps {
  requests: ServiceRequest[];
  pendingKey: string | null;
  formatTime: (value: string) => string;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string, reason: string) => void;
  onAdvance: (requestId: string, action: ServiceRequestProgressAction) => void;
  onNotify: (requestId: string, stage: CitizenNotificationStage) => void;
}

type RequestFilter = "ALL" | ServiceRequestStatus;

const FILTER_OPTIONS: ReadonlyArray<{ id: RequestFilter; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "PENDING", label: "Pending" },
  { id: "APPROVED", label: "Approved" },
  { id: "PREPARING", label: "Preparing" },
  { id: "READY_FOR_PICKUP", label: "Pickup Ready" },
  { id: "REJECTED", label: "Rejected" },
  { id: "COMPLETED", label: "Completed" },
];

export default function RequestsReviewCard({
  requests,
  pendingKey,
  formatTime,
  onApprove,
  onReject,
  onAdvance,
  onNotify,
}: RequestsReviewCardProps) {
  const [filter, setFilter] = useState<RequestFilter>("ALL");
  const [query, setQuery] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const counts = useMemo(() => {
    const map: Record<ServiceRequestStatus, number> = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      PREPARING: 0,
      READY_FOR_PICKUP: 0,
      COMPLETED: 0,
    };
    for (const item of requests) {
      map[item.status] += 1;
    }
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const term = query.trim().toLowerCase();
    return requests.filter((item) => {
      if (filter !== "ALL" && item.status !== filter) return false;
      if (!term) return true;
      return (
        item.requestCode.toLowerCase().includes(term) ||
        item.applicantName.toLowerCase().includes(term) ||
        item.serviceName.toLowerCase().includes(term) ||
        item.phone.toLowerCase().includes(term) ||
        (item.biometricTokenCode?.toLowerCase().includes(term) ?? false) ||
        (item.pickupTokenCode?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [filter, query, requests]);

  return (
    <div className="space-y-5">
      {/* Header & Summary Counts */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
            Dual-Visit Service Lifecycle
          </p>
          <h1 className="type-page-title mt-1 text-[#111827]">
            Service Requests &amp; ID Preparation
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Review citizen requests, issue Biometric Ticket 1 on approval, track
            National ID preparation, and issue Pickup Ticket 2 when ready.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900">
            Pending: {counts.PENDING}
          </span>
          <span className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-[#9D174D]">
            Preparing: {counts.PREPARING}
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-900">
            Pickup Ready: {counts.READY_FOR_PICKUP}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <label htmlFor="request-search" className="sr-only">
            Search service requests
          </label>
          <TextInput
            id="request-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by citizen name, REQ code, ticket code, or phone..."
            className="pl-10"
          />
        </div>

        <div
          role="group"
          aria-label="Filter service requests by status"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-gray-200 bg-white p-1"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#BE185D] text-white"
                    : "text-gray-600 hover:text-[#111827]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <Card className="p-8 text-center">
          <ClipboardCheck
            size={30}
            className="mx-auto text-gray-400"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-bold text-[#111827]">
            {requests.length === 0
              ? "No service requests submitted yet"
              : "No service requests match this filter"}
          </p>
          <p className="mt-1 text-xs text-gray-600">
            Submitted citizen requests will appear here for review and dual-visit
            ticket issuance.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((request) => {
            const badge = REQUEST_STATUS_META[request.status];
            const isRejectOpen = rejectingId === request.id;

            return (
              <Card key={request.id} className={`p-5 ${SECTION_HOVER}`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#111827] px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {request.requestCode}
                      </span>
                      <h2 className="text-base font-bold text-[#111827]">
                        {request.applicantName}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.tone}`}
                      >
                        {badge.shortLabel}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600">
                      <strong className="font-semibold text-[#111827]">
                        {request.serviceName}
                      </strong>{" "}
                      · Phone:{" "}
                      <span className="font-mono">{request.phone}</span> ·
                      Submitted {formatTime(request.createdAt)}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                        <FileCheck2 size={12} aria-hidden="true" />
                        Docs:
                      </span>
                      {request.confirmedDocs.map((doc) => (
                        <span
                          key={doc}
                          className="rounded-md border border-gray-200 bg-[#FAFAFC] px-2 py-0.5 text-[11px] font-medium text-gray-700"
                        >
                          {doc}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Ticket Ledger Badges */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {request.biometricTokenCode && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-[#FAFAFC] px-2.5 py-1 font-mono font-semibold text-[#111827]">
                        <Ticket
                          size={13}
                          className="text-[#BE185D]"
                          aria-hidden="true"
                        />
                        Visit 1: {request.biometricTokenCode}
                      </span>
                    )}
                    {request.pickupTokenCode && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono font-semibold text-emerald-900">
                        <Ticket size={13} aria-hidden="true" />
                        Visit 2: {request.pickupTokenCode}
                      </span>
                    )}
                  </div>
                </div>

                {/* Preparing Card Summary */}
                <PreparingRecordCard
                  summary={request.preparingSummary}
                  status={request.status}
                  compact
                />

                {/* Rejection Reason */}
                {request.status === "REJECTED" && request.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800">
                    <strong>Rejection reason:</strong> {request.rejectionReason}
                  </p>
                )}

                {/* Action Bar by Lifecycle Stage */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
                  <p className="text-[11px] text-gray-500">
                    {request.notifications.length > 0
                      ? `Latest alert: ${request.notifications[0].stage} (${formatTime(request.notifications[0].createdAt)})`
                      : request.auditHistory.length > 0
                        ? `Updated ${formatTime(request.updatedAt)} · ${request.auditHistory[request.auditHistory.length - 1].note ?? ""}`
                        : `Updated ${formatTime(request.updatedAt)}`}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    {request.status === "PENDING" && (
                      <>
                        <Button
                          disabled={pendingKey === `req-approve-${request.id}`}
                          onClick={() => onApprove(request.id)}
                          className="min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          {pendingKey === `req-approve-${request.id}`
                            ? "Approving..."
                            : "Approve & Issue Ticket 1"}
                        </Button>
                        <Button
                          variant="danger"
                          disabled={pendingKey === `req-reject-${request.id}`}
                          onClick={() => {
                            setRejectingId(isRejectOpen ? null : request.id);
                            setRejectionReason("");
                          }}
                          className="min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          <XCircle size={14} aria-hidden="true" />
                          Reject
                        </Button>
                      </>
                    )}

                    {request.status === "APPROVED" && (
                      <>
                        <Button
                          variant="secondary"
                          disabled={
                            pendingKey === `req-notify-${request.id}-READY`
                          }
                          onClick={() => onNotify(request.id, "READY")}
                          className="min-h-9 px-3 py-1.5 text-xs"
                        >
                          <BellRing size={14} aria-hidden="true" />
                          Send Ready Alert
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={
                            pendingKey === `req-notify-${request.id}-COME_ON`
                          }
                          onClick={() => onNotify(request.id, "COME_ON")}
                          className="min-h-9 px-3 py-1.5 text-xs"
                        >
                          <Megaphone size={14} aria-hidden="true" />
                          Send Come On Alert
                        </Button>
                        <Button
                          disabled={
                            pendingKey ===
                            `req-advance-${request.id}-MARK_PREPARING`
                          }
                          onClick={() =>
                            onAdvance(request.id, "MARK_PREPARING")
                          }
                          className="min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          <IdCard size={14} aria-hidden="true" />
                          Biometric Done → Preparing
                        </Button>
                      </>
                    )}

                    {request.status === "PREPARING" && (
                      <Button
                        disabled={
                          pendingKey ===
                          `req-advance-${request.id}-MARK_READY_FOR_PICKUP`
                        }
                        onClick={() =>
                          onAdvance(request.id, "MARK_READY_FOR_PICKUP")
                        }
                        className="min-h-9 px-3.5 py-1.5 text-xs"
                      >
                        <Ticket size={14} aria-hidden="true" />
                        ID Ready → Issue Pickup Ticket 2
                      </Button>
                    )}

                    {request.status === "READY_FOR_PICKUP" && (
                      <>
                        <Button
                          variant="secondary"
                          disabled={
                            pendingKey === `req-notify-${request.id}-READY`
                          }
                          onClick={() => onNotify(request.id, "READY")}
                          className="min-h-9 px-3 py-1.5 text-xs"
                        >
                          <BellRing size={14} aria-hidden="true" />
                          Send Ready Alert
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={
                            pendingKey === `req-notify-${request.id}-COME_ON`
                          }
                          onClick={() => onNotify(request.id, "COME_ON")}
                          className="min-h-9 px-3 py-1.5 text-xs"
                        >
                          <Megaphone size={14} aria-hidden="true" />
                          Send Come On Alert
                        </Button>
                        <Button
                          disabled={
                            pendingKey ===
                            `req-advance-${request.id}-MARK_COMPLETED`
                          }
                          onClick={() =>
                            onAdvance(request.id, "MARK_COMPLETED")
                          }
                          className="min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          <PackageCheck size={14} aria-hidden="true" />
                          Mark Delivered (Complete)
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Rejection Reason Input */}
                {isRejectOpen && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3">
                    <div className="min-w-56 flex-1">
                      <label
                        htmlFor={`reject-reason-${request.id}`}
                        className="sr-only"
                      >
                        Rejection reason for {request.applicantName}
                      </label>
                      <TextInput
                        id={`reject-reason-${request.id}`}
                        value={rejectionReason}
                        onChange={(event) =>
                          setRejectionReason(event.target.value)
                        }
                        placeholder="Enter rejection reason (e.g. Expired Kebele ID or mismatched birth record)"
                        className="min-h-9 text-sm"
                      />
                    </div>
                    <Button
                      variant="danger"
                      disabled={
                        pendingKey === `req-reject-${request.id}` ||
                        rejectionReason.trim().length < 3
                      }
                      onClick={() => {
                        onReject(request.id, rejectionReason.trim());
                        setRejectingId(null);
                        setRejectionReason("");
                      }}
                      className="min-h-9 px-3.5 py-1.5 text-xs"
                    >
                      Confirm Reject
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
