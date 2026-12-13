const DEFAULT_DASHBOARD_URL = "http://localhost:5174";

export function getDashboardUrl(): string {
  const configured = import.meta.env.VITE_DASHBOARD_URL;
  const base =
    typeof configured === "string" && configured.trim()
      ? configured.trim()
      : DEFAULT_DASHBOARD_URL;
  return base.replace(/\/+$/, "");
}
