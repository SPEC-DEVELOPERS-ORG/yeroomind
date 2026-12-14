import type { StaffRole, StaffSession } from "@shared/types/auth";

const SESSION_KEY = "yeroomind-staff-session";
const EXPIRED_MARKER_KEY = "yeroomind-staff-session-expired";
const LEGACY_SUPERVISOR_KEY = "yeroomind-supervisor-session";

let memorySession: StaffSession | null = null;

function isValidSession(value: unknown): value is StaffSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Partial<StaffSession>;
  return (
    session.role === "SUPERVISOR" &&
    typeof session.name === "string" &&
    session.name.trim().length > 0 &&
    typeof session.email === "string" &&
    session.email.trim().length > 0 &&
    typeof session.expiresAt === "number" &&
    Number.isFinite(session.expiresAt)
  );
}

function markSessionExpired(): void {
  memorySession = null;
  try {
    localStorage.setItem(EXPIRED_MARKER_KEY, "true");
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LEGACY_SUPERVISOR_KEY);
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

    // Migrate only unexpired legacy sessions. Never extend an old session.
    const now = Date.now();
    const legacySupervisor = readSession(LEGACY_SUPERVISOR_KEY);
    if (legacySupervisor && legacySupervisor.expiresAt > now) {
      return setStaffSession({
        ...legacySupervisor,
        role: "SUPERVISOR",
      });
    }

    if (legacySupervisor) {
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
    localStorage.removeItem(LEGACY_SUPERVISOR_KEY);
  } catch {
    // The current tab keeps the session in memory when storage is blocked.
  }
  return session;
}

export function clearStaffSession(): void {
  memorySession = null;
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LEGACY_SUPERVISOR_KEY);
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
