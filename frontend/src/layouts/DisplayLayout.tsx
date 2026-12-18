import type { ReactNode } from "react";

export interface DisplayLayoutProps {
  className?: string;
  children: ReactNode;
}

export default function DisplayLayout({
  className = "display-shell flex min-h-dvh flex-col text-slate-100",
  children,
}: DisplayLayoutProps) {
  return <main className={className}>{children}</main>;
}
