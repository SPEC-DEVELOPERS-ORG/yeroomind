import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Ticket } from "lucide-react";
import {
  cancelToken,
  getToken,
  rescheduleToken,
} from "../api/citizenApi";
import { useTicketRealtime } from "../hooks/useTicketRealtime";
import type { Token } from "@shared/types";
import CitizenLayout from "../layouts/CitizenLayout";
import QueueAlertBanner from "../components/citizen/QueueAlertBanner";
import QueueTokenCard from "../components/citizen/QueueTokenCard";
import DocumentChecklist from "../components/citizen/DocumentChecklist";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";
import {
  readStoredChecklist,
  readStoredTicketAccess,
  saveStoredChecklist,
} from "../utils/ticketStorage";

const DEFAULT_TRACKER_DOCS = [
  "Existing ID",
  "Birth certificate",
  "Residency proof",
];

export default function TrackerPage() {
  const { tokenId = "" } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [stored] = useState(readStoredTicketAccess);
  const [ticket, setTicket] = useState<Token | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"cancel" | "reschedule" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [checklistState, setChecklistState] = useState<{
    tokenId: string;
    items: Record<string, boolean>;
  }>(() => ({
    tokenId,
    items: readStoredChecklist(tokenId),
  }));

  const checklist =
    checklistState.tokenId === tokenId
      ? checklistState.items
      : readStoredChecklist(tokenId);

  const realtime = useTicketRealtime(
    tokenId,
    stored?.accessSecret || "",
    setTicket,
  );

  useEffect(() => {
    let active = true;

    async function loadTicket() {
      if (!stored || stored.tokenId !== tokenId) {
        if (active) setError(t("tracker.ticketNotFound"));
        if (active) setLoading(false);
        return;
      }

      try {
        const result = await getToken(tokenId, stored.accessSecret);
        if (active) setTicket(result);
      } catch (loadError) {
        if (active) {
          setError(extractErrorMessage(loadError, t("tracker.loadError")));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadTicket();
    return () => {
      active = false;
    };
  }, [stored, tokenId, t]);

  const activeCenterCode =
    ticket?.centerCode || stored?.centerCode || "JM-NID-01";
  const backToCenterPath = `/c/${encodeURIComponent(activeCenterCode)}`;

  async function handleLeaveLine() {
    if (!stored || busyAction) return;
    setBusyAction("cancel");
    setError(null);
    try {
      const result = await cancelToken(stored.tokenId, stored.accessSecret);
      setTicket(result);
    } catch (cancelError) {
      setError(extractErrorMessage(cancelError, t("tracker.cancelError")));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReschedule() {
    if (!stored || busyAction) return;
    setBusyAction("reschedule");
    setError(null);
    try {
      const result = await rescheduleToken(stored.tokenId, stored.accessSecret);
      setTicket(result);
    } catch (rescheduleError) {
      setError(
        extractErrorMessage(rescheduleError, t("tracker.rescheduleError")),
      );
    } finally {
      setBusyAction(null);
    }
  }

  function handleChecklistToggle(documentName: string, nextChecked: boolean) {
    const base =
      checklistState.tokenId === tokenId
        ? checklistState.items
        : readStoredChecklist(tokenId);
    const updated = { ...base, [documentName]: nextChecked };
    saveStoredChecklist(tokenId, updated);
    setChecklistState({ tokenId, items: updated });
  }

  if (loading) {
    return (
      <CitizenLayout
        centerCode={activeCenterCode}
        mainClassName="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="h-24 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <QueueTokenCard ticket={null} loading />
          <div className="h-72 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        </div>
      </CitizenLayout>
    );
  }

  if (!ticket) {
    return (
      <CitizenLayout
        centerCode={activeCenterCode}
        activeToken={null}
        mainClassName="mx-auto grid w-full max-w-5xl flex-1 place-items-center px-4 py-16 sm:px-6"
      >
        <section
          className={`w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm ${SECTION_HOVER}`}
        >
          <Ticket className="mx-auto text-[#BE185D]" size={40} aria-hidden="true" />
          <h1 className="mt-4 text-xl font-bold text-[#111827]">
            {t("tracker.ticketUnavailable")}
          </h1>
          <p className="mt-2 text-sm text-gray-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate(backToCenterPath)}
            className="mt-6 min-h-11 w-full rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D]"
          >
            {t("tracker.backToCenter")}
          </button>
        </section>
      </CitizenLayout>
    );
  }

  return (
    <CitizenLayout
      centerCode={activeCenterCode}
      activeToken={ticket}
      mainClassName="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate(backToCenterPath)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]"
        >
          <ArrowLeft size={17} className="text-[#BE185D]" aria-hidden="true" />
          {t("tracker.backToCenter")}
        </button>
      </div>

      {ticket.requestId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pink-200 bg-pink-50 px-4 py-3 text-sm text-[#9D174D]">
          <p className="font-semibold">
            This ticket is linked to a Dual-Visit Service Request.
          </p>
          <Link
            to={`/request/${encodeURIComponent(ticket.requestId)}`}
            className="rounded-lg bg-[#BE185D] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#9D174D]"
          >
            View Full Service Request
          </Link>
        </div>
      )}

      {/* Real-Time Notification & Alert Banner */}
      <QueueAlertBanner
        ticket={ticket}
        connection={realtime.connection}
        busyAction={busyAction}
        onReschedule={() => void handleReschedule()}
        onLeaveLine={() => void handleLeaveLine()}
        onUnlockAlerts={() => void realtime.unlockAlerts()}
      />

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr] lg:items-start">
        {/* Digital Queue Token Card */}
        <QueueTokenCard
          ticket={ticket}
          serviceName={ticket.serviceName}
          onJoinQueue={() => navigate(backToCenterPath)}
        />

        {/* Pre-Visit Document Readiness Checklist */}
        <DocumentChecklist
          documents={DEFAULT_TRACKER_DOCS}
          checked={checklist}
          onToggle={handleChecklistToggle}
        />
      </div>
    </CitizenLayout>
  );
}
