import type { ReactNode } from "react";
import DemoModeControls from "@shared/components/DemoModeControls";
import type { Token } from "@shared/types";
import { isMockApiEnabled, resetMockData } from "../api/citizenApi";
import CitizenNavbar from "../components/citizen/CitizenNavbar";

export interface CitizenLayoutProps {
  centerCode: string;
  activeToken?: Token | null;
  mainClassName?: string;
  children: ReactNode;
}

export default function CitizenLayout({
  centerCode,
  activeToken,
  mainClassName = "mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8",
  children,
}: CitizenLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <CitizenNavbar currentCenterCode={centerCode} activeToken={activeToken} />
      <main className={mainClassName}>{children}</main>
      <DemoModeControls
        isMockApi={isMockApiEnabled}
        onReset={resetMockData}
        resetRedirectTo="/c/JM-NID-01"
        displayTo="/display/JM-NID-01"
        containerClassName="max-w-6xl"
      />
    </div>
  );
}
