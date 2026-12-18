import type { ReactNode } from "react";
import ThemeSwitcher from "@shared/components/common/ThemeSwitcher";

export interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-end px-4 py-3.5 sm:px-6 lg:px-8">
          <ThemeSwitcher />
        </div>
      </header>

      <main className="grid flex-1 place-items-center px-5 py-10">
        {children}
      </main>
    </div>
  );
}
