import type { ReactNode } from "react";
import type { ServiceRequest, Token } from "@shared/types";
import CitizenNavbar from "../components/citizen/CitizenNavbar";

export interface CitizenLayoutProps {
  centerCode?: string;
  activeToken?: Token | null;
  activeRequest?: ServiceRequest | null;
  mainClassName?: string;
  children: ReactNode;
}

export default function CitizenLayout({
  centerCode = "",
  activeToken,
  activeRequest,
  mainClassName = "mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8",
  children,
}: CitizenLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <CitizenNavbar
        currentCenterCode={centerCode}
        activeToken={activeToken}
        activeRequest={activeRequest}
      />
      <main className={mainClassName}>{children}</main>
    </div>
  );
}
