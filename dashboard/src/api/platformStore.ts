import type {
  CreateOfficeManagerRequest,
  StaffUser,
} from "../types/auth";
import type { CreateOfficeRequest, Office } from "../types/center";

const STORE_KEY = "yeroomind-platform-store-v1";

interface StoredAccount extends StaffUser {
  password: string;
}

interface PlatformStoreState {
  offices: Office[];
  accounts: StoredAccount[];
}

function createInitialState(): PlatformStoreState {
  const now = new Date().toISOString();
  return {
    offices: [
      {
        id: "office-jm-nid-01",
        name: "Jimma National ID Center",
        code: "JM-NID-01",
        location: "Jimma, Oromia",
        timezone: "Africa/Addis_Ababa",
        isOpen: true,
        isActive: true,
        createdAt: now,
      },
    ],
    accounts: [
      {
        id: "user-super-admin",
        name: "YerooMind Platform Admin",
        email: "admin@yeroomind.gov.et",
        password: "Admin@123",
        role: "SUPER_ADMIN",
        officeId: null,
        isActive: true,
        createdAt: now,
      },
      {
        id: "user-jm-manager",
        name: "Dawit Bekele",
        email: "manager@yeroomind.gov.et",
        password: "Manager@123",
        role: "OFFICE_MANAGER",
        officeId: "office-jm-nid-01",
        isActive: true,
        createdAt: now,
      },
      {
        id: "user-jm-supervisor",
        name: "Meron Tadesse",
        email: "supervisor@yeroomind.gov.et",
        password: "Supervisor@123",
        role: "SUPERVISOR",
        officeId: "office-jm-nid-01",
        isActive: true,
        createdAt: now,
      },
      {
        id: "user-jm-officer",
        name: "Abebe Bikila",
        email: "officer@yeroomind.gov.et",
        password: "Officer@123",
        role: "BOOTH_OFFICER",
        officeId: "office-jm-nid-01",
        isActive: true,
        createdAt: now,
      },
    ],
  };
}

function loadState(): PlatformStoreState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformStoreState>;
      if (Array.isArray(parsed.offices) && Array.isArray(parsed.accounts)) {
        return {
          offices: parsed.offices,
          accounts: parsed.accounts,
        };
      }
    }
  } catch {
    // Fall back to seeded initial state when storage is unavailable or corrupt.
  }
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

function saveState(state: PlatformStoreState): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode failures.
  }
}

function toPublicUser(account: StoredAccount): StaffUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    officeId: account.officeId,
    isActive: account.isActive,
    createdAt: account.createdAt,
  };
}

function apiFailure(status: number, code: string, message: string): never {
  throw { status, code, message };
}

export function authenticateMockAccount(
  email: string,
  password: string,
): StaffUser {
  const normalizedEmail = email.trim().toLowerCase();
  const state = loadState();
  const account = state.accounts.find(
    (item) => item.email.toLowerCase() === normalizedEmail,
  );

  if (!account || account.password !== password) {
    apiFailure(401, "UNAUTHORIZED", "Invalid email or password.");
  }

  if (!account.isActive) {
    apiFailure(
      403,
      "FORBIDDEN",
      "This account has been deactivated. Contact your administrator.",
    );
  }

  if (account.officeId) {
    const office = state.offices.find((o) => o.id === account.officeId);
    if (office && !office.isActive) {
      apiFailure(
        403,
        "FORBIDDEN",
        "Your assigned office is currently inactive.",
      );
    }
  }

  return toPublicUser(account);
}

export function getMockPlatformOverview(): {
  offices: Office[];
  managers: StaffUser[];
  totalStaffCount: number;
} {
  const state = loadState();
  return {
    offices: [...state.offices].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    managers: state.accounts
      .filter((a) => a.role === "OFFICE_MANAGER")
      .map(toPublicUser)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    totalStaffCount: state.accounts.filter((a) => a.role !== "SUPER_ADMIN")
      .length,
  };
}

export function createMockOffice(input: CreateOfficeRequest): Office {
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  const location = input.location.trim();
  const timezone = input.timezone.trim() || "Africa/Addis_Ababa";

  if (name.length < 3) {
    apiFailure(400, "REQUEST_FAILED", "Office name must be at least 3 characters.");
  }
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) {
    apiFailure(
      400,
      "REQUEST_FAILED",
      "Office code must be 3–20 uppercase letters, numbers, or hyphens (e.g. AA-NID-02).",
    );
  }
  if (location.length < 2) {
    apiFailure(400, "REQUEST_FAILED", "Location is required.");
  }

  const state = loadState();
  if (state.offices.some((o) => o.code.toUpperCase() === code)) {
    apiFailure(
      409,
      "REQUEST_FAILED",
      `An office with code "${code}" already exists.`,
    );
  }

  const office: Office = {
    id: `office-${crypto.randomUUID().slice(0, 8)}`,
    name,
    code,
    location,
    timezone,
    isOpen: false,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  state.offices.push(office);
  saveState(state);
  return office;
}

export function setMockOfficeActive(
  officeId: string,
  isActive: boolean,
): Office {
  const state = loadState();
  const office = state.offices.find((o) => o.id === officeId);
  if (!office) {
    apiFailure(404, "CENTER_NOT_FOUND", "Office not found.");
  }
  office.isActive = isActive;
  if (!isActive) office.isOpen = false;
  saveState(state);
  return office;
}

export function createMockOfficeManager(
  input: CreateOfficeManagerRequest,
): StaffUser {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (name.length < 2) {
    apiFailure(400, "REQUEST_FAILED", "Manager full name is required.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    apiFailure(400, "REQUEST_FAILED", "Enter a valid email address.");
  }
  if (password.length < 6) {
    apiFailure(
      400,
      "REQUEST_FAILED",
      "Initial password must be at least 6 characters.",
    );
  }

  const state = loadState();
  const office = state.offices.find((o) => o.id === input.officeId);
  if (!office) {
    apiFailure(404, "CENTER_NOT_FOUND", "Selected office was not found.");
  }

  if (state.accounts.some((a) => a.email.toLowerCase() === email)) {
    apiFailure(
      409,
      "REQUEST_FAILED",
      `An account with email "${email}" already exists.`,
    );
  }

  const account: StoredAccount = {
    id: `user-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    password,
    role: "OFFICE_MANAGER",
    officeId: office.id,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  state.accounts.push(account);
  saveState(state);
  return toPublicUser(account);
}

export function setMockUserActive(userId: string, isActive: boolean): StaffUser {
  const state = loadState();
  const account = state.accounts.find((a) => a.id === userId);
  if (!account || account.role === "SUPER_ADMIN") {
    apiFailure(404, "REQUEST_FAILED", "User account not found.");
  }
  account.isActive = isActive;
  saveState(state);
  return toPublicUser(account);
}

export function resetMockUserPassword(
  userId: string,
  newPassword: string,
): StaffUser {
  if (newPassword.length < 6) {
    apiFailure(
      400,
      "REQUEST_FAILED",
      "New password must be at least 6 characters.",
    );
  }
  const state = loadState();
  const account = state.accounts.find((a) => a.id === userId);
  if (!account || account.role === "SUPER_ADMIN") {
    apiFailure(404, "REQUEST_FAILED", "User account not found.");
  }
  account.password = newPassword;
  saveState(state);
  return toPublicUser(account);
}
