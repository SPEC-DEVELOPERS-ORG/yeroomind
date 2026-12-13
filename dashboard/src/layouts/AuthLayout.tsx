import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import DemoModeControls from "@shared/components/DemoModeControls";
import { isMockApiEnabled, resetMockData } from "../api/supervisorApi";
import ThemeSwitcher from "../components/common/ThemeSwitcher";
import { getFrontendUrl } from "../utils/appUrls";

export interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href={`${getFrontendUrl()}/c/JM-NID-01`}
            className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[#111827] transition hover:text-[#BE185D]"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t("nav.citizenView")}
          </a>
          <ThemeSwitcher />
        </div>
      </header>

      <main className="grid flex-1 place-items-center px-5 py-10">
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
