import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Clock3,
  History,
  Layers,
  MapPin,
  MonitorSpeaker,
  Volume2,
  Zap,
  ZapOff,
} from "lucide-react";
import i18n from "../utils/i18n";
import { resolveLocalizedServiceName } from "../utils/validation";
import { dateFormatter, timeFormatter } from "../utils/dateTime";
import { extractErrorMessage } from "../utils/errorMessage";
import { useQueueSync } from "../hooks/useQueueSync";
import { getPublicQueue, isMockApiEnabled } from "../api/citizenApi";
import type { PublicQueueData, PublicServiceBoard } from "../types";
import DisplayLayout from "../layouts/DisplayLayout";
import DisplayEmptyState from "../components/display/DisplayEmptyState";
import ServiceBoardCard from "../components/display/ServiceBoardCard";
import yeroomindLogo from "../assets/images/yeroomind-y-logo.png";

const POLL_INTERVAL_MS = 3_000;
const RECENT_CALLS_LIMIT = 6;

type BoardFilter = "ALL" | "ACTIVE" | "OPEN" | "PAUSED";

export default function PublicDisplayPage() {
  const { centerCode = "JM-NID-01" } = useParams<{ centerCode: string }>();
  const { t } = useTranslation();
  const [data, setData] = useState<PublicQueueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [boardFilter, setBoardFilter] = useState<BoardFilter>("ALL");

  const load = useCallback(async () => {
    try {
      const result = await getPublicQueue(centerCode);
      setData(result);
      setError(null);
    } catch (loadError) {
      setError(extractErrorMessage(loadError, t("display.loadError")));
    }
  }, [centerCode, t]);

  useQueueSync(() => void load(), POLL_INTERVAL_MS, centerCode, isMockApiEnabled);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const language = i18n.resolvedLanguage || "en";
  const formatTime = useMemo(() => timeFormatter(language), [language]);
  const formatDate = useMemo(() => dateFormatter(language), [language]);

  const getServiceName = useCallback(
    (board: PublicServiceBoard) =>
      resolveLocalizedServiceName(board.prefix, board.name, t),
    [t],
  );

  const visibleBoards = useMemo(() => {
    const boards = data?.boards ?? [];
    if (boardFilter === "ACTIVE") {
      return boards.filter(
        (board) => board.current.length > 0 || board.waitingCount > 0,
      );
    }
    if (boardFilter === "OPEN") {
      return boards.filter((board) => board.status === "OPEN");
    }
    if (boardFilter === "PAUSED") {
      return boards.filter((board) => board.status === "PAUSED");
    }
    return boards;
  }, [boardFilter, data]);

  const activeCalls = useMemo(() => {
    if (!data) return [];
    return data.boards.flatMap((board) => {
      const serviceName = getServiceName(board);
      return board.current.map((call) => ({
        ...call,
        serviceId: board.serviceId,
        prefix: board.prefix,
        serviceName,
      }));
    });
  }, [data, getServiceName]);

  if (!data) {
    return (
      <DisplayLayout className="display-shell grid min-h-dvh place-items-center px-6 py-10 text-slate-100">
        <div className="text-center" aria-live="polite" aria-busy={!error}>
          <span className="brand-logo-plate mx-auto grid size-16 place-items-center rounded-2xl p-2.5">
            <img
              src={yeroomindLogo}
              alt=""
              aria-hidden="true"
              className="size-full object-contain"
            />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {error ? t("display.unavailable") : t("common.loading")}
          </h1>
          {error ? (
            <>
              <p
                role="alert"
                className="mx-auto mt-3 max-w-md text-sm text-slate-400"
              >
                {error}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-6 min-h-11 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
              >
                {t("common.retry")}
              </button>
            </>
          ) : (
            <span className="mx-auto mt-6 block size-8 animate-spin rounded-full border-2 border-white/15 border-t-blue-400" />
          )}
        </div>
      </DisplayLayout>
    );
  }

  const isLive = !error;
  const totalWaiting = data.boards.reduce(
    (sum, board) => sum + board.waitingCount,
    0,
  );
  const openCount = data.boards.filter(
    (board) => board.status === "OPEN",
  ).length;

  return (
    <DisplayLayout>
      <a
        href="#queue-boards"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2.5 focus:font-semibold focus:text-slate-950"
      >
        {t("display.skipToQueue")}
      </a>

      {/* Top Editorial Telemetry Bar */}
      <header className="relative z-20 shrink-0 border-b border-white/[0.08]">
        <div className="mx-auto flex max-w-[116rem] flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/[0.04] p-1.5">
              <img
                src={yeroomindLogo}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-blue-300/80">
                <MonitorSpeaker size={11} aria-hidden="true" />
                <span>{t("display.title")}</span>
                <span className="text-white/25">·</span>
                <span className="font-mono text-white/75">
                  {data.center.code}
                </span>
              </p>
              <h1
                className="truncate text-base font-semibold tracking-tight text-white sm:text-lg"
                title={data.center.name}
              >
                {data.center.name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2 font-mono text-slate-200 tabular-nums">
              <Clock3
                size={14}
                className="text-blue-300/80"
                aria-hidden="true"
              />
              <span className="font-semibold text-white">
                {formatTime.format(now)}
              </span>
              <span className="text-white/25">|</span>
              <span className="hidden uppercase tracking-wider text-slate-400 sm:inline">
                {formatDate.format(now)}
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] ${
                isLive
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                  : "border-amber-300/30 bg-amber-400/10 text-amber-200"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  isLive ? "display-live-dot bg-emerald-400" : "bg-amber-400"
                }`}
                aria-hidden="true"
              />
              {isLive ? t("display.live") : t("display.reconnecting")}
            </span>

            <span
              data-automation={data.config.autoCallEnabled ? "on" : "off"}
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] md:inline-flex ${
                data.config.autoCallEnabled
                  ? "border-white/15 bg-white/[0.04] text-slate-200"
                  : "border-amber-300/25 bg-amber-400/10 text-amber-200"
              }`}
            >
              {data.config.autoCallEnabled ? (
                <Zap size={11} className="text-blue-300" aria-hidden="true" />
              ) : (
                <ZapOff size={11} aria-hidden="true" />
              )}
              {data.config.autoCallEnabled
                ? t("display.automationOn")
                : t("display.automationOff")}
            </span>
          </div>
        </div>
      </header>

      <section
        id="queue-boards"
        aria-label={t("display.queueBoards")}
        className="mx-auto flex w-full max-w-[116rem] flex-1 flex-col gap-5 px-5 pb-5 pt-5 sm:px-8 lg:px-10"
      >
        {/* Top Headline & Pill Switcher */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <nav
              aria-label={t("display.filtersLabel")}
              className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1 backdrop-blur-md"
            >
              {(
                [
                  { id: "ALL", label: t("display.filterAll") },
                  { id: "ACTIVE", label: t("display.filterActive") },
                  { id: "OPEN", label: t("display.filterOpen") },
                  { id: "PAUSED", label: t("display.filterPaused") },
                ] as const
              ).map((option) => {
                const active = boardFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setBoardFilter(option.id)}
                    aria-pressed={active}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                      active
                        ? "bg-white text-slate-950 shadow-sm"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </nav>

            <h2 className="mt-3.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl xl:text-5xl">
              {t("display.headlineLead")}{" "}
              <span className="text-blue-200/85">
                {t("display.headlineAccent")}
              </span>
            </h2>
          </div>

          <dl className="flex flex-wrap items-center gap-6 border-l border-white/10 pl-4 text-xs sm:pl-6">
            <div>
              <dt className="font-semibold uppercase tracking-[0.16em] text-slate-400">
                {t("display.servingNow")}
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold text-white tabular-nums xl:text-2xl">
                {activeCalls.length}
              </dd>
            </div>
            <div>
              <dt className="font-semibold uppercase tracking-[0.16em] text-slate-400">
                {t("display.waiting")}
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold text-white tabular-nums xl:text-2xl">
                {totalWaiting}
              </dd>
            </div>
            <div>
              <dt className="font-semibold uppercase tracking-[0.16em] text-slate-400">
                {t("display.openServices")}
              </dt>
              <dd className="mt-1 font-mono text-xl font-bold text-white tabular-nums xl:text-2xl">
                {openCount}/{data.boards.length}
              </dd>
            </div>
          </dl>
        </div>

        {error && (
          <p
            role="alert"
            className="shrink-0 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-2.5 text-sm font-medium text-amber-100"
          >
            {error}
          </p>
        )}

        {/* Balanced Split Stage: Left = Active Calls + Recent Calls, Right = Counter Ledger */}
        <div className="grid flex-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Primary Now Serving Spotlight + Recent Calls */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            <section
              aria-label={t("display.nowServing")}
              aria-live="polite"
              className="relative flex flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-white/[0.03] p-5 backdrop-blur-md"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent"
              />

              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                <h3 className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-blue-200">
                  <Volume2 size={14} aria-hidden="true" />
                  {t("display.nowServing")}
                </h3>
                <span className="font-mono text-[0.65rem] font-semibold text-slate-400">
                  {activeCalls.length > 0
                    ? t("display.activeCount", { count: activeCalls.length })
                    : t("display.standby")}
                </span>
              </div>

              {activeCalls.length === 0 ? (
                <DisplayEmptyState
                  waitingTotal={totalWaiting}
                  openCount={openCount}
                  autoCallEnabled={data.config.autoCallEnabled}
                />
              ) : (
                <ul className="mt-4 space-y-3">
                  {activeCalls.map((call) => (
                    <li
                      key={`${call.tokenCode}-${call.status}-${call.boothNumber ?? "none"}`}
                      data-token={call.tokenCode}
                      className="display-token-enter flex items-center justify-between gap-3 rounded-xl border border-blue-400/25 bg-blue-500/[0.09] px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-blue-200/80">
                          {call.prefix} · {call.serviceName}
                        </p>
                        <p className="mt-1 font-mono text-3xl font-bold leading-none tracking-tight tabular-nums text-white sm:text-4xl xl:text-5xl">
                          {call.tokenCode}
                        </p>
                        <p className="mt-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-slate-300">
                          {t(`tracker.status.${call.status}`)}
                        </p>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-sm">
                        <MapPin size={13} aria-hidden="true" />
                        {t("display.booth", {
                          number: call.boothNumber ?? "—",
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Recent Calls Panel */}
            <section
              aria-label={t("display.recentCalls")}
              className="shrink-0 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 backdrop-blur-md"
            >
              <div className="flex items-center justify-between gap-2 pb-3">
                <h3 className="flex items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-slate-300">
                  <History
                    size={13}
                    className="text-blue-300"
                    aria-hidden="true"
                  />
                  {t("display.recentCalls")}
                </h3>
                <span className="font-mono text-[0.62rem] text-slate-400">
                  {t("display.updated", {
                    time: formatTime.format(new Date(data.updatedAt)),
                  })}
                </span>
              </div>

              {data.recentCalls.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {t("display.noRecent")}
                </p>
              ) : (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                  {data.recentCalls
                    .slice(0, RECENT_CALLS_LIMIT)
                    .map((call, index) => (
                      <li
                        key={`${call.tokenCode}-${call.at}-${index}`}
                        data-recent-call={call.tokenCode}
                        className="display-recent-enter flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2"
                      >
                        <span className="truncate font-mono text-xs font-bold tabular-nums text-white">
                          {call.tokenCode}
                        </span>
                        <span className="shrink-0 text-[0.62rem] font-medium text-slate-300">
                          {t("display.booth", {
                            number: call.boothNumber ?? "—",
                          })}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column: Clean Structured Counter Ledger */}
          <section
            aria-label="Service counters directory"
            className="relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-white/[0.025] backdrop-blur-md lg:col-span-7"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent"
            />

            <header className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <h3 className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-slate-300">
                <Layers size={14} className="text-blue-300" aria-hidden="true" />
                {t("display.countersTitle", { count: visibleBoards.length })}
              </h3>
              <span className="text-[0.65rem] font-medium text-slate-400">
                {t("display.telemetry")}
              </span>
            </header>

            {visibleBoards.length === 0 ? (
              <div className="grid flex-1 place-items-center p-10 text-center">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {t("display.emptyFilter")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBoardFilter("ALL")}
                    className="mt-4 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-slate-200"
                  >
                    {t("display.showAll")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 divide-y divide-white/[0.07]">
                {visibleBoards.map((board) => (
                  <ServiceBoardCard
                    key={board.serviceId}
                    board={board}
                    serviceName={getServiceName(board)}
                    autoCallEnabled={data.config.autoCallEnabled}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Bottom Editorial Footer */}
        <footer className="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/[0.07] pt-3 text-[0.68rem] text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>{t("display.autoManaged")}</span>
            <span className="hidden text-white/25 sm:inline">|</span>
            <span className="hidden sm:inline">{t("display.privacy")}</span>
          </div>
          <p className="text-right text-slate-400/90">
            Real-time national ID queue display ·{" "}
            <span className="font-mono font-semibold text-white">
              {data.center.code}
            </span>
          </p>
        </footer>
      </section>
    </DisplayLayout>
  );
}
