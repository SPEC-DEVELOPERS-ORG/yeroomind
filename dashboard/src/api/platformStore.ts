import type {
  CreateOfficeManagerRequest,
  CreateOfficeStaffRequest,
  OfficeStaffRole,
  StaffRole,
  StaffUser,
} from "@shared/types/auth";
import type {
  Booth,
  BoothStatus,
  BoothUpdate,
  CreateBoothRequest,
} from "@shared/types/booth";
import type { CreateOfficeRequest, Office } from "@shared/types/center";
import type {
  CreateServiceRequest,
  Service,
  ServiceStatus,
  ServiceUpdate,
} from "@shared/types/service";

const STORE_KEY = "yeroomind-platform-store-v1";

interface StoredAccount extends StaffUser {
  password: string;
}

interface PlatformStoreState {
  offices: Office[];
  accounts: StoredAccount[];
  services: Service[];
  booths: Booth[];
}

export const SERVICE_TEMPLATES: readonly CreateServiceRequest[] = [
  {
    name: "New Biometric Enrollment",
    prefix: "NID",
    requiredDocs: ["Existing ID", "Birth certificate", "Residency proof"],
    dailyCap: 200,
    defaultDurationMins: 8,
    status: "OPEN",
  },
  {
    name: "Printed ID Card Pickup",
    prefix: "PKP",
    requiredDocs: ["Claim slip", "Kebele ID"],
    dailyCap: 200,
    defaultDurationMins: 5,
    status: "OPEN",
  },
  {
    name: "Demographic Update / Correction",
    prefix: "UPD",
    requiredDocs: ["Existing ID", "Birth certificate"],
    dailyCap: 150,
    defaultDurationMins: 8,
    status: "OPEN",
  },
  {
    name: "Card Re-Issuance / Lost ID",
    prefix: "REP",
    requiredDocs: ["Lost ID report", "Existing ID"],
    dailyCap: 100,
    defaultDurationMins: 8,
    status: "PAUSED",
  },
  {
    name: "Priority / Assisted Track",
    prefix: "PRI",
    requiredDocs: ["Priority eligibility document"],
    dailyCap: 50,
    defaultDurationMins: 8,
    status: "OPEN",
  },
];

function createDefaultServicesForOffice(officeId: string): Service[] {
  return SERVICE_TEMPLATES.map((template) => ({
    id: `service-${officeId}-${template.prefix.toLowerCase()}`,
    centerId: officeId,
    name: template.name,
    prefix: template.prefix,
    requiredDocs: [...template.requiredDocs],
    dailyCap: template.dailyCap,
    defaultDurationMins: template.defaultDurationMins,
    status: template.status ?? "OPEN",
  }));
}

function createDefaultBoothsForOffice(officeId: string): Booth[] {
  return [
    {
      id: `booth-${officeId}-01`,
      centerId: officeId,
      serviceId: `service-${officeId}-nid`,
      boothNumber: 1,
      label: "Booth 01",
      assignedOfficerId: "user-jm-officer",
      status: "ACTIVE",
    },
    {
      id: `booth-${officeId}-02`,
      centerId: officeId,
      serviceId: `service-${officeId}-nid`,
      boothNumber: 2,
      label: "Booth 02",
      assignedOfficerId: null,
      status: "PAUSED",
    },
    {
      id: `booth-${officeId}-03`,
      centerId: officeId,
      serviceId: `service-${officeId}-pkp`,
      boothNumber: 3,
      label: "Pickup Desk 1",
      assignedOfficerId: null,
      status: "ACTIVE",
    },
    {
      id: `booth-${officeId}-04`,
      centerId: officeId,
      serviceId: `service-${officeId}-upd`,
      boothNumber: 4,
      label: "Desk 4",
      assignedOfficerId: null,
      status: "ACTIVE",
    },
  ];
}

function createInitialState(): PlatformStoreState {
  const now = new Date().toISOString();
  const defaultOfficeId = "office-jm-nid-01";
  return {
    offices: [
      {
        id: defaultOfficeId,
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
        officeId: defaultOfficeId,
        isActive: true,
        createdAt: now,
      },
      {
        id: "user-jm-supervisor",
        name: "Meron Tadesse",
        email: "supervisor@yeroomind.gov.et",
        password: "Supervisor@123",
        role: "SUPERVISOR",
        officeId: defaultOfficeId,
        isActive: true,
        createdAt: now,
      },
      {
        id: "user-jm-officer",
        name: "Abebe Bikila",
        email: "officer@yeroomind.gov.et",
        password: "Officer@123",
        role: "BOOTH_OFFICER",
        officeId: defaultOfficeId,
        isActive: true,
        createdAt: now,
      },
    ],
    services: createDefaultServicesForOffice(defaultOfficeId),
    booths: createDefaultBoothsForOffice(defaultOfficeId),
  };
}

function loadState(): PlatformStoreState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformStoreState>;
      if (Array.isArray(parsed.offices) && Array.isArray(parsed.accounts)) {
        const hasServices = Array.isArray(parsed.services);
        const hasBooths = Array.isArray(parsed.booths);
        const state: PlatformStoreState = {
          offices: parsed.offices,
          accounts: parsed.accounts,
          services: hasServices
            ? parsed.services!
            : createDefaultServicesForOffice("office-jm-nid-01"),
          booths: hasBooths
            ? parsed.booths!
            : createDefaultBoothsForOffice("office-jm-nid-01"),
        };
        if (!hasServices || !hasBooths) {
          saveState(state);
        }
        return state;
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

const OFFICE_STAFF_ROLES = new Set<StaffRole>(["SUPERVISOR", "BOOTH_OFFICER"]);

function isOfficeStaffRole(role: StaffRole): role is OfficeStaffRole {
  return OFFICE_STAFF_ROLES.has(role);
}

function findOffice(state: PlatformStoreState, officeId: string): Office {
  const office = state.offices.find((item) => item.id === officeId);
  if (!office) {
    apiFailure(404, "CENTER_NOT_FOUND", "Selected office was not found.");
  }
  return office;
}

function createAccount(
  state: PlatformStoreState,
  input: {
    officeId: string;
    name: string;
    email: string;
    password: string;
    role: Extract<StaffRole, "OFFICE_MANAGER" | "SUPERVISOR" | "BOOTH_OFFICER">;
  },
): StaffUser {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (name.length < 2) {
    apiFailure(400, "REQUEST_FAILED", "Full name is required.");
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

  const office = findOffice(state, input.officeId);

  if (state.accounts.some((account) => account.email.toLowerCase() === email)) {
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
    role: input.role,
    officeId: office.id,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  state.accounts.push(account);
  saveState(state);
  return toPublicUser(account);
}

function findManagedAccount(
  state: PlatformStoreState,
  userId: string,
  scopedOfficeId?: string,
): StoredAccount {
  const account = state.accounts.find((item) => item.id === userId);
  if (!account || account.role === "SUPER_ADMIN") {
    apiFailure(404, "REQUEST_FAILED", "User account not found.");
  }
  if (scopedOfficeId !== undefined) {
    if (account.officeId !== scopedOfficeId || !isOfficeStaffRole(account.role)) {
      apiFailure(
        403,
        "FORBIDDEN",
        "You can only manage Supervisors and Booth Officers in your assigned office.",
      );
    }
  }
  return account;
}

export function createMockOfficeManager(
  input: CreateOfficeManagerRequest,
): StaffUser {
  const state = loadState();
  return createAccount(state, {
    officeId: input.officeId,
    name: input.name,
    email: input.email,
    password: input.password,
    role: "OFFICE_MANAGER",
  });
}

export function setMockUserActive(userId: string, isActive: boolean): StaffUser {
  const state = loadState();
  const account = findManagedAccount(state, userId);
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
  const account = findManagedAccount(state, userId);
  account.password = newPassword;
  saveState(state);
  return toPublicUser(account);
}

/**
 * Office-scoped staff management for Office Managers.
 * Restricted strictly to SUPERVISOR and BOOTH_OFFICER accounts in `officeId`.
 */
export function getMockOffice(officeId: string): Office {
  const state = loadState();
  return { ...findOffice(state, officeId) };
}

export function listMockOfficeStaff(officeId: string): StaffUser[] {
  const state = loadState();
  findOffice(state, officeId);
  return state.accounts
    .filter(
      (account) =>
        account.officeId === officeId && isOfficeStaffRole(account.role),
    )
    .map(toPublicUser)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createMockOfficeStaff(
  officeId: string,
  input: CreateOfficeStaffRequest,
): StaffUser {
  if (!isOfficeStaffRole(input.role)) {
    apiFailure(
      403,
      "FORBIDDEN",
      "Office Managers can only create Supervisor or Booth Officer accounts.",
    );
  }
  const state = loadState();
  return createAccount(state, {
    officeId,
    name: input.name,
    email: input.email,
    password: input.password,
    role: input.role,
  });
}

export function setMockOfficeStaffActive(
  officeId: string,
  userId: string,
  isActive: boolean,
): StaffUser {
  const state = loadState();
  const account = findManagedAccount(state, userId, officeId);
  account.isActive = isActive;
  if (!isActive) {
    for (const booth of state.booths) {
      if (booth.centerId === officeId && booth.assignedOfficerId === userId) {
        booth.assignedOfficerId = null;
      }
    }
  }
  saveState(state);
  return toPublicUser(account);
}

export function resetMockOfficeStaffPassword(
  officeId: string,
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
  const account = findManagedAccount(state, userId, officeId);
  account.password = newPassword;
  saveState(state);
  return toPublicUser(account);
}

const SERVICE_STATUSES = new Set<ServiceStatus>(["OPEN", "PAUSED", "CLOSED"]);

function cloneService(service: Service): Service {
  return { ...service, requiredDocs: [...service.requiredDocs] };
}

function normalizeServiceFields(
  state: PlatformStoreState,
  officeId: string,
  fields: {
    name?: string;
    prefix?: string;
    dailyCap?: number;
    defaultDurationMins?: number;
    requiredDocs?: string[];
    status?: ServiceStatus;
  },
  excludeServiceId?: string,
): Partial<Service> {
  const normalized: Partial<Service> = {};

  if (fields.name !== undefined) {
    const name = fields.name.trim();
    if (name.length < 2) {
      apiFailure(400, "REQUEST_FAILED", "Service name must be at least 2 characters.");
    }
    normalized.name = name;
  }

  if (fields.prefix !== undefined) {
    const prefix = fields.prefix.trim().toUpperCase();
    if (!/^[A-Z0-9]{1,6}$/.test(prefix)) {
      apiFailure(
        400,
        "REQUEST_FAILED",
        "Service prefix must be 1–6 uppercase letters or digits (e.g. PKP).",
      );
    }
    const duplicate = state.services.some(
      (item) =>
        item.centerId === officeId &&
        item.id !== excludeServiceId &&
        item.prefix.toUpperCase() === prefix,
    );
    if (duplicate) {
      apiFailure(
        409,
        "REQUEST_FAILED",
        `Another service in this office already uses prefix "${prefix}".`,
      );
    }
    normalized.prefix = prefix;
  }

  if (fields.dailyCap !== undefined) {
    if (!Number.isInteger(fields.dailyCap) || fields.dailyCap < 0) {
      apiFailure(
        400,
        "REQUEST_FAILED",
        "Daily cap must be a whole number of 0 or greater.",
      );
    }
    normalized.dailyCap = fields.dailyCap;
  }

  if (fields.defaultDurationMins !== undefined) {
    if (
      !Number.isFinite(fields.defaultDurationMins) ||
      fields.defaultDurationMins < 1
    ) {
      apiFailure(
        400,
        "REQUEST_FAILED",
        "Default duration must be at least 1 minute.",
      );
    }
    normalized.defaultDurationMins = fields.defaultDurationMins;
  }

  if (fields.requiredDocs !== undefined) {
    const docs = fields.requiredDocs.map((doc) => doc.trim()).filter(Boolean);
    if (docs.length === 0) {
      apiFailure(
        400,
        "REQUEST_FAILED",
        "List at least one required document or item.",
      );
    }
    normalized.requiredDocs = docs;
  }

  if (fields.status !== undefined) {
    if (!SERVICE_STATUSES.has(fields.status)) {
      apiFailure(400, "REQUEST_FAILED", "Invalid service status.");
    }
    normalized.status = fields.status;
  }

  return normalized;
}

/**
 * Office-scoped dynamic Service CRUD for Office Managers.
 */
export function listMockOfficeServices(officeId: string): Service[] {
  const state = loadState();
  findOffice(state, officeId);
  return state.services
    .filter((service) => service.centerId === officeId)
    .map(cloneService);
}

export function createMockOfficeService(
  officeId: string,
  input: CreateServiceRequest,
): Service {
  const state = loadState();
  findOffice(state, officeId);
  const validated = normalizeServiceFields(state, officeId, {
    name: input.name,
    prefix: input.prefix,
    dailyCap: input.dailyCap,
    defaultDurationMins: input.defaultDurationMins,
    requiredDocs: input.requiredDocs,
    status: input.status ?? "OPEN",
  });

  const service: Service = {
    id: `service-${officeId}-${crypto.randomUUID().slice(0, 6)}`,
    centerId: officeId,
    name: validated.name!,
    prefix: validated.prefix!,
    requiredDocs: validated.requiredDocs!,
    dailyCap: validated.dailyCap!,
    defaultDurationMins: validated.defaultDurationMins!,
    status: validated.status ?? "OPEN",
  };

  state.services.push(service);
  saveState(state);
  return cloneService(service);
}

export function updateMockOfficeService(
  officeId: string,
  serviceId: string,
  patch: ServiceUpdate,
): Service {
  const state = loadState();
  findOffice(state, officeId);
  const service = state.services.find((item) => item.id === serviceId);
  if (!service) {
    apiFailure(404, "SERVICE_NOT_FOUND", "Service not found.");
  }
  if (service.centerId !== officeId) {
    apiFailure(
      403,
      "FORBIDDEN",
      "You can only manage services belonging to your assigned office.",
    );
  }

  const validated = normalizeServiceFields(state, officeId, patch, service.id);
  Object.assign(service, validated);
  saveState(state);
  return cloneService(service);
}

export function setMockOfficeServiceStatus(
  officeId: string,
  serviceId: string,
  status: ServiceStatus,
): Service {
  return updateMockOfficeService(officeId, serviceId, { status });
}

const BOOTH_STATUSES = new Set<BoothStatus>(["ACTIVE", "PAUSED", "CLOSED"]);

function cloneBooth(booth: Booth): Booth {
  return { ...booth };
}

function nextBoothNumberForOffice(
  state: PlatformStoreState,
  officeId: string,
): number {
  const numbers = state.booths
    .filter((booth) => booth.centerId === officeId)
    .map((booth) => booth.boothNumber);
  return numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
}

function normalizeBoothFields(
  state: PlatformStoreState,
  officeId: string,
  fields: {
    label?: string;
    boothNumber?: number;
    serviceId?: string;
    assignedOfficerId?: string | null;
    status?: BoothStatus;
  },
  excludeBoothId?: string,
): Partial<Booth> {
  const normalized: Partial<Booth> = {};

  if (fields.label !== undefined) {
    const label = fields.label.trim();
    if (label.length < 2) {
      apiFailure(
        400,
        "REQUEST_FAILED",
        "Booth or desk name must be at least 2 characters (e.g. Booth 01, Pickup Desk 1).",
      );
    }
    normalized.label = label;
  }

  if (fields.boothNumber !== undefined) {
    if (!Number.isInteger(fields.boothNumber) || fields.boothNumber < 1) {
      apiFailure(
        400,
        "REQUEST_FAILED",
        "Booth number must be a whole number of 1 or greater.",
      );
    }
    const duplicateNumber = state.booths.some(
      (item) =>
        item.centerId === officeId &&
        item.id !== excludeBoothId &&
        item.boothNumber === fields.boothNumber,
    );
    if (duplicateNumber) {
      apiFailure(
        409,
        "REQUEST_FAILED",
        `Booth number ${fields.boothNumber} already exists in this office.`,
      );
    }
    normalized.boothNumber = fields.boothNumber;
  }

  if (fields.serviceId !== undefined) {
    const service = state.services.find((item) => item.id === fields.serviceId);
    if (!service) {
      apiFailure(404, "SERVICE_NOT_FOUND", "Selected service was not found.");
    }
    if (service.centerId !== officeId) {
      apiFailure(
        403,
        "FORBIDDEN",
        "Booths can only be linked to services in the same office.",
      );
    }
    normalized.serviceId = service.id;
  }

  if (fields.assignedOfficerId !== undefined) {
    if (fields.assignedOfficerId === null || fields.assignedOfficerId === "") {
      normalized.assignedOfficerId = null;
    } else {
      const officer = state.accounts.find(
        (item) => item.id === fields.assignedOfficerId,
      );
      if (!officer) {
        apiFailure(404, "REQUEST_FAILED", "Assigned officer was not found.");
      }
      if (
        officer.officeId !== officeId ||
        officer.role !== "BOOTH_OFFICER"
      ) {
        apiFailure(
          403,
          "FORBIDDEN",
          "Only Booth Officers belonging to this office can be assigned.",
        );
      }
      if (!officer.isActive) {
        apiFailure(
          400,
          "REQUEST_FAILED",
          "Suspended officers cannot be assigned to a booth.",
        );
      }
      normalized.assignedOfficerId = officer.id;
    }
  }

  if (fields.status !== undefined) {
    if (!BOOTH_STATUSES.has(fields.status)) {
      apiFailure(400, "REQUEST_FAILED", "Invalid booth status.");
    }
    normalized.status = fields.status;
  }

  return normalized;
}

/**
 * Office-scoped physical Booth / Desk CRUD for Office Managers.
 */
export function listMockOfficeBooths(officeId: string): Booth[] {
  const state = loadState();
  findOffice(state, officeId);
  return state.booths
    .filter((booth) => booth.centerId === officeId)
    .map(cloneBooth)
    .sort((a, b) => a.boothNumber - b.boothNumber);
}

export function createMockOfficeBooth(
  officeId: string,
  input: CreateBoothRequest,
): Booth {
  const state = loadState();
  findOffice(state, officeId);
  const boothNumber =
    input.boothNumber ?? nextBoothNumberForOffice(state, officeId);
  const validated = normalizeBoothFields(state, officeId, {
    label: input.label,
    boothNumber,
    serviceId: input.serviceId,
    assignedOfficerId: input.assignedOfficerId ?? null,
    status: input.status ?? "ACTIVE",
  });

  const booth: Booth = {
    id: `booth-${officeId}-${crypto.randomUUID().slice(0, 6)}`,
    centerId: officeId,
    serviceId: validated.serviceId!,
    boothNumber: validated.boothNumber!,
    label: validated.label,
    assignedOfficerId: validated.assignedOfficerId ?? null,
    status: validated.status ?? "ACTIVE",
  };

  state.booths.push(booth);
  saveState(state);
  return cloneBooth(booth);
}

export function updateMockOfficeBooth(
  officeId: string,
  boothId: string,
  patch: BoothUpdate,
): Booth {
  const state = loadState();
  findOffice(state, officeId);
  const booth = state.booths.find((item) => item.id === boothId);
  if (!booth) {
    apiFailure(404, "BOOTH_NOT_FOUND", "Booth not found.");
  }
  if (booth.centerId !== officeId) {
    apiFailure(
      403,
      "FORBIDDEN",
      "You can only manage booths belonging to your assigned office.",
    );
  }

  const validated = normalizeBoothFields(state, officeId, patch, booth.id);
  Object.assign(booth, validated);
  saveState(state);
  return cloneBooth(booth);
}

export function setMockOfficeBoothStatus(
  officeId: string,
  boothId: string,
  status: BoothStatus,
): Booth {
  return updateMockOfficeBooth(officeId, boothId, { status });
}

export function getMockOfficeManagerOverview(officeId: string): {
  office: Office;
  staff: StaffUser[];
  services: Service[];
  booths: Booth[];
} {
  return {
    office: getMockOffice(officeId),
    staff: listMockOfficeStaff(officeId),
    services: listMockOfficeServices(officeId),
    booths: listMockOfficeBooths(officeId),
  };
}
