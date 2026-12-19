export interface StoredTicketAccess {
  tokenId: string;
  accessSecret: string;
  tokenCode: string;
  centerCode?: string;
}

export interface StoredRequestAccess {
  requestId: string;
  requestCode: string;
  accessSecret: string;
  centerCode?: string;
}

const TICKET_ACCESS_KEY = "yeroomind-ticket";
const REQUEST_ACCESS_KEY = "yeroomind-request";
const CHECKLIST_PREFIX = "yeroomind-checklist:";

function isStoredTicketAccess(value: unknown): value is StoredTicketAccess {
  if (!value || typeof value !== "object") return false;
  const ticket = value as Partial<StoredTicketAccess>;
  return (
    typeof ticket.tokenId === "string" &&
    ticket.tokenId.length > 0 &&
    typeof ticket.accessSecret === "string" &&
    ticket.accessSecret.length > 0 &&
    typeof ticket.tokenCode === "string" &&
    ticket.tokenCode.length > 0 &&
    (ticket.centerCode === undefined || typeof ticket.centerCode === "string")
  );
}

export function readStoredTicketAccess(): StoredTicketAccess | null {
  try {
    const currentValue = sessionStorage.getItem(TICKET_ACCESS_KEY);
    if (currentValue) {
      const parsed: unknown = JSON.parse(currentValue);
      if (isStoredTicketAccess(parsed)) {
        try {
          localStorage.removeItem(TICKET_ACCESS_KEY);
        } catch {
          // Session-scoped ticket access remains usable if local storage is blocked.
        }
        return parsed;
      }
      sessionStorage.removeItem(TICKET_ACCESS_KEY);
      localStorage.removeItem(TICKET_ACCESS_KEY);
      return null;
    }

    // Move tickets saved by older builds out of persistent local storage.
    const legacyValue = localStorage.getItem(TICKET_ACCESS_KEY);
    if (!legacyValue) return null;
    const legacyTicket: unknown = JSON.parse(legacyValue);
    if (!isStoredTicketAccess(legacyTicket)) {
      localStorage.removeItem(TICKET_ACCESS_KEY);
      return null;
    }

    sessionStorage.setItem(TICKET_ACCESS_KEY, legacyValue);
    try {
      localStorage.removeItem(TICKET_ACCESS_KEY);
    } catch {
      // Keep the migrated session value even if legacy cleanup is unavailable.
    }
    return legacyTicket;
  } catch {
    return null;
  }
}

export function saveStoredTicketAccess(ticket: StoredTicketAccess): void {
  sessionStorage.setItem(TICKET_ACCESS_KEY, JSON.stringify(ticket));
  try {
    localStorage.removeItem(TICKET_ACCESS_KEY);
  } catch {
    // The active tab can still use its session-scoped ticket.
  }
}

export function clearStoredTicketAccess(): void {
  try {
    sessionStorage.removeItem(TICKET_ACCESS_KEY);
  } catch {
    // Clearing the remaining browser storage is still useful if blocked.
  }

  try {
    localStorage.removeItem(TICKET_ACCESS_KEY);
  } catch {
    // Storage may be disabled by the browser or privacy settings.
  }
}

function isStoredRequestAccess(value: unknown): value is StoredRequestAccess {
  if (!value || typeof value !== "object") return false;
  const req = value as Partial<StoredRequestAccess>;
  return (
    typeof req.requestId === "string" &&
    req.requestId.length > 0 &&
    typeof req.requestCode === "string" &&
    req.requestCode.length > 0 &&
    typeof req.accessSecret === "string" &&
    req.accessSecret.length > 0 &&
    (req.centerCode === undefined || typeof req.centerCode === "string")
  );
}

export function readStoredRequestAccess(): StoredRequestAccess | null {
  try {
    const raw = sessionStorage.getItem(REQUEST_ACCESS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isStoredRequestAccess(parsed)) return parsed;
    sessionStorage.removeItem(REQUEST_ACCESS_KEY);
    return null;
  } catch {
    return null;
  }
}

export function saveStoredRequestAccess(request: StoredRequestAccess): void {
  sessionStorage.setItem(REQUEST_ACCESS_KEY, JSON.stringify(request));
}

export function clearStoredRequestAccess(): void {
  try {
    sessionStorage.removeItem(REQUEST_ACCESS_KEY);
  } catch {
    // Storage may be disabled by the browser or privacy settings.
  }
}

export function readStoredChecklist(tokenId: string): Record<string, boolean> {
  if (!tokenId) return {};
  try {
    const raw = sessionStorage.getItem(`${CHECKLIST_PREFIX}${tokenId}`);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "boolean") result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
}

export function saveStoredChecklist(
  tokenId: string,
  state: Record<string, boolean>,
): void {
  if (!tokenId) return;
  try {
    sessionStorage.setItem(`${CHECKLIST_PREFIX}${tokenId}`, JSON.stringify(state));
  } catch {
    // Checklist persistence is optional if session storage is unavailable.
  }
}
