import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  CircleSlash,
  Clock3,
  Layers,
  LogOut,
  MonitorCheck,
  PauseCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { logoutStaff } from "../api/authApi";
import {
  applySupervisorTokenAction,
  callNextForService,
  getSupervisorData,
  isMockApiEnabled,
  sendRequestNotification,
} from "../api/supervisorApi";
import ActiveTicketCard from "../components/officer/ActiveTicketCard";
import { useQueueSync } from "../hooks/useQueueSync";
import type {
  Booth,
  CitizenNotificationStage,
  Service,
  SupervisorData,
  SupervisorTokenAction,
  Token,
} from "../types";
import { getStaffSession } from "../utils/authStore";
import { extractErrorMessage } from "../utils/errorMessage";
import { SECTION_HOVER, statusTone } from "../utils/styles";
import yeroomindLogo from "../assets/images/yeroomind-y-logo.png";
import Card from "../components/common/Card";
import ThemeSwitcher from "../components/common/ThemeSwitcher";

function displayBoothName(booth: Booth): string {
  return (
    booth.label?.trim() || `Booth ${String(booth.boothNumber).padStart(2, "0")}`
  );
}

export default function OfficerConsolePage() {
  const navigate = useNavigate();
  const session = getStaffSession();
  const officeId = session?.officeId?.trim() || "";
  const officerId = session?.userId ?? null;

  const [data, setData] = useState<SupervisorData | null>(null);
  const [selectedBoothId, setSelectedBoothId] = useState<string>("");
  const [loading, setLoading] = useState(Boolean(officeId));
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    officeId
      ? null
      : "No office is assigned to this Booth Officer account. Contact your Office Manager.",
  );

  const loadData = useCallback(
    async (quiet = false) => {
      if (!officeId) return;
      try {
        const result = await getSupervisorData(officeId);
        setData(result);
        setError(null);
      } catch (loadError) {
        if (!quiet) {
          setError(
            extractErrorMessage(
              loadError,
              "Unable to load booth station details.",
            ),
          );
        }
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [officeId],
  );

  useEffect(() => {
    if (!officeId) return;
    let cancelled = false;

    async function fetchInitial() {
      try {
        const result = await getSupervisorData(officeId);
        if (cancelled) return;
        setData(result);
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          extractErrorMessage(
            loadError,
            "Unable to load booth station details.",
          ),
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  useQueueSync(
    (initial) => {
      if (!initial && officeId) {
        void loadData(true);
      }
    },
    5_000,
    data?.center.code,
    isMockApiEnabled,
  );

  const booths = useMemo(() => data?.booths ?? [], [data]);
  const servicesById = useMemo(() => {
    const map = new Map<string, Service>();
    for (const service of data?.services ?? []) {
      map.set(service.id, service);
    }
    return map;
  }, [data]);

  const assignedBooth = useMemo(
    () =>
      officerId
        ? booths.find((booth) => booth.assignedOfficerId === officerId) ?? null
        : null,
    [booths, officerId],
  );

  const activeBooth = useMemo(() => {
    if (selectedBoothId) {
      const picked = booths.find((booth) => booth.id === selectedBoothId);
      if (picked) return picked;
    }
    return assignedBooth ?? booths[0] ?? null;
  }, [assignedBooth, booths, selectedBoothId]);

  const linkedService = activeBooth
    ? servicesById.get(activeBooth.serviceId) ?? null
    : null;

  const queueSummary = useMemo(
    () =>
      activeBooth && data
        ? data.queues.find((q) => q.serviceId === activeBooth.serviceId) ?? null
        : null,
    [activeBooth, data],
  );

  const requestCodesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const req of data?.requests ?? []) {
      map.set(req.id, req.requestCode);
    }
    return map;
  }, [data]);

  const activeToken = useMemo(() => {
    if (!activeBooth || !data) return null;
    return (
      data.tokens.find(
        (token) =>
          token.serviceId === activeBooth.serviceId &&
          (token.boothId === activeBooth.id ||
            token.boothNumber === activeBooth.boothNumber) &&
          (token.status === "CALLED" ||
            token.status === "RECALLED" ||
            token.status === "IN_SERVICE"),
      ) ?? null
    );
  }, [activeBooth, data]);

  const nextWaitingTokens = useMemo(() => {
    if (!activeBooth || !data) return [];
    return data.tokens
      .filter(
        (token) =>
          token.serviceId === activeBooth.serviceId &&
          token.status === "WAITING",
      )
      .sort(
        (a, b) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt),
      )
      .slice(0, 5);
  }, [activeBooth, data]);

  async function runAction(
    key: string,
    action: () => Promise<unknown>,
    successMessage: string,
  ) {
    setPendingKey(key);
    setError(null);
    setNotice(null);
    try {
      await action();
      await loadData(true);
      setNotice(successMessage);
    } catch (actionError) {
      setError(
        extractErrorMessage(actionError, "The action could not be completed."),
      );
    } finally {
      setPendingKey(null);
    }
  }

  function handleCallNext() {
    if (!activeBooth) return;
    void runAction(
      `call-next-${activeBooth.serviceId}`,
      () => callNextForService(activeBooth.serviceId),
      "Next citizen called to this station.",
    );
  }

  function handleTokenAction(token: Token, action: SupervisorTokenAction) {
    const messages: Partial<Record<SupervisorTokenAction, string>> = {
      RECALL: `Recalled ${token.tokenCode}.`,
      START_SERVICE: `Started serving ${token.tokenCode}.`,
      COMPLETE:
        token.visitPhase === "BIOMETRIC"
          ? `Completed ${token.tokenCode} — request moved to Preparing.`
          : token.visitPhase === "PICKUP"
            ? `Completed ${token.tokenCode} — National ID delivery finished.`
            : `Completed ${token.tokenCode}.`,
      NO_SHOW: `Marked ${token.tokenCode} as no-show.`,
      DEFER_DOCS: `Deferred ${token.tokenCode} for missing documents.`,
    };
    void runAction(
      `token-${token.id}-${action}`,
      () => applySupervisorTokenAction(token.id, action),
      messages[action] ?? `Updated ${token.tokenCode}.`,
    );
  }

  function handleNotifyRequest(
    requestId: string,
    stage: CitizenNotificationStage,
  ) {
    void runAction(
      `notify-${requestId}-${stage}`,
      () =>
        sendRequestNotification(
          requestId,
          stage,
          session?.name || "Booth Officer",
        ),
      stage === "READY"
        ? "Stage 1 Ready notification sent."
        : "Stage 2 Come On call notification sent.",
    );
  }

  async function handleSignOut() {
    await logoutStaff();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#111827] p-1.5">
              <img
                src={yeroomindLogo}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <div>
              <p className="type-brand text-[#111827]">YerooMind</p>
              <p className="type-meta">
                Booth Officer Console
                {data?.center.code ? ` · ${data.center.code}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {data?.center && (
              <span className="hidden items-center gap-1.5 rounded-lg border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-semibold text-[#9D174D] md:inline-flex">
                <Building2 size={14} aria-hidden="true" />
                {data.center.name}
              </span>
            )}
            {session && (
              <span className="hidden items-center gap-2 rounded-lg border border-gray-200 bg-[#FAFAFC] px-3 py-1.5 text-xs font-semibold text-gray-700 sm:inline-flex">
                <ShieldCheck
                  size={15}
                  className="text-[#BE185D]"
                  aria-hidden="true"
                />
                {session.name}
              </span>
            )}
            <ThemeSwitcher />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              className="grid size-10 place-items-center rounded-lg border border-gray-200 text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
            Frontline Booth Operations
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            {activeBooth ? displayBoothName(activeBooth) : "Officer Station"}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {session?.name ?? "Booth Officer"} ·{" "}
            {data?.center.name ?? "Assigned Service Office"}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {loading ? (
          <Card className="p-8 text-center text-sm text-gray-600">
            Loading station details...
          </Card>
        ) : booths.length === 0 ? (
          <Card className="p-10 text-center">
            <MonitorCheck
              size={34}
              className="mx-auto text-gray-400"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-lg font-bold text-[#111827]">
              No booth assigned yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-gray-600">
              No physical booths or pickup desks are configured for this office.
              Ask your Office Manager to create a booth and assign it to you.
            </p>
          </Card>
        ) : (
          <>
            {/* Station Selector */}
            <section aria-label="Select station">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="type-label">Office Stations</p>
                {!assignedBooth && (
                  <p className="text-xs font-medium text-amber-800">
                    No booth explicitly linked to your account — choose a
                    station below.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {booths.map((booth) => {
                  const selected = activeBooth?.id === booth.id;
                  return (
                    <button
                      key={booth.id}
                      type="button"
                      onClick={() => setSelectedBoothId(booth.id)}
                      aria-pressed={selected}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition ${
                        selected
                          ? "border-[#BE185D] bg-[#BE185D] text-white shadow-xs"
                          : "border-gray-200 bg-white text-gray-700 hover:border-pink-300 hover:text-[#BE185D]"
                      }`}
                    >
                      <span>{displayBoothName(booth)}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          selected
                            ? "bg-white/20 text-white"
                            : statusTone(booth.status)
                        }`}
                      >
                        {booth.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Active Station Summary */}
            {activeBooth && (
              <>
                <section
                  aria-label="Station overview"
                  className="grid gap-4 sm:grid-cols-3"
                >
                  <Card className={`p-5 ${SECTION_HOVER}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="type-label">Station Status</p>
                      <MonitorCheck
                        size={17}
                        className="text-[#BE185D]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="font-mono text-xl font-bold text-[#111827]">
                        #{String(activeBooth.boothNumber).padStart(2, "0")}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusTone(activeBooth.status)}`}
                      >
                        {activeBooth.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-gray-600">
                      {displayBoothName(activeBooth)}
                    </p>
                  </Card>

                  <Card className={`p-5 ${SECTION_HOVER}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="type-label">Linked Service</p>
                      <Layers
                        size={17}
                        className="text-[#BE185D]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2 truncate text-base font-bold text-[#111827]">
                      {linkedService?.name ?? "Unlinked"}
                    </p>
                    <p className="mt-1 text-xs text-gray-600">
                      {linkedService ? (
                        <>
                          <span className="font-mono font-semibold">
                            {linkedService.prefix}
                          </span>{" "}
                          · {linkedService.defaultDurationMins} min/citizen ·{" "}
                          {linkedService.status}
                        </>
                      ) : (
                        "Ask Office Manager to link a service"
                      )}
                    </p>
                  </Card>

                  <Card className={`p-5 ${SECTION_HOVER}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="type-label">Waiting in Line</p>
                      <Users
                        size={17}
                        className="text-[#BE185D]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2 font-mono text-2xl font-bold text-[#111827]">
                      {queueSummary?.waitingCount ?? 0}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-gray-600">
                      <Clock3 size={12} aria-hidden="true" />
                      Est. wait:{" "}
                      {queueSummary?.ewtMinutes === "unavailable" ||
                      queueSummary?.ewtMinutes === undefined
                        ? "—"
                        : `${queueSummary.ewtMinutes} min`}
                    </p>
                  </Card>
                </section>

                {/* Status Banner / Step 5B Placeholder */}
                {activeBooth.status === "PAUSED" ? (
                  <Card className="border-amber-200 bg-amber-50 p-8 text-center">
                    <PauseCircle
                      size={32}
                      className="mx-auto text-amber-700"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 text-lg font-bold text-amber-950">
                      This station is currently paused
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-sm text-amber-900">
                      Calling next citizens is disabled while{" "}
                      {displayBoothName(activeBooth)} is paused. Ask your
                      Supervisor or Office Manager to reactivate it.
                    </p>
                  </Card>
                ) : activeBooth.status === "CLOSED" ? (
                  <Card className="bg-gray-50 p-8 text-center">
                    <CircleSlash
                      size={32}
                      className="mx-auto text-gray-500"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 text-lg font-bold text-[#111827]">
                      This station is closed
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-sm text-gray-600">
                      {displayBoothName(activeBooth)} is not accepting tickets
                      right now. Select another open station above or contact
                      your Supervisor.
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-6 lg:grid-cols-[1.45fr_.55fr] lg:items-start">
                    <ActiveTicketCard
                      booth={activeBooth}
                      service={linkedService}
                      activeToken={activeToken}
                      waitingCount={queueSummary?.waitingCount ?? 0}
                      recallLimit={data?.config.recallLimit ?? 3}
                      requestCode={
                        activeToken?.requestId
                          ? (requestCodesById.get(activeToken.requestId) ??
                            activeToken.requestId.toUpperCase())
                          : null
                      }
                      pendingKey={pendingKey}
                      onCallNext={handleCallNext}
                      onTokenAction={handleTokenAction}
                      onNotifyRequest={handleNotifyRequest}
                    />

                    <Card className="p-5">
                      <h2 className="type-card-title text-[#111827]">
                        Next in Line
                      </h2>
                      <p className="type-meta mt-0.5">
                        {linkedService?.name ?? "Selected service"}
                      </p>
                      {nextWaitingTokens.length === 0 ? (
                        <p className="mt-4 rounded-xl border border-dashed border-gray-200 px-3.5 py-3 text-xs font-semibold text-gray-600">
                          No citizens waiting.
                        </p>
                      ) : (
                        <ol className="mt-3 space-y-2">
                          {nextWaitingTokens.map((token, index) => (
                            <li
                              key={token.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-[#FAFAFC] px-3 py-2 text-xs"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white font-mono text-[10px] font-bold text-gray-700">
                                  {index + 1}
                                </span>
                                <span className="font-mono font-bold text-[#111827]">
                                  {token.tokenCode}
                                </span>
                              </div>
                              <span className="truncate text-gray-600">
                                {token.applicantName || "Citizen"}
                              </span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </Card>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
