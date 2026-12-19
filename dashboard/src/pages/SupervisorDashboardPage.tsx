import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Activity,
  BarChart3,
  Clock3,
  Settings2,
  UserRoundCog,
  UsersRound,
  XCircle,
} from "lucide-react";
import i18n from "../utils/i18n";
import { getFrontendUrl } from "../utils/appUrls";
import { getStaffSession } from "../utils/authStore";
import { timeFormatter } from "../utils/dateTime";
import { extractErrorMessage } from "../utils/errorMessage";
import { SECTION_HOVER } from "../utils/styles";
import { logoutStaff } from "../api/authApi";
import {
  advanceServiceRequest,
  applySupervisorTokenAction,
  callNextForService,
  getSupervisorData,
  isMockApiEnabled,
  listServiceRequests,
  reviewServiceRequest,
  sendRequestNotification,
  setSupervisorBoothStatus,
  setSupervisorServiceStatus,
  updateAutomationConfig,
  updateCenterAnnouncement,
  updateSupervisorService,
} from "../api/supervisorApi";
import { useQueueSync } from "../hooks/useQueueSync";
import type {
  Booth,
  BoothStatus,
  CitizenNotificationStage,
  QueueAutomationConfig,
  Service,
  ServiceRequest,
  ServiceRequestProgressAction,
  ServiceStatus,
  SupervisorData,
  SupervisorTokenAction,
  Token,
} from "../types";
import DashboardLayout, { type SupervisorTab } from "../layouts/DashboardLayout";
import Card from "../components/common/Card";
import ActivityFeedList from "../components/supervisor/ActivityFeedList";
import AnnouncementCard from "../components/supervisor/AnnouncementCard";
import AutomationConfigCard from "../components/supervisor/AutomationConfigCard";
import BoothManagementCard from "../components/supervisor/BoothManagementCard";
import ExceptionsCard from "../components/supervisor/ExceptionsCard";
import QrPosterCard from "../components/supervisor/QrPosterCard";
import QueueControlCard from "../components/supervisor/QueueControlCard";
import RequestsReviewCard from "../components/supervisor/RequestsReviewCard";
import ServiceConfigCard, {
  type ServiceDraft,
} from "../components/supervisor/ServiceConfigCard";
import SupervisorMetrics from "../components/supervisor/SupervisorMetrics";

export default function SupervisorDashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = getStaffSession();
  const officeId = session?.officeId ?? null;
  const supervisorName = session?.name || t("auth.supervisor");

  const [data, setData] = useState<SupervisorData | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [tab, setTab] = useState<SupervisorTab>("overview");
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ServiceDraft | null>(null);
  const [configDraft, setConfigDraft] = useState<QueueAutomationConfig | null>(
    null,
  );
  const [configDirty, setConfigDirty] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState<string | null>(
    null,
  );

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const result = await getSupervisorData(officeId);
        const requestList =
          result.requests ?? (await listServiceRequests(result.center.code));
        setData(result);
        setRequests(requestList);
        if (!configDirty) {
          setConfigDraft(result.config);
        }
        setAnnouncementDraft((current) =>
          current === null ? (result.center.announcement?.message ?? "") : current,
        );
        setError(null);
      } catch (loadError) {
        if (!quiet) {
          setError(extractErrorMessage(loadError, t("supervisor.errors.load")));
        }
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [configDirty, officeId, t],
  );

  useQueueSync(
    (initial) => void load(!initial),
    6_000,
    data?.center.code,
    isMockApiEnabled,
  );

  const tokensByCode = useMemo(() => {
    const map = new Map<string, Token>();
    for (const token of data?.tokens ?? []) map.set(token.tokenCode, token);
    return map;
  }, [data]);

  const servicesById = useMemo(() => {
    const map = new Map<string, Service>();
    for (const service of data?.services ?? []) map.set(service.id, service);
    return map;
  }, [data]);

  const requestCodesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const request of requests) map.set(request.id, request.requestCode);
    return map;
  }, [requests]);

  const language = i18n.resolvedLanguage || "en";
  const formatClock = useMemo(() => timeFormatter(language), [language]);

  function formatTime(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : formatClock.format(date);
  }

  async function run(
    key: string,
    action: () => Promise<unknown>,
    successMessage?: string,
  ) {
    setPending(key);
    setError(null);
    setNotice(null);
    try {
      await action();
      await load(true);
      if (successMessage) setNotice(successMessage);
    } catch (actionError) {
      setError(
        extractErrorMessage(actionError, t("supervisor.errors.actionFailed")),
      );
    } finally {
      setPending(null);
    }
  }

  async function signOut() {
    await logoutStaff().catch(() => undefined);
    navigate("/login?role=SUPERVISOR", { replace: true });
  }

  function changeServiceStatus(service: Service, status: ServiceStatus) {
    const confirmation =
      status === "CLOSED"
        ? t("supervisor.confirm.closeService", { name: service.name })
        : status === "PAUSED"
          ? t("supervisor.confirm.pauseService", { name: service.name })
          : null;
    if (confirmation && !window.confirm(confirmation)) return;
    void run(`service-status-${service.id}-${status}`, () =>
      setSupervisorServiceStatus(service.id, status),
    );
  }

  function changeBoothStatus(booth: Booth, status: BoothStatus) {
    if (
      status === "CLOSED" &&
      !window.confirm(
        t("supervisor.confirm.closeBooth", { number: booth.boothNumber }),
      )
    ) {
      return;
    }
    void run(`booth-status-${booth.id}-${status}`, () =>
      setSupervisorBoothStatus(booth.id, status),
    );
  }

  function handleTokenAction(token: Token, action: SupervisorTokenAction) {
    const confirmation =
      action === "COMPLETE"
        ? t("supervisor.confirm.complete", { ticket: token.tokenCode })
        : action === "NO_SHOW"
          ? t("supervisor.confirm.noShow", { ticket: token.tokenCode })
          : action === "CANCEL"
            ? t("supervisor.confirm.cancel", { ticket: token.tokenCode })
            : null;
    if (confirmation && !window.confirm(confirmation)) return;
    void run(`token-${token.id}-${action}`, () =>
      applySupervisorTokenAction(token.id, action),
    );
  }

  function startEditing(service: Service) {
    setEditingServiceId(service.id);
    setDraft({
      name: service.name,
      prefix: service.prefix,
      dailyCap: service.dailyCap,
      defaultDurationMins: service.defaultDurationMins,
      requiredDocs: service.requiredDocs.join("\n"),
    });
  }

  function cancelEditing() {
    setEditingServiceId(null);
    setDraft(null);
  }

  async function saveService() {
    if (!editingServiceId || !draft) return;
    const serviceId = editingServiceId;
    await run(`service-save-${serviceId}`, async () => {
      await updateSupervisorService(serviceId, {
        name: draft.name.trim(),
        prefix: draft.prefix.trim().toUpperCase(),
        dailyCap: Number(draft.dailyCap),
        defaultDurationMins: Number(draft.defaultDurationMins),
        requiredDocs: draft.requiredDocs
          .split("\n")
          .map((document) => document.trim())
          .filter(Boolean),
      });
      setEditingServiceId(null);
      setDraft(null);
    });
  }

  async function saveConfig() {
    if (!configDraft) return;
    await run(
      "automation-config",
      async () => {
        const updated = await updateAutomationConfig(configDraft);
        setConfigDraft(updated);
        setConfigDirty(false);
      },
      t("supervisor.automation.saved"),
    );
  }

  async function saveAnnouncement(message: string) {
    await run(
      "center-announcement",
      async () => {
        const saved = await updateCenterAnnouncement(message);
        setAnnouncementDraft(saved?.message ?? "");
      },
      t("supervisor.announcement.saved"),
    );
  }

  if (loading && !data) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#FAFAFC]">
        <p className="type-body font-medium text-gray-600">
          {t("common.loading")}
        </p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#FAFAFC] px-5">
        <section
          className={`w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm ${SECTION_HOVER}`}
        >
          <XCircle className="mx-auto text-red-600" size={40} aria-hidden="true" />
          <h1 className="type-section-title mt-4 text-[#111827]">
            {t("supervisor.errors.load")}
          </h1>
          <p className="mt-3 text-gray-600">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-5 min-h-11 rounded-lg bg-[#BE185D] px-5 font-bold text-white"
          >
            {t("common.retry")}
          </button>
        </section>
      </main>
    );
  }

  const frontendBaseUrl = getFrontendUrl();
  const posterUrl = `${frontendBaseUrl}/c/${data.center.code}`;
  const displayUrl = `${frontendBaseUrl}/display/${data.center.code}`;
  const totalWaiting = data.queues.reduce(
    (sum, queue) => sum + queue.waitingCount,
    0,
  );
  const openBooths = data.booths.filter(
    (booth) => booth.status === "ACTIVE",
  ).length;

  function handleApproveRequest(requestId: string) {
    void run(
      `req-approve-${requestId}`,
      () =>
        reviewServiceRequest(requestId, {
          decision: "APPROVE",
          actorName: supervisorName,
          actorRole: session?.role ?? "SUPERVISOR",
        }),
      "Request approved and Biometric Ticket 1 issued.",
    );
  }

  function handleRejectRequest(requestId: string, reason: string) {
    void run(
      `req-reject-${requestId}`,
      () =>
        reviewServiceRequest(requestId, {
          decision: "REJECT",
          reason,
          actorName: supervisorName,
          actorRole: session?.role ?? "SUPERVISOR",
        }),
      "Request rejected with recorded reason.",
    );
  }

  function handleAdvanceRequest(
    requestId: string,
    action: ServiceRequestProgressAction,
  ) {
    const messages: Record<ServiceRequestProgressAction, string> = {
      MARK_PREPARING:
        "Biometric visit recorded; National ID status set to Preparing.",
      MARK_READY_FOR_PICKUP:
        "National ID marked Ready for Pickup and Ticket 2 issued.",
      MARK_COMPLETED:
        "National ID delivered and Preparing record cleared.",
    };
    void run(
      `req-advance-${requestId}-${action}`,
      () =>
        advanceServiceRequest(requestId, {
          action,
          actorName: supervisorName,
          actorRole: session?.role ?? "SUPERVISOR",
        }),
      messages[action],
    );
  }

  function handleNotifyRequest(
    requestId: string,
    stage: CitizenNotificationStage,
  ) {
    void run(
      `req-notify-${requestId}-${stage}`,
      () => sendRequestNotification(requestId, stage, supervisorName),
      stage === "READY"
        ? "Stage 1 Ready notification sent to citizen."
        : "Stage 2 Come On call notification sent to citizen.",
    );
  }

  return (
    <DashboardLayout
      center={data.center}
      tab={tab}
      onTabChange={setTab}
      onSignOut={() => void signOut()}
      posterUrl={posterUrl}
      displayUrl={displayUrl}
      pendingRequestCount={
        requests.filter((item) => item.status === "PENDING").length
      }
    >
      {(error || notice) && (
        <div className="mb-5 space-y-2">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800"
            >
              {notice}
            </p>
          )}
        </div>
      )}

      {tab === "overview" && (
        <div>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="type-meta">
                {data.center.name} · {supervisorName} ·{" "}
                {t("supervisor.updatedAt", {
                  time: formatTime(data.generatedAt),
                })}
              </p>
              <h1 className="type-page-title mt-1 text-[#111827]">
                {t("supervisor.liveQueue")}
              </h1>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold sm:text-sm">
              <button
                type="button"
                onClick={() => setTab("requests")}
                className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900 transition hover:border-amber-300 hover:bg-amber-100"
              >
                Pending: {requests.filter((r) => r.status === "PENDING").length}
              </button>
              <button
                type="button"
                onClick={() => setTab("requests")}
                className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-[#9D174D] transition hover:border-pink-300 hover:bg-pink-100"
              >
                Preparing: {requests.filter((r) => r.status === "PREPARING").length}
              </button>
              <button
                type="button"
                onClick={() => setTab("requests")}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-100"
              >
                Ready for Pickup:{" "}
                {requests.filter((r) => r.status === "READY_FOR_PICKUP").length}
              </button>
              <span className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[#111827]">
                {t("supervisor.totalWaiting")}: {totalWaiting}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-900">
                <span className="size-2 rounded-full bg-[#10B981]" aria-hidden="true" />
                {t("supervisor.openBooths")}: {openBooths}
              </span>
            </div>
          </div>

          <SupervisorMetrics
            metrics={[
              {
                label: t("supervisor.tokensIssued"),
                value: data.stats.tokensIssued,
                icon: BarChart3,
              },
              {
                label: t("supervisor.completed"),
                value: data.stats.completed,
                icon: UsersRound,
              },
              {
                label: t("supervisor.averageWait"),
                value: t("display.minutes", {
                  count: data.stats.averageWaitMinutes,
                }),
                icon: Clock3,
              },
              {
                label: t("supervisor.averageCapture"),
                value: t("display.minutes", {
                  count: data.stats.averageCaptureMinutes,
                }),
                icon: Settings2,
              },
              {
                label: t("supervisor.noShowRate"),
                value: `${data.stats.noShowRate}%`,
                icon: UserRoundCog,
              },
              {
                label: t("supervisor.missingDocsRate"),
                value: `${data.stats.missingDocsRate}%`,
                icon: UserRoundCog,
              },
            ]}
          />

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-5">
              {data.queues.map((queue) => (
                <QueueControlCard
                  key={queue.serviceId}
                  queue={queue}
                  service={servicesById.get(queue.serviceId)}
                  tokensByCode={tokensByCode}
                  requestCodesById={requestCodesById}
                  pending={pending}
                  onCallNext={(serviceId) =>
                    void run(`call-next-${serviceId}`, () =>
                      callNextForService(serviceId),
                    )
                  }
                  onTokenAction={handleTokenAction}
                />
              ))}
            </div>
            <aside className="space-y-5">
              <BoothManagementCard
                booths={data.booths}
                servicesById={servicesById}
                pending={pending}
                onChangeStatus={changeBoothStatus}
              />
              <AnnouncementCard
                value={announcementDraft ?? ""}
                pending={pending}
                onChange={setAnnouncementDraft}
                onSave={(message) => void saveAnnouncement(message)}
              />
              {configDraft && (
                <AutomationConfigCard
                  configDraft={configDraft}
                  pending={pending}
                  onChange={(nextConfig) => {
                    setConfigDirty(true);
                    setConfigDraft(nextConfig);
                  }}
                  onSave={() => void saveConfig()}
                />
              )}
              <ExceptionsCard
                tokens={data.tokens}
                pending={pending}
                onTokenAction={handleTokenAction}
              />
              <QrPosterCard posterUrl={posterUrl} />
              <Card className={`p-5 ${SECTION_HOVER}`}>
                <h2 className="flex items-center gap-2 type-card-title text-[#111827]">
                  <Activity size={19} className="text-[#BE185D]" aria-hidden="true" />
                  {t("supervisor.activity")}
                </h2>
                <ActivityFeedList
                  events={data.events}
                  limit={6}
                  formatTime={formatTime}
                />
                <button
                  type="button"
                  onClick={() => setTab("activity")}
                  className="mt-3 min-h-10 w-full rounded-lg border border-gray-200 text-sm font-bold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
                >
                  {t("supervisor.tabs.activity")}
                </button>
              </Card>
            </aside>
          </div>
        </div>
      )}

      {tab === "requests" && (
        <RequestsReviewCard
          requests={requests}
          pendingKey={pending}
          formatTime={formatTime}
          onApprove={handleApproveRequest}
          onReject={handleRejectRequest}
          onAdvance={handleAdvanceRequest}
          onNotify={handleNotifyRequest}
        />
      )}

      {tab === "services" && (
        <div>
          <h1 className="type-page-title mb-5 text-[#111827]">
            {t("supervisor.services")}
          </h1>
          <div className="grid gap-4 lg:grid-cols-2">
            {data.services.map((service) => (
              <ServiceConfigCard
                key={service.id}
                service={service}
                isEditing={editingServiceId === service.id}
                draft={draft}
                pending={pending}
                onStartEdit={startEditing}
                onCancelEdit={cancelEditing}
                onChangeDraft={setDraft}
                onSaveEdit={() => void saveService()}
                onChangeStatus={changeServiceStatus}
              />
            ))}
          </div>
        </div>
      )}

      {tab === "activity" && (
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h1 className="type-page-title text-[#111827]">
              {t("supervisor.activity")}
            </h1>
            <p className="type-meta">
              {t("supervisor.updatedAt", {
                time: formatTime(data.generatedAt),
              })}
            </p>
          </div>
          <Card className={`p-5 sm:p-6 ${SECTION_HOVER}`}>
            <ActivityFeedList
              events={data.events}
              limit={data.events.length}
              formatTime={formatTime}
            />
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
