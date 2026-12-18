import type { StaffRole, StaffSession } from "@shared/types/auth";

const SESSION_KEY = "yeroomind-staff-session";
const EXPIRED_MARKER_KEY = "yeroomind-staff-session-expired";

const VALID_ROLES = new Set<StaffRole>([
  "SUPER_ADMIN",
  "OFFICE_MANAGER",
  "SUPERVISOR",
  "BOOTH_OFFICER",
]);

let memorySession: StaffSession | null = null;

export function getRoleHomePath(role: StaffRole): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/admin";
    case "OFFICE_MANAGER":
      return "/manager";
    case "SUPERVISOR":
      return "/supervisor";
    case "BOOTH_OFFICER":
      return "/officer";
  }
}

function isValidSession(value: unknown): value is StaffSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Partial<StaffSession>;
  return (
    typeof session.role === "string" &&
    VALID_ROLES.has(session.role as StaffRole) &&
    typeof session.name === "string" &&
    session.name.trim().length > 0 &&
    typeof session.email === "string" &&
    session.email.trim().length > 0 &&
    (session.officeId === null ||
      session.officeId === undefined ||
      typeof session.officeId === "string") &&
    typeof session.expiresAt === "number" &&
    Number.isFinite(session.expiresAt)
  );
}

function markSessionExpired(): void {
  memorySession = null;
  try {
    localStorage.setItem(EXPIRED_MARKER_KEY, "true");
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // The in-memory session was already cleared.
  }
}

function readSession(key: string): StaffSession | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function getStaffSession(): StaffSession | null {
  try {
    const session = readSession(SESSION_KEY);
    if (session) {
      if (session.expiresAt > Date.now()) {
        memorySession = session;
        return session;
      }
      markSessionExpired();
      return null;
    }

    return memorySession && memorySession.expiresAt > Date.now()
      ? memorySession
      : null;
  } catch {
    clearStaffSession();
    return null;
  }
}

export function setStaffSession(session: StaffSession): StaffSession {
  memorySession = session;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    localStorage.removeItem(EXPIRED_MARKER_KEY);
  } catch {
    // The current tab keeps the session in memory when storage is blocked.
  }
  return session;
}

export function clearStaffSession(): void {
  memorySession = null;
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(EXPIRED_MARKER_KEY);
  } catch {
    // Nothing else is required when browser storage is unavailable.
  }
}

export function hasExpiredStaffSession(): boolean {
  try {
    return localStorage.getItem(EXPIRED_MARKER_KEY) === "true";
  } catch {
    return false;
  }
}

export function clearExpiredSessionFlag(): void {
  try {
    localStorage.removeItem(EXPIRED_MARKER_KEY);
  } catch {
    // The sign-in screen can still be shown without clearing the marker.
  }
}

export function isStaffRoleAllowed(
  session: StaffSession | null,
  role: StaffRole,
): boolean {
  return Boolean(
    session && session.role === role && session.expiresAt > Date.now(),
  );
}
