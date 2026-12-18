import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import {
  cancelToken,
  getServiceRequest,
  isMockApiEnabled,
  rescheduleToken,
} from "../api/citizenApi";
import { subscribeQueueChanges } from "@shared/api/queueEngine";
import type { ServiceRequestDetail } from "@shared/types";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";
import CitizenLayout from "../layouts/CitizenLayout";
import DocumentChecklist from "../components/citizen/DocumentChecklist";
import QueueAlertBanner from "../components/citizen/QueueAlertBanner";
import QueueTokenCard from "../components/citizen/QueueTokenCard";
import ServiceRequestStatusCard from "../components/citizen/ServiceRequestStatusCard";
import {
  clearStoredRequestAccess,
  readStoredChecklist,
  readStoredRequestAccess,
  saveStoredChecklist,
} from "../utils/ticketStorage";

const PICKUP_DOCS = ["Claim slip", "Kebele ID"];

export default function RequestTrackerPage() {
  const { requestId = "" } = useParams();
  const navigate = useNavigate();
  const stored = readStoredRequestAccess();
  const accessSecret =
    stored && stored.requestId === requestId ? stored.accessSecret : "";

  const [detail, setDetail] = useState<ServiceRequestDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(requestId));
  const [busyAction, setBusyAction] = useState<"cancel" | "reschedule" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(
    requestId ? null : "Service request ID is missing.",
  );
  const lastNotifCountRef = useRef(0);
  const [checklistState, setChecklistState] = useState<{
    requestId: string;
    items: Record<string, boolean>;
  }>(() => ({
    requestId,
    items: readStoredChecklist(`req:${requestId}`),
  }));

  useEffect(() => {
    if (!requestId) return;
    let active = true;

    async function loadDetail(quiet = false) {
      if (!quiet) setError(null);
      try {
        const result = await getServiceRequest(requestId, accessSecret);
        if (!active) return;

        if (
          lastNotifCountRef.current > 0 &&
          result.request.notifications.length > lastNotifCountRef.current
        ) {
          const newest = result.request.notifications[0];
          if (
            newest &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(newest.title, {
              body: newest.message,
              tag: `yeroomind-req-${requestId}`,
            });
          }
        }
        lastNotifCountRef.current = result.request.notifications.length;

        setDetail(result);
        setError(null);
      } catch (loadError) {
        if (!active) return;
        setError(
          extractErrorMessage(
            loadError,
            "Unable to load your service request.",
          ),
        );
      } finally {
        if (active && !quiet) setLoading(false);
      }
    }

    void loadDetail(false);
    const unsubscribe = subscribeQueueChanges(() => void loadDetail(true));
    const timer = window.setInterval(
      () => void loadDetail(true),
      isMockApiEnabled ? 2_500 : 5_000,
    );

    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [accessSecret, requestId]);

  const request = detail?.request ?? null;
  const activeToken = detail?.activeToken ?? null;
  const centerCode =
    request?.centerCode || stored?.centerCode || "JM-NID-01";
  const backToCenterPath = `/c/${encodeURIComponent(centerCode)}`;

  const checklistKey = `req:${requestId}`;
  const checklist =
    checklistState.requestId === requestId
      ? checklistState.items
      : readStoredChecklist(checklistKey);

  function handleChecklistToggle(documentName: string, nextChecked: boolean) {
    const updated = { ...checklist, [documentName]: nextChecked };
    saveStoredChecklist(checklistKey, updated);
    setChecklistState({ requestId, items: updated });
  }

  async function handleUnlockAlerts() {
    if ("Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission();
    }
  }

  async function handleLeaveLine() {
    if (!activeToken || !accessSecret || busyAction) return;
    setBusyAction("cancel");
    setError(null);
    try {
      await cancelToken(activeToken.id, accessSecret);
      const updated = await getServiceRequest(requestId, accessSecret);
      setDetail(updated);
    } catch (cancelError) {
      setError(extractErrorMessage(cancelError, "Unable to leave queue."));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReschedule() {
    if (!activeToken || !accessSecret || busyAction) return;
    setBusyAction("reschedule");
    setError(null);
    try {
      await rescheduleToken(activeToken.id, accessSecret);
      const updated = await getServiceRequest(requestId, accessSecret);
      setDetail(updated);
    } catch (rescheduleError) {
      setError(
        extractErrorMessage(rescheduleError, "Unable to reschedule turn."),
      );
    } finally {
      setBusyAction(null);
    }
  }

  function handleStartNewRequest() {
    clearStoredRequestAccess();
    navigate(backToCenterPath);
  }

  if (loading) {
    return (
      <CitizenLayout
        centerCode={centerCode}
        mainClassName="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="h-32 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        <div className="h-64 animate-pulse rounded-2xl border border-gray-200 bg-white" />
      </CitizenLayout>
    );
  }

  if (!request) {
    return (
      <CitizenLayout
        centerCode={centerCode}
        activeToken={null}
        activeRequest={null}
        mainClassName="mx-auto grid w-full max-w-5xl flex-1 place-items-center px-4 py-16 sm:px-6"
      >
        <section
          className={`w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm ${SECTION_HOVER}`}
        >
          <ShieldAlert
            className="mx-auto text-[#BE185D]"
            size={40}
            aria-hidden="true"
          />
          <h1 className="mt-4 text-xl font-bold text-[#111827]">
            Service Request Unavailable
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {error || "We could not find that service request."}
          </p>
          <button
            type="button"
            onClick={() => navigate(backToCenterPath)}
            className="mt-6 min-h-11 w-full rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D]"
          >
            Back to Center
          </button>
        </section>
      </CitizenLayout>
    );
  }

  const requiredDocsForVisit =
    request.status === "READY_FOR_PICKUP"
      ? PICKUP_DOCS
      : request.confirmedDocs;

  return (
    <CitizenLayout
      centerCode={centerCode}
      activeToken={activeToken}
      activeRequest={request}
      mainClassName="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate(backToCenterPath)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]"
        >
          <ArrowLeft size={17} className="text-[#BE185D]" aria-hidden="true" />
          Back to Center Services
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      {/* Active Visit Ticket Alert & Queue Card when APPROVED (Visit 1) or READY_FOR_PICKUP (Visit 2) */}
      {activeToken && (
        <>
          <QueueAlertBanner
            ticket={activeToken}
            connection={isMockApiEnabled ? "polling" : "connected"}
            busyAction={busyAction}
            onReschedule={
              accessSecret ? () => void handleReschedule() : undefined
            }
            onLeaveLine={accessSecret ? () => void handleLeaveLine() : undefined}
            onUnlockAlerts={() => void handleUnlockAlerts()}
          />

          <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr] lg:items-start">
            <QueueTokenCard
              ticket={activeToken}
              serviceName={
                request.status === "READY_FOR_PICKUP"
                  ? "Visit 2 · Printed ID Card Pickup"
                  : `Visit 1 · ${request.serviceName}`
              }
              onJoinQueue={() => navigate(backToCenterPath)}
            />

            <DocumentChecklist
              documents={requiredDocsForVisit}
              checked={checklist}
              onToggle={handleChecklistToggle}
              title={
                request.status === "READY_FOR_PICKUP"
                  ? "Pickup Visit Checklist"
                  : "Biometric Visit Checklist"
              }
              subtitle={
                request.status === "READY_FOR_PICKUP"
                  ? "Bring these items when called to the pickup counter."
                  : "Confirm these physical documents before entering your booth."
              }
            />
          </div>
        </>
      )}

      <ServiceRequestStatusCard
        request={request}
        onStartNewRequest={handleStartNewRequest}
      />
    </CitizenLayout>
  );
}
