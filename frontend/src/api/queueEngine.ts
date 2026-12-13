import type {
  Booth,
  BoothStatus,
  Center,
  CenterAnnouncement,
  DailyStats,
  JoinRequest,
  JoinResponse,
  PublicQueueData,
  PublicServiceBoard,
  QueueAutomationConfig,
  QueueCall,
  QueueEvent,
  QueueEventType,
  Service,
  ServiceQueueSummary,
  ServiceStatus,
  ServiceUpdate,
  SupervisorData,
  SupervisorTokenAction,
  Token,
  TokenStatus,
} from "../types";
import { ACTIVE_TOKEN_STATUSES } from "../types/ticket";
import { isValidPhoneNumber } from "../utils/validation";

const STORAGE_KEY = "yeroomind-queue-state-v2";
const LEASE_KEY = "yeroomind-queue-automation-lease";
const CHANGE_EVENT = "yeroomind:queue-changed";
const MOCK_MODE = import.meta.env.VITE_MOCK_API === "true";
const EVENT_LIMIT = 150;

interface EngineState {
  version: number;
  center: Center;
  centers: Center[];
  services: Service[];
  booths: Booth[];
  tokens: Token[];
  events: QueueEvent[];
  config: QueueAutomationConfig;
  nextSequence: Record<string, number>;
  accessSecrets: Record<string, string>;
}

let cachedState: EngineState | null = null;
let cachedRaw: string | null = null;
let eventCounter = 0;

const ACTIVE = new Set<TokenStatus>(ACTIVE_TOKEN_STATUSES);

function isActive(status: TokenStatus): boolean {
  return ACTIVE.has(status);
}

function isOpenCitizenTicket(status: TokenStatus): boolean {
  return status === "WAITING" || isActive(status);
}

function randomSecret(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function toLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function atToday(hours: number, minutes: number): string {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

function minutesBetween(from: string | null, to: string | null): number | null {
  if (!from || !to) return null;
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return (end - start) / 60_000;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function addEvent(
  state: EngineState,
  type: QueueEventType,
  actor: QueueEvent["actor"],
  token?: Token | null,
  boothNumber: number | null = null,
  serviceId: string | null = null,
): void {
  eventCounter += 1;
  const event: QueueEvent = {
    id: `${Date.now().toString(36)}-${eventCounter}`,
    at: new Date().toISOString(),
    type,
    actor,
    serviceId: serviceId ?? token?.serviceId ?? null,
    tokenCode: token?.tokenCode ?? null,
    boothNumber,
  };
  state.events.unshift(event);
  if (state.events.length > EVENT_LIMIT) state.events.length = EVENT_LIMIT;
}

function createHistoryToken(
  serviceId: string,
  sequenceNum: number,
  prefix: string,
  status: TokenStatus,
  joinedHour: number,
  joinedMinute: number,
  waitMinutes: number,
  captureMinutes: number,
): Token {
  const joinedAt = atToday(joinedHour, joinedMinute);
  const calledAt =
    status === "WAITING"
      ? null
      : new Date(Date.parse(joinedAt) + waitMinutes * 60_000).toISOString();
  const startedAt = calledAt
    ? new Date(Date.parse(calledAt) + 2 * 60_000).toISOString()
    : null;
  const completedAt =
    status === "COMPLETED" && startedAt
      ? new Date(Date.parse(startedAt) + captureMinutes * 60_000).toISOString()
      : null;
  const padded = String(sequenceNum).padStart(3, "0");
  return {
    id: `token-${prefix.toLowerCase()}-${padded}`,
    serviceId,
    serviceDate: toLocalDateKey(),
    sequenceNum,
    tokenCode: `${prefix}-${padded}`,
    boothId: null,
    boothNumber: null,
    status,
    applicantsAhead: 0,
    ewtMinutes: 0,
    recallCount: 0,
    rescheduledCount: 0,
    joinedAt,
    calledAt,
    startedAt: status === "COMPLETED" ? startedAt : null,
    completedAt,
    applicantName: "Demo applicant",
    phoneLast4: "0000",
  };
}

function createInitialState(): EngineState {
  const center: Center = {
    id: "center-jm-nid-01",
    name: "Jimma National ID Enrollment Center",
    code: "JM-NID-01",
    city: "Jimma",
    timezone: "Africa/Addis_Ababa",
    isOpen: true,
    announcement: {
      id: "ann-initial-jm",
      message:
        "Please bring original physical documents. Biometric capture takes approximately 8 minutes per applicant.",
      updatedAt: atToday(8, 0),
    },
  };

  const centers: Center[] = [
    center,
    {
      id: "center-aa-nid-02",
      name: "Addis Ababa Bole Enrollment Center",
      code: "AA-NID-02",
      city: "Addis Ababa",
      timezone: "Africa/Addis_Ababa",
      isOpen: true,
    },
    {
      id: "center-ad-nid-01",
      name: "Adama Regional Enrollment Center",
      code: "AD-NID-01",
      city: "Adama",
      timezone: "Africa/Addis_Ababa",
      isOpen: true,
    },
  ];

  const services: Service[] = [
    {
      id: "service-nid",
      centerId: center.id,
      name: "New Biometric Enrollment",
      prefix: "NID",
      requiredDocs: ["Existing ID", "Birth certificate", "Residency proof"],
      dailyCap: 200,
      defaultDurationMins: 8,
      status: "OPEN",
    },
    {
      id: "service-upd",
      centerId: center.id,
      name: "Demographic Update / Correction",
      prefix: "UPD",
      requiredDocs: ["Existing ID", "Birth certificate"],
      dailyCap: 150,
      defaultDurationMins: 8,
      status: "OPEN",
    },
    {
      id: "service-rep",
      centerId: center.id,
      name: "Card Re-Issuance / Lost ID",
      prefix: "REP",
      requiredDocs: ["Lost ID report", "Existing ID"],
      dailyCap: 100,
      defaultDurationMins: 8,
      status: "PAUSED",
    },
    {
      id: "service-pri",
      centerId: center.id,
      name: "Priority / Assisted Track",
      prefix: "PRI",
      requiredDocs: ["Priority eligibility document"],
      dailyCap: 50,
      defaultDurationMins: 8,
      status: "OPEN",
    },
    {
      id: "service-aa-nid",
      centerId: "center-aa-nid-02",
      name: "New Biometric Enrollment",
      prefix: "AA",
      requiredDocs: ["Existing ID", "Birth certificate", "Residency proof"],
      dailyCap: 350,
      defaultDurationMins: 7,
      status: "OPEN",
    },
    {
      id: "service-ad-nid",
      centerId: "center-ad-nid-01",
      name: "New Biometric Enrollment",
      prefix: "AD",
      requiredDocs: ["Existing ID", "Birth certificate", "Residency proof"],
      dailyCap: 180,
      defaultDurationMins: 8,
      status: "OPEN",
    },
  ];

  const booths: Booth[] = [
    {
      id: "booth-01",
      centerId: center.id,
      serviceId: "service-nid",
      boothNumber: 1,
      status: "ACTIVE",
    },
    {
      id: "booth-02",
      centerId: center.id,
      serviceId: "service-nid",
      boothNumber: 2,
      status: "PAUSED",
    },
    {
      id: "booth-03",
      centerId: center.id,
      serviceId: "service-upd",
      boothNumber: 3,
      status: "ACTIVE",
    },
    {
      id: "booth-04",
      centerId: center.id,
      serviceId: "service-pri",
      boothNumber: 4,
      status: "ACTIVE",
    },
    {
      id: "booth-05",
      centerId: "center-aa-nid-02",
      serviceId: "service-aa-nid",
      boothNumber: 1,
      status: "ACTIVE",
    },
    {
      id: "booth-06",
      centerId: "center-aa-nid-02",
      serviceId: "service-aa-nid",
      boothNumber: 2,
      status: "ACTIVE",
    },
    {
      id: "booth-07",
      centerId: "center-ad-nid-01",
      serviceId: "service-ad-nid",
      boothNumber: 1,
      status: "ACTIVE",
    },
  ];

  const tokens: Token[] = [];
  for (let sequence = 1; sequence <= 14; sequence += 1) {
    tokens.push(
      createHistoryToken(
        "service-nid",
        sequence,
        "NID",
        "COMPLETED",
        8,
        4 + sequence * 3,
        12 + (sequence % 5) * 2,
        6 + (sequence % 4),
      ),
    );
  }
  tokens.push(
    createHistoryToken("service-nid", 21, "NID", "NO_SHOW", 9, 10, 18, 0),
    createHistoryToken("service-nid", 22, "NID", "NO_SHOW", 9, 26, 15, 0),
  );

  const waitingSamples: Array<[string, string, number, number, number, TokenStatus]> = [
    ["service-nid", "NID", 40, 9, 44, "WAITING"],
    ["service-nid", "NID", 41, 9, 48, "WAITING"],
    ["service-upd", "UPD", 18, 9, 36, "WAITING"],
    ["service-rep", "REP", 8, 9, 20, "DEFERRED_DOCS"],
    ["service-rep", "REP", 9, 9, 52, "WAITING"],
    ["service-pri", "PRI", 4, 9, 58, "WAITING"],
    ["service-aa-nid", "AA", 104, 9, 40, "WAITING"],
    ["service-aa-nid", "AA", 105, 9, 45, "WAITING"],
    ["service-ad-nid", "AD", 12, 9, 42, "WAITING"],
  ];
  for (const [serviceId, prefix, sequence, hour, minute, status] of waitingSamples) {
    const token = createHistoryToken(
      serviceId,
      sequence,
      prefix,
      status,
      hour,
      minute,
      0,
      0,
    );
    token.status = status;
    token.calledAt = null;
    token.startedAt = null;
    token.completedAt = null;
    tokens.push(token);
  }

  const state: EngineState = {
    version: 1,
    center,
    centers,
    services,
    booths,
    tokens,
    events: [],
    config: {
      autoCallEnabled: true,
      responseTimeoutSeconds: 120,
      recallLimit: 3,
    },
    nextSequence: {
      "service-nid": 42,
      "service-upd": 19,
      "service-rep": 10,
      "service-pri": 5,
      "service-aa-nid": 106,
      "service-ad-nid": 13,
    },
    accessSecrets: {},
  };

  reconcile(state, Date.now());
  return state;
}

function isEngineState(value: unknown): value is EngineState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<EngineState>;
  return (
    typeof state.version === "number" &&
    Array.isArray(state.services) &&
    Array.isArray(state.booths) &&
    Array.isArray(state.tokens) &&
    Array.isArray(state.events) &&
    typeof state.config === "object" &&
    state.config !== null &&
    typeof state.nextSequence === "object" &&
    state.nextSequence !== null &&
    typeof state.accessSecrets === "object" &&
    state.accessSecrets !== null
  );
}

function loadState(): EngineState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      if (raw === cachedRaw && cachedState) return cachedState;
      const parsed: unknown = JSON.parse(raw);
      if (isEngineState(parsed)) {
        if (!Array.isArray(parsed.centers)) {
          parsed.centers = [parsed.center];
        }
        cachedRaw = raw;
        cachedState = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through to the in-memory copy when browser storage is unavailable.
  }

  if (cachedState) return cachedState;

  const initial = createInitialState();
  const serialized = JSON.stringify(initial);
  cachedState = initial;
  cachedRaw = serialized;
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // The in-memory state still drives the current tab.
  }
  return initial;
}

function readStoredVersion(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && "version" in parsed) {
      const version = (parsed as { version?: unknown }).version;
      return typeof version === "number" ? version : null;
    }
  } catch {
    // A missing or unreadable snapshot is treated as no stored version.
  }
  return null;
}

function persist(state: EngineState, notify: boolean): void {
  const serialized = JSON.stringify(state);
  cachedState = state;
  cachedRaw = serialized;
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Cross-tab sync is unavailable, but the current tab remains functional.
  }
  if (notify && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: state.version }));
  }
}

function commit<T>(mutate: (state: EngineState) => T, forceWrite: boolean): T {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const before = loadState();
    const draft = structuredClone(before) as EngineState;
    const value = mutate(draft);
    const changed = reconcile(draft, Date.now()) || forceWrite;

    const storedVersion = readStoredVersion();
    if (storedVersion !== null && storedVersion !== before.version) {
      cachedState = null;
      cachedRaw = null;
      continue;
    }

    if (!changed) return value;

    draft.version = before.version + 1;
    persist(draft, true);
    return value;
  }

  const fallback = loadState();
  const beforeVersion = fallback.version;
  const draft = structuredClone(fallback) as EngineState;
  const value = mutate(draft);
  reconcile(draft, Date.now());
  draft.version = beforeVersion + 1;
  persist(draft, true);
  return value;
}

function serviceById(state: EngineState, serviceId: string): Service | undefined {
  return state.services.find((service) => service.id === serviceId);
}

function tokenByCode(state: EngineState, tokenCode: string): Token | undefined {
  return state.tokens.find((token) => token.tokenCode === tokenCode);
}

function occupiedBoothIds(state: EngineState): Set<string> {
  const occupied = new Set<string>();
  for (const token of state.tokens) {
    if (token.boothId && isActive(token.status)) occupied.add(token.boothId);
  }
  return occupied;
}

function freeBooths(state: EngineState, serviceId: string): Booth[] {
  const occupied = occupiedBoothIds(state);
  return state.booths
    .filter(
      (booth) =>
        booth.serviceId === serviceId &&
        booth.status === "ACTIVE" &&
        !occupied.has(booth.id),
    )
    .sort((left, right) => left.boothNumber - right.boothNumber);
}

function waitingTokens(state: EngineState, serviceId: string): Token[] {
  return state.tokens
    .filter((token) => token.serviceId === serviceId && token.status === "WAITING")
    .sort((left, right) => {
      const joined = Date.parse(left.joinedAt) - Date.parse(right.joinedAt);
      return joined !== 0 ? joined : left.sequenceNum - right.sequenceNum;
    });
}

function callToken(
  state: EngineState,
  token: Token,
  booth: Booth,
  actor: QueueEvent["actor"],
): void {
  token.status = "CALLED";
  token.boothId = booth.id;
  token.boothNumber = booth.boothNumber;
  token.calledAt = new Date().toISOString();
  token.startedAt = null;
  token.completedAt = null;
  token.recallCount = 0;
  token.applicantsAhead = 0;
  token.ewtMinutes = 0;
  addEvent(state, "TOKEN_CALLED", actor, token, booth.boothNumber);
}

function calculateEwtMinutes(
  serviceStatus: ServiceStatus,
  defaultDurationMins: number,
  activeBooths: number,
  applicantsAhead: number,
): number | "unavailable" {
  if (serviceStatus !== "OPEN" || activeBooths === 0) {
    return "unavailable";
  }
  return Math.max(
    0,
    Math.ceil((applicantsAhead * defaultDurationMins) / activeBooths),
  );
}

function reconcile(state: EngineState, now: number): boolean {
  let changed = false;
  const timeoutMs = state.config.responseTimeoutSeconds * 1_000;

  for (const token of state.tokens) {
    if (
      (token.status === "CALLED" || token.status === "RECALLED") &&
      token.calledAt &&
      now - Date.parse(token.calledAt) > timeoutMs
    ) {
      token.status = "NO_SHOW";
      token.boothId = null;
      token.boothNumber = null;
      addEvent(state, "TOKEN_NO_SHOW", "AUTOMATION", token);
      changed = true;
    }
  }

  if (state.config.autoCallEnabled) {
    for (const service of state.services) {
      if (service.status !== "OPEN") continue;
      const booths = freeBooths(state, service.id);
      if (booths.length === 0) continue;
      const waiting = waitingTokens(state, service.id);
      for (const booth of booths) {
        const token = waiting.shift();
        if (!token) break;
        callToken(state, token, booth, "AUTOMATION");
        changed = true;
      }
    }
  }

  for (const service of state.services) {
    const waiting = waitingTokens(state, service.id);
    const activeBooths = state.booths.filter(
      (booth) => booth.serviceId === service.id && booth.status === "ACTIVE",
    ).length;
    waiting.forEach((token, index) => {
      const ewt = calculateEwtMinutes(
        service.status,
        service.defaultDurationMins,
        activeBooths,
        index,
      );
      if (
        token.applicantsAhead !== index ||
        token.ewtMinutes !== ewt ||
        token.activeBooths !== activeBooths ||
        token.queueTotal !== waiting.length
      ) {
        token.applicantsAhead = index;
        token.ewtMinutes = ewt;
        token.activeBooths = activeBooths;
        token.queueTotal = waiting.length;
        token.serviceDurationMins = service.defaultDurationMins;
        changed = true;
      }
    });
  }

  return changed;
}

function buildCall(token: Token): QueueCall {
  return {
    tokenCode: token.tokenCode,
    boothNumber: token.boothNumber,
    status:
      token.status === "RECALLED" || token.status === "IN_SERVICE"
        ? token.status
        : "CALLED",
    at: token.calledAt ?? token.joinedAt,
    recallCount: token.recallCount,
  };
}

function centerServices(state: EngineState, centerId: string): Service[] {
  return state.services.filter((service) => service.centerId === centerId);
}

function buildQueues(state: EngineState): ServiceQueueSummary[] {
  return centerServices(state, state.center.id).map((service) => {
    const tokens = state.tokens.filter((token) => token.serviceId === service.id);
    const active = tokens
      .filter((token) => isActive(token.status))
      .sort((left, right) => Date.parse(left.calledAt ?? "") - Date.parse(right.calledAt ?? ""));
    const waiting = waitingTokens(state, service.id);
    return {
      serviceId: service.id,
      status: service.status,
      waitingCount: waiting.length,
      calledCount: tokens.filter((token) => token.status === "CALLED").length,
      inServiceCount: tokens.filter((token) => token.status === "IN_SERVICE").length,
      completedCount: tokens.filter((token) => token.status === "COMPLETED").length,
      noShowCount: tokens.filter((token) => token.status === "NO_SHOW").length,
      deferredCount: tokens.filter((token) => token.status === "DEFERRED_DOCS").length,
      activeBooths: state.booths.filter(
        (booth) => booth.serviceId === service.id && booth.status === "ACTIVE",
      ).length,
      ewtMinutes:
        service.status !== "OPEN" || waiting.length === 0
          ? service.status === "OPEN"
            ? 0
            : "unavailable"
          : waiting[0].ewtMinutes,
      current: active.map(buildCall),
      nextWaiting: waiting.slice(0, 5).map((token) => token.tokenCode),
    };
  });
}

function buildStats(state: EngineState): DailyStats {
  const today = toLocalDateKey();
  const centerServiceIds = new Set(
    centerServices(state, state.center.id).map((service) => service.id),
  );
  const tokens = state.tokens.filter(
    (token) =>
      token.serviceDate === today && centerServiceIds.has(token.serviceId),
  );
  const completed = tokens.filter((token) => token.status === "COMPLETED");
  const noShow = tokens.filter((token) => token.status === "NO_SHOW");
  const deferred = tokens.filter((token) => token.status === "DEFERRED_DOCS");

  const waits = tokens
    .map((token) => minutesBetween(token.joinedAt, token.calledAt))
    .filter((value): value is number => value !== null);
  const captures = completed
    .map((token) => minutesBetween(token.startedAt ?? token.calledAt, token.completedAt))
    .filter((value): value is number => value !== null);

  return {
    date: today,
    tokensIssued: tokens.length,
    completed: completed.length,
    noShowRate: tokens.length ? Math.round((noShow.length / tokens.length) * 100) : 0,
    missingDocsRate: tokens.length
      ? Math.round((deferred.length / tokens.length) * 100)
      : 0,
    averageWaitMinutes: average(waits),
    averageCaptureMinutes: average(captures),
  };
}

function buildRecentCalls(state: EngineState): QueueCall[] {
  return state.events
    .filter(
      (event) => event.type === "TOKEN_CALLED" || event.type === "TOKEN_RECALLED",
    )
    .slice(0, 10)
    .map((event) => {
      const token = event.tokenCode
        ? tokenByCode(state, event.tokenCode)
        : undefined;
      return {
        tokenCode: event.tokenCode ?? "",
        boothNumber: event.boothNumber,
        status:
          token && isActive(token.status)
            ? buildCall(token).status
            : "CALLED",
        at: event.at,
        recallCount: token?.recallCount ?? 0,
      };
    });
}

function invalidTransition(token: Token): never {
  throw {
    status: 409,
    code: "INVALID_TRANSITION",
    message: `The ticket ${token.tokenCode} cannot be changed from its current status.`,
  };
}

function enrichToken(state: EngineState, token: Token): Token {
  const service = serviceById(state, token.serviceId);
  const center = service
    ? state.centers.find((item) => item.id === service.centerId)
    : state.center;
  const activeBooths = service
    ? state.booths.filter(
        (booth) => booth.serviceId === service.id && booth.status === "ACTIVE",
      ).length
    : 0;
  const queueTotal = service ? waitingTokens(state, service.id).length : 0;

  return {
    ...token,
    centerCode: center?.code ?? state.center.code,
    centerName: center?.name ?? state.center.name,
    serviceName: service?.name ?? token.serviceName,
    activeBooths,
    queueTotal,
    serviceDurationMins: service?.defaultDurationMins,
  };
}

export function engineGetCenters(): Center[] {
  const state = loadState();
  return state.centers.map((center) => {
    const services = state.services.filter(
      (service) => service.centerId === center.id && service.status === "OPEN",
    );
    const serviceIds = new Set(services.map((service) => service.id));
    const activeBooths = state.booths.filter(
      (booth) => booth.centerId === center.id && booth.status === "ACTIVE",
    ).length;
    const waitingCount = state.tokens.filter(
      (token) => serviceIds.has(token.serviceId) && token.status === "WAITING",
    ).length;
    return {
      ...center,
      activeBooths,
      waitingCount,
    };
  });
}

export function engineGetCenter(
  code: string,
): { center: Center; services: Service[] } {
  const state = loadState();
  const center = state.centers.find((item) => item.code === code);
  if (!center) {
    throw {
      status: 404,
      code: "CENTER_NOT_FOUND",
      message: "Enrollment center not found.",
    };
  }
  const activeBooths = state.booths.filter(
    (booth) => booth.centerId === center.id && booth.status === "ACTIVE",
  ).length;
  const openServices = state.services
    .filter((service) => service.centerId === center.id && service.status === "OPEN")
    .map((service) => {
      const waiting = waitingTokens(state, service.id);
      const serviceActiveBooths = state.booths.filter(
        (booth) => booth.serviceId === service.id && booth.status === "ACTIVE",
      ).length;
      return {
        ...service,
        requiredDocs: [...service.requiredDocs],
        activeBooths: serviceActiveBooths,
        waitingCount: waiting.length,
        ewtMinutes: calculateEwtMinutes(
          service.status,
          service.defaultDurationMins,
          serviceActiveBooths,
          waiting.length,
        ),
      };
    });
  const waitingCount = openServices.reduce(
    (sum, service) => sum + (service.waitingCount ?? 0),
    0,
  );
  return {
    center: { ...center, activeBooths, waitingCount },
    services: openServices,
  };
}

export function engineJoin(
  serviceId: string,
  request: JoinRequest,
  existingTicketId?: string,
): JoinResponse {
  const created = commit((state) => {
    const service = serviceById(state, serviceId);
    if (!service) {
      throw {
        status: 404,
        code: "SERVICE_NOT_FOUND",
        message: "Service not found.",
      };
    }
    const center = state.centers.find((item) => item.id === service.centerId);
    if (!center?.isOpen || service.status !== "OPEN") {
      throw {
        status: 403,
        code: "SERVICE_CLOSED",
        message: "This service is currently closed.",
      };
    }
    if (!request.docsConfirmed) {
      throw {
        status: 400,
        code: "DOCS_NOT_CONFIRMED",
        message: "Confirm every required document.",
      };
    }
    if (
      request.applicantName.trim().length < 2 ||
      !isValidPhoneNumber(request.phone)
    ) {
      throw {
        status: 400,
        code: "INVALID_APPLICANT",
        message: "Enter a valid name and phone number.",
      };
    }

    if (existingTicketId) {
      const existing = state.tokens.find((token) => token.id === existingTicketId);
      if (existing && isOpenCitizenTicket(existing.status)) {
        throw {
          status: 409,
          code: "DUPLICATE_TOKEN",
          message:
            "You already have an active ticket. Cancel it or reset the demo before joining another service.",
        };
      }
    }

    const today = toLocalDateKey();
    const issuedToday = state.tokens.filter(
      (token) =>
        token.serviceId === service.id && token.serviceDate === today,
    ).length;
    if (service.dailyCap > 0 && issuedToday >= service.dailyCap) {
      throw {
        status: 409,
        code: "CAP_REACHED",
        message: "This service has reached its daily ticket limit.",
      };
    }

    let sequenceNum = state.nextSequence[service.id] ?? 1;
    let padded = String(sequenceNum).padStart(3, "0");
    let tokenId = `token-${service.prefix.toLowerCase()}-${padded}`;
    while (
      state.tokens.some((item) => item.id === tokenId) ||
      tokenId in state.accessSecrets
    ) {
      sequenceNum += 1;
      padded = String(sequenceNum).padStart(3, "0");
      tokenId = `token-${service.prefix.toLowerCase()}-${padded}`;
    }
    state.nextSequence[service.id] = sequenceNum + 1;
    const token: Token = {
      id: tokenId,
      centerCode: center.code,
      centerName: center.name,
      serviceId,
      serviceName: service.name,
      serviceDate: toLocalDateKey(),
      sequenceNum,
      tokenCode: `${service.prefix}-${padded}`,
      boothId: null,
      boothNumber: null,
      status: "WAITING",
      applicantsAhead: 0,
      ewtMinutes: "unavailable",
      recallCount: 0,
      rescheduledCount: 0,
      joinedAt: new Date().toISOString(),
      calledAt: null,
      startedAt: null,
      completedAt: null,
      applicantName: request.applicantName.trim(),
      phoneLast4: request.phone.replace(/\D/g, "").slice(-4),
    };
    state.tokens.push(token);
    const accessSecret = randomSecret();
    state.accessSecrets[token.id] = accessSecret;
    addEvent(state, "TOKEN_JOINED", "CITIZEN", token);
    return { token, accessSecret };
  }, true);

  return {
    tokenCode: created.token.tokenCode,
    status: created.token.status,
    applicantsAhead: created.token.applicantsAhead,
    ewtMinutes: created.token.ewtMinutes,
    accessSecret: created.accessSecret,
    tokenId: created.token.id,
  };
}

function requireAccess(state: EngineState, tokenId: string, accessSecret?: string): Token {
  const token = state.tokens.find((item) => item.id === tokenId);
  if (!token) {
    throw {
      status: 404,
      code: "TOKEN_NOT_FOUND",
      message: "Ticket not found.",
    };
  }
  const expected = state.accessSecrets[tokenId];
  if (!expected || expected !== accessSecret) {
    throw {
      status: 403,
      code: "FORBIDDEN",
      message: "Ticket access could not be verified.",
    };
  }
  return token;
}

export function engineGetToken(tokenId: string, accessSecret?: string): Token {
  return commit((state) => {
    const found = requireAccess(state, tokenId, accessSecret);
    return enrichToken(state, found);
  }, false);
}

export function engineCancelByCitizen(
  tokenId: string,
  accessSecret: string,
): Token {
  return commit((state) => {
    const token = requireAccess(state, tokenId, accessSecret);
    if (!isOpenCitizenTicket(token.status) || token.status === "IN_SERVICE") {
      throw {
        status: 409,
        code: "TOKEN_NOT_CANCELLABLE",
        message: "Only waiting or called tickets can be cancelled from the citizen tracker.",
      };
    }
    token.status = "CANCELLED";
    token.boothId = null;
    token.boothNumber = null;
    addEvent(state, "TOKEN_CANCELLED", "CITIZEN", token);
    return enrichToken(state, token);
  }, true);
}

export function engineRescheduleByCitizen(
  tokenId: string,
  accessSecret: string,
): Token {
  return commit((state) => {
    const token = requireAccess(state, tokenId, accessSecret);
    if (
      token.status !== "WAITING" &&
      token.status !== "CALLED" &&
      token.status !== "RECALLED"
    ) {
      throw {
        status: 409,
        code: "INVALID_TRANSITION",
        message: "Only waiting or called tickets can be rescheduled.",
      };
    }
    const waiting = waitingTokens(state, token.serviceId);
    const tailTimestamp = waiting.length
      ? Math.max(Date.now(), Date.parse(waiting[waiting.length - 1].joinedAt) + 1_000)
      : Date.now() + 1_000;

    token.status = "WAITING";
    token.boothId = null;
    token.boothNumber = null;
    token.calledAt = null;
    token.startedAt = null;
    token.recallCount = 0;
    token.rescheduledCount = (token.rescheduledCount ?? 0) + 1;
    token.joinedAt = new Date(tailTimestamp).toISOString();
    addEvent(state, "TOKEN_REQUEUED", "CITIZEN", token);
    return enrichToken(state, token);
  }, true);
}

export function engineSupervisorData(): SupervisorData {
  return commit((state) => {
    const today = toLocalDateKey();
    const services = centerServices(state, state.center.id);
    const serviceIds = new Set(services.map((service) => service.id));
    return {
      center: { ...state.center },
      services: services.map((service) => ({
        ...service,
        requiredDocs: [...service.requiredDocs],
      })),
      booths: state.booths
        .filter((booth) => booth.centerId === state.center.id)
        .map((booth) => ({ ...booth })),
      stats: buildStats(state),
      tokens: state.tokens
        .filter(
          (token) =>
            token.serviceDate === today && serviceIds.has(token.serviceId),
        )
        .map((token) => ({ ...token })),
      queues: buildQueues(state),
      events: state.events.map((event) => ({ ...event })),
      config: { ...state.config },
      version: state.version,
      generatedAt: new Date().toISOString(),
    };
  }, false);
}

export function engineUpdateService(
  serviceId: string,
  patch: ServiceUpdate,
): Service {
  return commit((state) => {
    const service = serviceById(state, serviceId);
    if (!service) {
      throw {
        status: 404,
        code: "SERVICE_NOT_FOUND",
        message: "Service not found.",
      };
    }
    if (patch.name !== undefined && patch.name.trim().length < 2) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "The service name must contain at least two characters.",
      };
    }
    if (patch.prefix !== undefined) {
      const normalizedPrefix = patch.prefix.trim().toUpperCase();
      if (!/^[A-Za-z]{1,6}$/.test(normalizedPrefix)) {
        throw {
          status: 400,
          code: "REQUEST_FAILED",
          message: "The service prefix must be one to six letters.",
        };
      }
      const duplicate = state.services.some(
        (other) =>
          other.id !== service.id &&
          other.prefix.toUpperCase() === normalizedPrefix,
      );
      if (duplicate) {
        throw {
          status: 409,
          code: "REQUEST_FAILED",
          message: "Another service already uses that prefix.",
        };
      }
    }
    if (patch.dailyCap !== undefined && (!Number.isFinite(patch.dailyCap) || patch.dailyCap < 0)) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "The daily cap must be zero or greater.",
      };
    }
    if (
      patch.defaultDurationMins !== undefined &&
      (!Number.isFinite(patch.defaultDurationMins) || patch.defaultDurationMins <= 0)
    ) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "The service duration must be greater than zero.",
      };
    }
    if (
      patch.requiredDocs !== undefined &&
      (patch.requiredDocs.length === 0 ||
        patch.requiredDocs.some((document) => !document.trim()))
    ) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "List at least one required document.",
      };
    }

    Object.assign(service, {
      ...patch,
      name: patch.name?.trim() ?? service.name,
      prefix: patch.prefix?.trim().toUpperCase() ?? service.prefix,
      requiredDocs: patch.requiredDocs
        ? patch.requiredDocs.map((document) => document.trim())
        : service.requiredDocs,
    });
    addEvent(state, "SERVICE_UPDATED", "SUPERVISOR", null, null, service.id);
    return { ...service, requiredDocs: [...service.requiredDocs] };
  }, true);
}

function serviceStatusEvent(status: ServiceStatus): QueueEventType {
  if (status === "OPEN") return "SERVICE_OPENED";
  if (status === "PAUSED") return "SERVICE_PAUSED";
  return "SERVICE_CLOSED";
}

export function engineSetServiceStatus(
  serviceId: string,
  status: ServiceStatus,
): Service {
  return commit((state) => {
    const service = serviceById(state, serviceId);
    if (!service) {
      throw {
        status: 404,
        code: "SERVICE_NOT_FOUND",
        message: "Service not found.",
      };
    }
    if (service.status !== status) {
      service.status = status;
      addEvent(state, serviceStatusEvent(status), "SUPERVISOR", null, null, service.id);
    }
    return { ...service, requiredDocs: [...service.requiredDocs] };
  }, true);
}

export function engineSetBoothStatus(
  boothId: string,
  status: BoothStatus,
): Booth {
  return commit((state) => {
    const booth = state.booths.find((item) => item.id === boothId);
    if (!booth) {
      throw {
        status: 404,
        code: "BOOTH_NOT_FOUND",
        message: "Booth not found.",
      };
    }
    if (booth.status !== status) {
      booth.status = status;
      addEvent(
        state,
        status === "ACTIVE"
          ? "BOOTH_ACTIVATED"
          : status === "PAUSED"
            ? "BOOTH_PAUSED"
            : "BOOTH_CLOSED",
        "SUPERVISOR",
        null,
        booth.boothNumber,
        booth.serviceId,
      );
    }
    return { ...booth };
  }, true);
}

export function engineCallNext(serviceId: string): Token | null {
  return commit((state) => {
    const service = serviceById(state, serviceId);
    if (!service) {
      throw {
        status: 404,
        code: "SERVICE_NOT_FOUND",
        message: "Service not found.",
      };
    }
    const waiting = waitingTokens(state, serviceId);
    if (waiting.length === 0) return null;
    const booth = freeBooths(state, serviceId)[0];
    if (!booth) {
      throw {
        status: 409,
        code: "BOOTH_NOT_ACTIVE",
        message: "No active booth is available for this service.",
      };
    }
    callToken(state, waiting[0], booth, "SUPERVISOR");
    return { ...waiting[0] };
  }, true);
}

export function engineTokenAction(
  tokenId: string,
  action: SupervisorTokenAction,
): Token {
  return commit((state) => {
    const token = state.tokens.find((item) => item.id === tokenId);
    if (!token) {
      throw {
        status: 404,
        code: "TOKEN_NOT_FOUND",
        message: "Ticket not found.",
      };
    }

    switch (action) {
      case "CALL_TOKEN": {
        if (token.status !== "WAITING") invalidTransition(token);
        const booth = freeBooths(state, token.serviceId)[0];
        if (!booth) {
          throw {
            status: 409,
            code: "BOOTH_NOT_ACTIVE",
            message: "No active booth is available for this service.",
          };
        }
        callToken(state, token, booth, "SUPERVISOR");
        break;
      }
      case "RECALL": {
        if (token.status !== "CALLED" && token.status !== "RECALLED") {
          invalidTransition(token);
        }
        if (token.recallCount >= state.config.recallLimit) {
          throw {
            status: 409,
            code: "RECALL_LIMIT",
            message: "This ticket has reached the recall limit.",
          };
        }
        token.status = "RECALLED";
        token.recallCount += 1;
        token.calledAt = new Date().toISOString();
        addEvent(state, "TOKEN_RECALLED", "SUPERVISOR", token, token.boothNumber);
        break;
      }
      case "START_SERVICE": {
        if (token.status !== "CALLED" && token.status !== "RECALLED") {
          invalidTransition(token);
        }
        token.status = "IN_SERVICE";
        token.startedAt = new Date().toISOString();
        addEvent(state, "SERVICE_STARTED", "SUPERVISOR", token, token.boothNumber);
        break;
      }
      case "COMPLETE": {
        if (
          token.status !== "CALLED" &&
          token.status !== "RECALLED" &&
          token.status !== "IN_SERVICE"
        ) {
          invalidTransition(token);
        }
        token.status = "COMPLETED";
        token.completedAt = new Date().toISOString();
        addEvent(state, "TOKEN_COMPLETED", "SUPERVISOR", token, token.boothNumber);
        break;
      }
      case "NO_SHOW": {
        if (token.status !== "CALLED" && token.status !== "RECALLED") {
          invalidTransition(token);
        }
        token.status = "NO_SHOW";
        addEvent(state, "TOKEN_NO_SHOW", "SUPERVISOR", token, token.boothNumber);
        token.boothId = null;
        token.boothNumber = null;
        break;
      }
      case "DEFER_DOCS": {
        if (
          token.status !== "WAITING" &&
          token.status !== "CALLED" &&
          token.status !== "RECALLED" &&
          token.status !== "IN_SERVICE"
        ) {
          invalidTransition(token);
        }
        token.status = "DEFERRED_DOCS";
        token.boothId = null;
        token.boothNumber = null;
        addEvent(state, "TOKEN_DEFERRED", "SUPERVISOR", token);
        break;
      }
      case "CANCEL": {
        if (
          token.status !== "WAITING" &&
          token.status !== "CALLED" &&
          token.status !== "RECALLED" &&
          token.status !== "IN_SERVICE"
        ) {
          invalidTransition(token);
        }
        token.status = "CANCELLED";
        token.boothId = null;
        token.boothNumber = null;
        addEvent(state, "TOKEN_CANCELLED", "SUPERVISOR", token);
        break;
      }
      case "REQUEUE": {
        if (
          token.status !== "NO_SHOW" &&
          token.status !== "DEFERRED_DOCS" &&
          token.status !== "EXPIRED" &&
          token.status !== "CANCELLED"
        ) {
          invalidTransition(token);
        }
        token.status = "WAITING";
        token.boothId = null;
        token.boothNumber = null;
        token.calledAt = null;
        token.startedAt = null;
        token.completedAt = null;
        token.recallCount = 0;
        token.joinedAt = new Date().toISOString();
        addEvent(state, "TOKEN_REQUEUED", "SUPERVISOR", token);
        break;
      }
    }

    return { ...token };
  }, true);
}

export function engineUpdateAnnouncement(
  message: string,
): CenterAnnouncement | null {
  return commit((state) => {
    const trimmed = message.trim();
    const next: CenterAnnouncement | null = trimmed
      ? {
          id: `ann-${Date.now().toString(36)}`,
          message: trimmed,
          updatedAt: new Date().toISOString(),
        }
      : null;

    state.center.announcement = next;
    const matchedCenter = state.centers.find(
      (item) => item.id === state.center.id,
    );
    if (matchedCenter) {
      matchedCenter.announcement = next;
    }
    return next ? { ...next } : null;
  }, true);
}

export function engineUpdateConfig(
  patch: Partial<QueueAutomationConfig>,
): QueueAutomationConfig {
  return commit((state) => {
    const next: QueueAutomationConfig = {
      autoCallEnabled:
        patch.autoCallEnabled ?? state.config.autoCallEnabled,
      responseTimeoutSeconds:
        patch.responseTimeoutSeconds ?? state.config.responseTimeoutSeconds,
      recallLimit: patch.recallLimit ?? state.config.recallLimit,
    };
    if (
      !Number.isFinite(next.responseTimeoutSeconds) ||
      next.responseTimeoutSeconds < 30 ||
      next.responseTimeoutSeconds > 3_600
    ) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "The no-show timeout must be between 30 and 3600 seconds.",
      };
    }
    if (!Number.isInteger(next.recallLimit) || next.recallLimit < 0 || next.recallLimit > 10) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "The recall limit must be a whole number from 0 to 10.",
      };
    }
    state.config = next;
    addEvent(state, "CONFIG_UPDATED", "SUPERVISOR");
    return { ...state.config };
  }, true);
}

export function enginePublicQueue(centerCode: string): PublicQueueData {
  return commit((state) => {
    if (centerCode !== state.center.code) {
      throw {
        status: 404,
        code: "CENTER_NOT_FOUND",
        message: "Enrollment center not found.",
      };
    }
    const boards: PublicServiceBoard[] = centerServices(state, state.center.id).map(
      (service) => {
        const waiting = waitingTokens(state, service.id);
        const active = state.tokens
          .filter((token) => token.serviceId === service.id && isActive(token.status))
          .sort(
            (left, right) =>
              Date.parse(left.calledAt ?? "") - Date.parse(right.calledAt ?? ""),
          );
        return {
          serviceId: service.id,
          name: service.name,
          prefix: service.prefix,
          status: service.status,
          waitingCount: waiting.length,
          ewtMinutes:
            service.status !== "OPEN"
              ? "unavailable"
              : waiting.length === 0
                ? 0
                : waiting[0].ewtMinutes,
          current: active.map(buildCall),
        };
      },
    );

    return {
      center: { ...state.center },
      boards,
      recentCalls: buildRecentCalls(state),
      config: { autoCallEnabled: state.config.autoCallEnabled },
      version: state.version,
      updatedAt: new Date().toISOString(),
    };
  }, false);
}

export function resetQueueEngine(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEASE_KEY);
  } catch {
    // The in-memory reset below is still applied.
  }
  cachedRaw = null;
  cachedState = createInitialState();
  persist(cachedState, true);
}

export function subscribeQueueChanges(listener: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handleCustom = () => listener();
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

function acquireAutomationLease(): boolean {
  const now = Date.now();
  try {
    const until = Number(localStorage.getItem(LEASE_KEY) ?? 0);
    if (Number.isFinite(until) && until > now) return false;
    localStorage.setItem(LEASE_KEY, String(now + 4_000));
    return true;
  } catch {
    // Without storage, each tab runs automation and the version guard protects writes.
    return true;
  }
}

if (MOCK_MODE && typeof window !== "undefined") {
  window.setInterval(() => {
    if (!acquireAutomationLease()) return;
    try {
      commit(() => undefined, false);
    } catch {
      // Automation retries on the next tick.
    }
  }, 2_000);
}
