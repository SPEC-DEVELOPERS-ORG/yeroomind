import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Clock3,
  History,
  MonitorSpeaker,
  Zap,
  ZapOff,
} from "lucide-react";
import i18n from "@shared/utils/i18n";
import { resolveLocalizedServiceName } from "@shared/utils/validation";
import { dateFormatter, timeFormatter } from "@shared/utils/dateTime";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { useQueueSync } from "@shared/hooks/useQueueSync";
import { getPublicQueue, isMockApiEnabled } from "../api/citizenApi";
import type { PublicQueueData, PublicServiceBoard } from "@shared/types";
import DisplayLayout from "../layouts/DisplayLayout";
import ServiceBoardCard from "../components/display/ServiceBoardCard";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";

const POLL_INTERVAL_MS = 3_000;
const RECENT_CALLS_LIMIT = 6;

export default function PublicDisplayPage() {
  const { centerCode = "JM-NID-01" } = useParams<{ centerCode: string }>();
  const { t } = useTranslation();
  const [data, setData] = useState<PublicQueueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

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
          <h1 className="mt-5 font-heading text-2xl text-white sm:text-3xl">
            {error ? t("display.unavailable") : t("common.loading")}
          </h1>
          {error ? (
            <>
              <p role="alert" className="mx-auto mt-3 max-w-md text-sm text-slate-400">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-6 min-h-12 rounded-control bg-brand px-5 py-3 font-bold text-white transition hover:bg-brand-hover"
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

  return (
    <DisplayLayout>
      <a
        href="#queue-boards"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-white focus:px-4 focus:py-3 focus:font-bold focus:text-slate-950"
      >
        {t("display.skipToQueue")}
      </a>

      <header className="relative z-20 shrink-0 border-b border-white/10 bg-slate-950/45 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[120rem] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="brand-logo-plate grid size-11 shrink-0 place-items-center rounded-xl p-1.5 sm:size-12">
              <img
                src={yeroomindLogo}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[0.62rem] font-black uppercase tracking-[0.22em] text-blue-300">
                <MonitorSpeaker size={12} aria-hidden="true" />
                {t("display.title")}
                <span className="text-blue-300/50">·</span>
                <span className="text-blue-200">{data.center.code}</span>
              </p>
              <h1
                className="truncate font-heading text-lg leading-tight text-white sm:text-xl lg:text-2xl"
                title={data.center.name}
              >
                {data.center.name}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.65rem] font-black uppercase tracking-[0.12em] ${
                isLive
                  ? "border-emerald-300/30 bg-emerald-400/10 text-emerald-200"
                  : "border-amber-300/30 bg-amber-400/10 text-amber-200"
              }`}
            >
              <span
                className={`size-2 rounded-full ${
                  isLive ? "display-live-dot bg-emerald-400" : "bg-amber-400"
                }`}
                aria-hidden="true"
              />
              {isLive ? t("display.live") : t("display.reconnecting")}
            </span>

            <span
              data-automation={data.config.autoCallEnabled ? "on" : "off"}
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.65rem] font-black uppercase tracking-[0.12em] lg:inline-flex ${
                data.config.autoCallEnabled
                  ? "border-blue-300/25 bg-blue-400/10 text-blue-100"
                  : "border-amber-300/25 bg-amber-400/10 text-amber-200"
              }`}
            >
              {data.config.autoCallEnabled ? (
                <Zap size={12} aria-hidden="true" />
              ) : (
                <ZapOff size={12} aria-hidden="true" />
              )}
              {data.config.autoCallEnabled
                ? t("display.automationOn")
                : t("display.automationOff")}
            </span>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-right">
              <Clock3 size={16} className="text-blue-300" aria-hidden="true" />
              <div className="leading-tight">
                <p className="text-base font-bold tabular-nums text-white sm:text-lg">
                  {formatTime.format(now)}
                </p>
                <p className="hidden text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-slate-400 sm:block">
                  {formatDate.format(now)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section
        id="queue-boards"
        aria-label={t("display.queueBoards")}
        className="mx-auto flex w-full max-w-[120rem] flex-1 flex-col gap-3 px-4 pb-3 pt-3 sm:gap-4 sm:px-6 sm:pt-4 lg:min-h-0 lg:px-8"
      >
        {error && (
          <p
            role="alert"
            className="shrink-0 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-2.5 text-sm font-semibold text-amber-100"
          >
            {error}
          </p>
        )}

        <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 2xl:grid-cols-4 lg:min-h-0">
          {data.boards.map((board) => (
            <ServiceBoardCard
              key={board.serviceId}
              board={board}
              serviceName={getServiceName(board)}
              autoCallEnabled={data.config.autoCallEnabled}
            />
          ))}
        </div>

        <section className="shrink-0 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 shadow-[0_18px_50px_-40px_rgba(0,0,0,0.9)] backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[0.66rem] font-black uppercase tracking-[0.18em] text-slate-200">
              <History size={15} className="text-blue-300" aria-hidden="true" />
              {t("display.recentCalls")}
            </h2>
            <p className="text-[0.64rem] font-semibold text-slate-400">
              {t("display.updated", {
                time: formatTime.format(new Date(data.updatedAt)),
              })}
            </p>
          </div>

          {data.recentCalls.length === 0 ? (
            <p className="mt-2 text-sm font-semibold text-slate-400">
              {t("display.noRecent")}
            </p>
          ) : (
            <ul className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
              {data.recentCalls
                .slice(0, RECENT_CALLS_LIMIT)
                .map((call, index) => (
                  <li
                    key={`${call.tokenCode}-${call.at}-${index}`}
                    data-recent-call={call.tokenCode}
                    className="display-recent-enter flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.04] px-2.5 py-1.5"
                  >
                    <span className="truncate text-sm font-extrabold tabular-nums text-white">
                      {call.tokenCode}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[0.62rem] font-bold text-slate-300">
                      <span>{t("display.booth", { number: call.boothNumber ?? "—" })}</span>
                      <span className="hidden text-slate-500 xl:inline">
                        {formatTime.format(new Date(call.at)).slice(0, 5)}
                      </span>
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[0.62rem] font-semibold text-slate-400/90 sm:text-[0.68rem]">
          <p>{t("display.autoManaged")}</p>
          <p className="hidden sm:block">{t("display.privacy")}</p>
          <p className="tabular-nums tracking-wide">{data.center.code}</p>
        </footer>
      </section>
    </DisplayLayout>
  );
}
