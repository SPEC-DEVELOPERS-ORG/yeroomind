import type { ReactNode } from "react";
import { LogOut, MonitorSpeaker } from "lucide-react";
import { useTranslation } from "react-i18next";
import DemoModeControls from "@shared/components/DemoModeControls";
import type { Center } from "@shared/types";
import i18n, { changeAppLanguage } from "@shared/utils/i18n";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";
import { isMockApiEnabled, resetMockData } from "../api/supervisorApi";
import { getFrontendUrl } from "../utils/appUrls";
import A4Poster from "../components/poster/A4Poster";
import ThemeSwitcher from "../components/common/ThemeSwitcher";

export type SupervisorTab = "overview" | "services" | "activity";

export interface DashboardLayoutProps {
  center: Center;
  tab: SupervisorTab;
  onTabChange: (tab: SupervisorTab) => void;
  onSignOut: () => void;
  posterUrl: string;
  displayUrl: string;
  children: ReactNode;
}

export default function DashboardLayout({
  center,
  tab,
  onTabChange,
  onSignOut,
  posterUrl,
  displayUrl,
  children,
}: DashboardLayoutProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <A4Poster center={center} posterUrl={posterUrl} />

      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4">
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
                <p className="type-meta">{t("supervisor.console")}</p>
              </div>
            </div>

            {/* Clean Citizen / Supervisor View Switcher */}
            <div
              role="group"
              aria-label={t("nav.viewSwitcher")}
              className="inline-flex items-center rounded-lg border border-gray-200 bg-[#FAFAFC] p-1"
            >
              <a
                href={`${getFrontendUrl()}/c/${encodeURIComponent(center.code)}`}
                className="rounded-md px-3 py-1.5 text-xs font-semibold text-gray-700 transition-all duration-200 ease-out hover:text-[#BE185D]"
              >
                {t("nav.citizenView")}
              </a>
              <span
                aria-current="page"
                className="rounded-md bg-[#BE185D] px-3 py-1.5 text-xs font-semibold text-white shadow-xs"
              >
                {t("nav.supervisorView")}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={displayUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-[#111827] transition hover:border-pink-300 hover:text-[#BE185D]"
            >
              <MonitorSpeaker size={17} aria-hidden="true" />
              <span className="hidden sm:inline">{t("supervisor.viewDisplay")}</span>
            </a>
            <ThemeSwitcher />
            <select
              value={i18n.resolvedLanguage || "en"}
              onChange={(event) => changeAppLanguage(event.target.value)}
              aria-label={t("center.language")}
              className="form-control min-h-10 w-auto px-3 text-sm font-semibold"
            >
              <option value="en">EN</option>
              <option value="om">OM</option>
              <option value="am">አማ</option>
            </select>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={t("supervisor.signOut")}
              className="grid size-10 place-items-center rounded-lg border border-gray-200 text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <nav
        className="border-b border-gray-200 bg-white"
        aria-label={t("supervisor.navigation")}
      >
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {(["overview", "services", "activity"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={tab === item}
              onClick={() => onTabChange(item)}
              className={`min-h-12 border-b-2 px-4 text-sm font-semibold transition-colors ${tab === item ? "border-[#BE185D] text-[#BE185D]" : "border-transparent text-gray-600 hover:text-[#111827]"}`}
            >
              {t(`supervisor.tabs.${item}`)}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      <DemoModeControls
        isMockApi={isMockApiEnabled}
        onReset={resetMockData}
        resetRedirectTo="/login?role=SUPERVISOR"
        displayHref={`${getFrontendUrl()}/display/JM-NID-01`}
        containerClassName="max-w-7xl"
      />
    </div>
  );
}
