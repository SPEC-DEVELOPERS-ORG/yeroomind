import {
  BellRing,
  CheckCircle2,
  FileWarning,
  Megaphone,
  Play,
  RotateCcw,
  Ticket,
  UserRoundCheck,
  UserX,
} from "lucide-react";
import type {
  Booth,
  CitizenNotificationStage,
  Service,
  SupervisorTokenAction,
  Token,
} from "../../types";
import { statusTone } from "../../utils/styles";
import Button from "../common/Button";
import Card from "../common/Card";
import GraceCountdown from "./GraceCountdown";

interface ActiveTicketCardProps {
  booth: Booth;
  service: Service | null;
  activeToken: Token | null;
  waitingCount: number;
  recallLimit: number;
  requestCode?: string | null;
  pendingKey: string | null;
  onCallNext: () => void;
  onTokenAction: (token: Token, action: SupervisorTokenAction) => void;
  onNotifyRequest: (requestId: string, stage: CitizenNotificationStage) => void;
}

export default function ActiveTicketCard({
  booth,
  service,
  activeToken,
  waitingCount,
  recallLimit,
  requestCode,
  pendingKey,
  onCallNext,
  onTokenAction,
  onNotifyRequest,
}: ActiveTicketCardProps) {
  const boothName =
    booth.label?.trim() || `Booth ${String(booth.boothNumber).padStart(2, "0")}`;

  if (!activeToken) {
    const canCallNext =
      booth.status === "ACTIVE" &&
      service !== null &&
      service.status === "OPEN" &&
      waitingCount > 0 &&
      pendingKey === null;

    return (
      <Card className="p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-pink-50 text-[#BE185D]">
          <Ticket size={28} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-bold text-[#111827]">
          No citizen currently at {boothName}
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-gray-600">
          {waitingCount > 0
            ? `${waitingCount} citizen${waitingCount === 1 ? " is" : "s are"} waiting for ${service?.name ?? "this service"}.`
            : "The queue is clear for this station right now."}
        </p>
        <div className="mt-6 flex justify-center">
          <Button
            disabled={!canCallNext}
            onClick={onCallNext}
            className="min-h-12 px-6 text-sm"
          >
            <UserRoundCheck size={17} aria-hidden="true" />
            {pendingKey === `call-next-${booth.serviceId}`
              ? "Calling Next..."
              : "Call Next Citizen"}
          </Button>
        </div>
      </Card>
    );
  }

  const isCalled =
    activeToken.status === "CALLED" || activeToken.status === "RECALLED";
  const isInService = activeToken.status === "IN_SERVICE";
  const recallDisabled =
    pendingKey !== null || activeToken.recallCount >= recallLimit;
  const linkedRequestId = activeToken.requestId ?? null;

  return (
    <Card className="overflow-hidden border-pink-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-[#FAFAFC] px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-2xl font-black tabular-nums text-[#111827] sm:text-3xl">
            {activeToken.tokenCode}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${statusTone(activeToken.status)}`}
          >
            {activeToken.status.replace(/_/g, " ")}
          </span>
          {requestCode && (
            <span className="rounded-md bg-[#111827] px-2 py-0.5 font-mono text-xs font-bold text-white">
              {requestCode}
            </span>
          )}
          {activeToken.visitPhase && (
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                activeToken.visitPhase === "PICKUP"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-pink-200 bg-pink-50 text-[#9D174D]"
              }`}
            >
              {activeToken.visitPhase === "PICKUP"
                ? "Visit 2 · Pickup"
                : "Visit 1 · Biometric"}
            </span>
          )}
        </div>

        {isCalled && <GraceCountdown calledAt={activeToken.calledAt} />}
      </div>

      <div className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Applicant
            </p>
            <p className="mt-1 text-lg font-bold text-[#111827]">
              {activeToken.applicantName || "Citizen"}
            </p>
            <p className="text-xs text-gray-600">
              {activeToken.phoneLast4
                ? `Phone ending •••• ${activeToken.phoneLast4}`
                : "No phone suffix on record"}{" "}
              · Recall {activeToken.recallCount} / {recallLimit}
            </p>
          </div>

          <div className="text-right text-xs text-gray-600">
            <p className="font-semibold text-[#111827]">{boothName}</p>
            <p>{service?.name ?? "Service"}</p>
          </div>
        </div>

        {/* Primary Frontline Actions */}
        <div className="flex flex-wrap gap-2.5 border-t border-gray-200 pt-4">
          {isCalled && (
            <>
              <Button
                disabled={pendingKey !== null}
                onClick={() => onTokenAction(activeToken, "START_SERVICE")}
              >
                <Play size={16} aria-hidden="true" />
                {pendingKey === `token-${activeToken.id}-START_SERVICE`
                  ? "Starting..."
                  : "Start Service"}
              </Button>
              <Button
                variant="secondary"
                disabled={recallDisabled}
                onClick={() => onTokenAction(activeToken, "RECALL")}
              >
                <RotateCcw size={16} aria-hidden="true" />
                {pendingKey === `token-${activeToken.id}-RECALL`
                  ? "Recalling..."
                  : "Recall"}
              </Button>
              <Button
                variant="danger"
                disabled={pendingKey !== null}
                onClick={() => onTokenAction(activeToken, "NO_SHOW")}
              >
                <UserX size={16} aria-hidden="true" />
                No-Show
              </Button>
            </>
          )}

          {isInService && (
            <Button
              disabled={pendingKey !== null}
              onClick={() => onTokenAction(activeToken, "COMPLETE")}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              {pendingKey === `token-${activeToken.id}-COMPLETE`
                ? "Completing..."
                : activeToken.visitPhase === "PICKUP"
                  ? "Complete ID Delivery"
                  : "Complete Service"}
            </Button>
          )}

          {(isCalled || isInService) && (
            <Button
              variant="secondary"
              disabled={pendingKey !== null}
              onClick={() => onTokenAction(activeToken, "DEFER_DOCS")}
            >
              <FileWarning size={16} aria-hidden="true" />
              Missing Docs
            </Button>
          )}
        </div>

        {/* Optional Two-Stage Alerts for ServiceRequest-linked Tickets */}
        {linkedRequestId && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-3">
            <p className="text-xs font-semibold text-gray-700">
              Send turn notification to citizen ({requestCode ?? linkedRequestId})
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={pendingKey !== null}
                onClick={() => onNotifyRequest(linkedRequestId, "READY")}
                className="min-h-9 px-3 py-1.5 text-xs"
              >
                <BellRing size={14} aria-hidden="true" />
                Send Ready Alert
              </Button>
              <Button
                variant="secondary"
                disabled={pendingKey !== null}
                onClick={() => onNotifyRequest(linkedRequestId, "COME_ON")}
                className="min-h-9 px-3 py-1.5 text-xs"
              >
                <Megaphone size={14} aria-hidden="true" />
                Send Come On Alert
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
