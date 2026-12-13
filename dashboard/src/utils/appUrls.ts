const DEFAULT_FRONTEND_URL = "http://localhost:5173";

export function getFrontendUrl(): string {
  const configured = import.meta.env.VITE_FRONTEND_URL;
  const base =
    typeof configured === "string" && configured.trim()
      ? configured.trim()
      : DEFAULT_FRONTEND_URL;
  return base.replace(/\/+$/, "");
}
