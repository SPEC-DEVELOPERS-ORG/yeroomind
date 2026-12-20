import { Ticket, UserRoundCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  Service,
  ServiceQueueSummary,
  SupervisorTokenAction,
  Token,
} from "../../types";
import { SECTION_HOVER, statusTone } from "../../utils/styles";
import Card from "../common/Card";

export interface QueueControlCardProps {
  queue: ServiceQueueSummary;
  service?: Service;
  tokensByCode: Map<string, Token>;
  requestCodesById?: Map<string, string>;
  pending: string | null;
  onCallNext: (serviceId: string) => void;
  onTokenAction: (token: Token, action: SupervisorTokenAction) => void;
}

export default function QueueControlCard({
  queue,
  service,
  tokensByCode,
  requestCodesById,
  pending,
  onCallNext,
  onTokenAction,
}: QueueControlCardProps) {
  const { t } = useTranslation();
  const serviceName = service?.name ?? queue.serviceId;
  const nextTokens = queue.nextWaiting
    .map((code) => tokensByCode.get(code))
    .filter((token): token is Token => Boolean(token));
  const freeBooths = Math.max(0, queue.activeBooths - queue.current.length);
  const canCallNext = queue.waitingCount > 0 && freeBooths > 0;

  function renderActionButton(
    label: string,
    token: Token,
    action: SupervisorTokenAction,
    tone: "primary" | "neutral" | "danger" = "neutral",
  ) {
    const busy = pending === `token-${token.id}-${action}`;
    const classes =
      tone === "primary"
        ? "bg-[#BE185D] text-white hover:bg-[#9D174D]"
        : tone === "danger"
          ? "border border-red-200 bg-white text-red-700 hover:bg-red-50"
          : "border border-gray-200 bg-white text-[#111827] hover:border-pink-300 hover:bg-gray-50";
    return (
      <button
        key={action}
        type="button"
        disabled={pending !== null}
        onClick={() => onTokenAction(token, action)}
        className={`min-h-9 rounded-lg px-2.5 py-1 text-xs font-bold transition-all duration-200 ease-out disabled:opacity-50 ${classes}`}
      >
        {busy ? t("common.loading") : label}
      </button>
    );
  }

  function renderRequestBadges(token: Token) {
    if (!token.requestId && !token.visitPhase) return null;
    const requestCode = token.requestId
      ? (requestCodesById?.get(token.requestId) ??
        token.requestId.toUpperCase())
      : null;
    const visitLabel =
      token.visitPhase === "PICKUP"
        ? "Visit 2 · Pickup"
        : token.visitPhase === "BIOMETRIC"
          ? "Visit 1 · Biometric"
          : null;

    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {requestCode && (
          <span className="rounded-md bg-[#111827] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
            {requestCode}
          </span>
        )}
        {visitLabel && (
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
              token.visitPhase === "PICKUP"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-pink-200 bg-pink-50 text-[#9D174D]"
            }`}
          >
            {visitLabel}
          </span>
        )}
      </span>
    );
  }

  function renderTokenActions(token: Token) {
    const canRespond =
      token.status === "CALLED" || token.status === "RECALLED";
    const inService = token.status === "IN_SERVICE";
    return (
      <div className="mt-3 flex flex-wrap gap-1.5">
        {canRespond &&
          renderActionButton(t("supervisor.actions.recall"), token, "RECALL")}
        {canRespond &&
          renderActionButton(
            t("supervisor.actions.start"),
            token,
            "START_SERVICE",
            "primary",
          )}
        {inService &&
          renderActionButton(
            t("supervisor.actions.complete"),
            token,
            "COMPLETE",
            "primary",
          )}
        {canRespond &&
          renderActionButton(t("supervisor.actions.noShow"), token, "NO_SHOW")}
        {(canRespond || inService) &&
          renderActionButton(t("supervisor.actions.defer"), token, "DEFER_DOCS")}
        {(canRespond || inService) &&
          renderActionButton(
            t("supervisor.actions.cancel"),
            token,
            "CANCEL",
            "danger",
          )}
      </div>
    );
  }

  return (
    <Card className={`p-5 sm:p-6 ${SECTION_HOVER}`} id={queue.serviceId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-pink-200 bg-pink-50 px-2 py-1 text-xs font-black text-[#9D174D]">
              {service?.prefix ?? "—"}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-black uppercase tracking-wide ${statusTone(queue.status)}`}
            >
              {t(`supervisor.status.${queue.status.toLowerCase()}`)}
            </span>
          </div>
          <h2 className="type-card-title mt-2 text-[#111827]">{serviceName}</h2>
        </div>
        <button
          type="button"
          disabled={pending !== null || !canCallNext}
          onClick={() => onCallNext(queue.serviceId)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#BE185D] px-3.5 text-sm font-bold text-white transition-all duration-200 ease-out hover:bg-[#9D174D] disabled:opacity-40"
        >
          <UserRoundCheck size={16} aria-hidden="true" />
          {t("supervisor.callNext")}
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          [t("supervisor.waiting"), queue.waitingCount],
          [t("supervisor.called"), queue.calledCount],
          [t("supervisor.inService"), queue.inServiceCount],
          [
            t("supervisor.estimatedWait"),
            queue.ewtMinutes === "unavailable"
              ? "—"
              : t("display.minutes", { count: queue.ewtMinutes }),
          ],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-xl border border-gray-200 bg-[#FAFAFC] px-3 py-2"
          >
            <dt className="text-[0.6875rem] font-bold uppercase tracking-wide text-gray-600">
              {label}
            </dt>
            <dd className="mt-0.5 text-lg font-black tabular-nums text-[#111827]">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section className="mt-5">
        <h3 className="text-sm font-black uppercase tracking-wide text-gray-600">
          {t("supervisor.currentCalls")}
        </h3>
        {queue.current.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600">
            {t("supervisor.noActiveCalls")}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {queue.current.map((call) => {
              const token = tokensByCode.get(call.tokenCode);
              return (
                <li
                  key={`${call.tokenCode}-${call.boothNumber ?? "none"}`}
                  data-token={call.tokenCode}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xl font-black tabular-nums text-[#111827]">
                        {call.tokenCode}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[0.6875rem] font-black uppercase tracking-wide ${statusTone(call.status)}`}
                      >
                        {call.status === "IN_SERVICE"
                          ? t("supervisor.inService")
                          : t("supervisor.called")}
                      </span>
                      {token && renderRequestBadges(token)}
                    </div>
                    <span className="flex items-center gap-1.5 text-sm font-bold text-gray-600">
                      <Ticket size={15} className="text-[#BE185D]" aria-hidden="true" />
                      {t("supervisor.booth")} {call.boothNumber ?? "—"}
                    </span>
                  </div>
                  {token && (
                    <>
                      <p className="mt-1 text-sm text-gray-600">
                        {token.applicantName ?? "—"}
                        {token.phoneLast4
                          ? ` · •••• ${token.phoneLast4}`
                          : ""}
                      </p>
                      {renderTokenActions(token)}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-5">
        <h3 className="text-sm font-black uppercase tracking-wide text-gray-600">
          {t("supervisor.nextUp")}
        </h3>
        {nextTokens.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600">
            {t("supervisor.noWaiting")}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {nextTokens.map((token, index) => (
              <li
                key={token.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-[#FAFAFC] px-3 py-2"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-white text-xs font-black text-gray-700">
                    {index + 1}
                  </span>
                  <span className="text-base font-black tabular-nums text-[#111827]">
                    {token.tokenCode}
                  </span>
                  {renderRequestBadges(token)}
                  <span className="truncate text-sm text-gray-600">
                    {token.applicantName ?? ""}
                  </span>
                </span>
                <div className="flex gap-1.5">
                  {canCallNext &&
                    renderActionButton(
                      t("supervisor.actions.call"),
                      token,
                      "CALL_TOKEN",
                      "primary",
                    )}
                  {renderActionButton(
                    t("supervisor.actions.defer"),
                    token,
                    "DEFER_DOCS",
                  )}
                  {renderActionButton(
                    t("supervisor.actions.cancel"),
                    token,
                    "CANCEL",
                    "danger",
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
