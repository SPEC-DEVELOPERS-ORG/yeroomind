import type {
  Booth,
  Center,
  CenterAnnouncement,
  DailyStats,
  JoinResponse,
  Office,
  PublicQueueData,
  QueueAutomationConfig,
  QueueCall,
  QueueEvent,
  QueueEventType,
  Service,
  ServiceQueueSummary,
  SupervisorData,
  Token,
  TokenStatus,
} from "../types";
import type { StaffRole, StaffUser } from "../types/auth";

export type ResponseGuard<T> = (value: unknown) => value is T;

const TOKEN_STATUSES: TokenStatus[] = [
  "WAITING",
  "CALLED",
  "RECALLED",
  "IN_SERVICE",
  "COMPLETED",
  "NO_SHOW",
  "DEFERRED_DOCS",
  "CANCELLED",
  "EXPIRED",
];

const QUEUE_EVENT_TYPES: QueueEventType[] = [
  "TOKEN_JOINED",
  "TOKEN_CALLED",
  "TOKEN_RECALLED",
  "SERVICE_STARTED",
  "TOKEN_COMPLETED",
  "TOKEN_NO_SHOW",
  "TOKEN_DEFERRED",
  "TOKEN_CANCELLED",
  "TOKEN_REQUEUED",
  "BOOTH_ACTIVATED",
  "BOOTH_PAUSED",
  "BOOTH_CLOSED",
  "SERVICE_OPENED",
  "SERVICE_PAUSED",
  "SERVICE_CLOSED",
  "SERVICE_UPDATED",
  "CONFIG_UPDATED",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isArrayOf<T>(value: unknown, guard: ResponseGuard<T>): value is T[] {
  return Array.isArray(value) && value.every(guard);
}

function isTokenStatus(value: unknown): value is TokenStatus {
  return isString(value) && TOKEN_STATUSES.includes(value as TokenStatus);
}

export const isCenterAnnouncement: ResponseGuard<CenterAnnouncement> = (
  value,
): value is CenterAnnouncement =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.message) &&
  isString(value.updatedAt);

export const isCenter: ResponseGuard<Center> = (value): value is Center =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  isString(value.code) &&
  (value.city === undefined || isString(value.city)) &&
  isString(value.timezone) &&
  typeof value.isOpen === "boolean" &&
  (value.activeBooths === undefined || isFiniteNumber(value.activeBooths)) &&
  (value.waitingCount === undefined || isFiniteNumber(value.waitingCount)) &&
  (value.announcement === undefined ||
    value.announcement === null ||
    isCenterAnnouncement(value.announcement));

export const isCenterListResponse: ResponseGuard<Center[]> = (
  value,
): value is Center[] => isArrayOf(value, isCenter);

export const isService: ResponseGuard<Service> = (value): value is Service =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.centerId) &&
  isString(value.name) &&
  isString(value.prefix) &&
  isStringArray(value.requiredDocs) &&
  isFiniteNumber(value.dailyCap) &&
  isFiniteNumber(value.defaultDurationMins) &&
  (value.status === "OPEN" ||
    value.status === "PAUSED" ||
    value.status === "CLOSED") &&
  (value.activeBooths === undefined || isFiniteNumber(value.activeBooths)) &&
  (value.waitingCount === undefined || isFiniteNumber(value.waitingCount)) &&
  (value.ewtMinutes === undefined ||
    isFiniteNumber(value.ewtMinutes) ||
    value.ewtMinutes === "unavailable");

export const isBooth: ResponseGuard<Booth> = (value): value is Booth =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.centerId) &&
  isString(value.serviceId) &&
  isFiniteNumber(value.boothNumber) &&
  (value.label === undefined || isString(value.label)) &&
  (value.assignedOfficerId === undefined ||
    isNullableString(value.assignedOfficerId)) &&
  (value.status === "ACTIVE" ||
    value.status === "PAUSED" ||
    value.status === "CLOSED");

export const isToken: ResponseGuard<Token> = (value): value is Token =>
  isRecord(value) &&
  isString(value.id) &&
  (value.centerCode === undefined || isString(value.centerCode)) &&
  (value.centerName === undefined || isString(value.centerName)) &&
  isString(value.serviceId) &&
  (value.serviceName === undefined || isString(value.serviceName)) &&
  isString(value.serviceDate) &&
  isFiniteNumber(value.sequenceNum) &&
  isString(value.tokenCode) &&
  isNullableString(value.boothId) &&
  (value.boothNumber === null || isFiniteNumber(value.boothNumber)) &&
  isTokenStatus(value.status) &&
  isFiniteNumber(value.applicantsAhead) &&
  (value.queueTotal === undefined || isFiniteNumber(value.queueTotal)) &&
  (value.activeBooths === undefined || isFiniteNumber(value.activeBooths)) &&
  (value.serviceDurationMins === undefined ||
    isFiniteNumber(value.serviceDurationMins)) &&
  (isFiniteNumber(value.ewtMinutes) || value.ewtMinutes === "unavailable") &&
  isFiniteNumber(value.recallCount) &&
  (value.rescheduledCount === undefined ||
    isFiniteNumber(value.rescheduledCount)) &&
  isString(value.joinedAt) &&
  isNullableString(value.calledAt) &&
  isNullableString(value.startedAt) &&
  isNullableString(value.completedAt) &&
  (value.applicantName === undefined || isString(value.applicantName)) &&
  (value.phoneLast4 === undefined || isString(value.phoneLast4));

export const isTokenOrNull: ResponseGuard<Token | null> = (
  value,
): value is Token | null => value === null || isToken(value);

export const isQueueAutomationConfig: ResponseGuard<QueueAutomationConfig> = (
  value,
): value is QueueAutomationConfig =>
  isRecord(value) &&
  typeof value.autoCallEnabled === "boolean" &&
  isFiniteNumber(value.responseTimeoutSeconds) &&
  isFiniteNumber(value.recallLimit);

export const isQueueEvent: ResponseGuard<QueueEvent> = (
  value,
): value is QueueEvent =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.at) &&
  isString(value.type) &&
  QUEUE_EVENT_TYPES.includes(value.type as QueueEventType) &&
  (value.actor === "AUTOMATION" ||
    value.actor === "SUPERVISOR" ||
    value.actor === "CITIZEN") &&
  isNullableString(value.serviceId) &&
  isNullableString(value.tokenCode) &&
  (value.boothNumber === null || isFiniteNumber(value.boothNumber));

export const isQueueCall: ResponseGuard<QueueCall> = (
  value,
): value is QueueCall =>
  isRecord(value) &&
  isString(value.tokenCode) &&
  (value.boothNumber === null || isFiniteNumber(value.boothNumber)) &&
  (value.status === "CALLED" ||
    value.status === "RECALLED" ||
    value.status === "IN_SERVICE") &&
  isString(value.at) &&
  isFiniteNumber(value.recallCount);

export const isServiceQueueSummary: ResponseGuard<ServiceQueueSummary> = (
  value,
): value is ServiceQueueSummary =>
  isRecord(value) &&
  isString(value.serviceId) &&
  (value.status === "OPEN" ||
    value.status === "PAUSED" ||
    value.status === "CLOSED") &&
  isFiniteNumber(value.waitingCount) &&
  isFiniteNumber(value.calledCount) &&
  isFiniteNumber(value.inServiceCount) &&
  isFiniteNumber(value.completedCount) &&
  isFiniteNumber(value.noShowCount) &&
  isFiniteNumber(value.deferredCount) &&
  isFiniteNumber(value.activeBooths) &&
  (isFiniteNumber(value.ewtMinutes) || value.ewtMinutes === "unavailable") &&
  isArrayOf(value.current, isQueueCall) &&
  isStringArray(value.nextWaiting);

export const isDailyStats: ResponseGuard<DailyStats> = (
  value,
): value is DailyStats =>
  isRecord(value) &&
  isString(value.date) &&
  isFiniteNumber(value.tokensIssued) &&
  isFiniteNumber(value.completed) &&
  isFiniteNumber(value.noShowRate) &&
  isFiniteNumber(value.missingDocsRate) &&
  isFiniteNumber(value.averageWaitMinutes) &&
  isFiniteNumber(value.averageCaptureMinutes);

export const isCenterResponse: ResponseGuard<{
  center: Center;
  services: Service[];
}> = (value): value is { center: Center; services: Service[] } =>
  isRecord(value) &&
  isCenter(value.center) &&
  isArrayOf(value.services, isService);

export const isJoinResponse: ResponseGuard<JoinResponse> = (
  value,
): value is JoinResponse =>
  isRecord(value) &&
  isString(value.tokenCode) &&
  isTokenStatus(value.status) &&
  isFiniteNumber(value.applicantsAhead) &&
  (isFiniteNumber(value.ewtMinutes) || value.ewtMinutes === "unavailable") &&
  isString(value.accessSecret) &&
  isString(value.tokenId);

export const isSupervisorData: ResponseGuard<SupervisorData> = (
  value,
): value is SupervisorData =>
  isRecord(value) &&
  isCenter(value.center) &&
  isArrayOf(value.services, isService) &&
  isArrayOf(value.booths, isBooth) &&
  isDailyStats(value.stats) &&
  isArrayOf(value.tokens, isToken) &&
  isArrayOf(value.queues, isServiceQueueSummary) &&
  isArrayOf(value.events, isQueueEvent) &&
  isQueueAutomationConfig(value.config) &&
  isFiniteNumber(value.version) &&
  isString(value.generatedAt);

export const isPublicQueueData: ResponseGuard<PublicQueueData> = (
  value,
): value is PublicQueueData =>
  isRecord(value) &&
  isCenter(value.center) &&
  isArrayOf(value.boards, (board): board is PublicQueueData["boards"][number] =>
    isRecord(board) &&
    isString(board.serviceId) &&
    (board.name === undefined || isString(board.name)) &&
    isString(board.prefix) &&
    (board.status === "OPEN" ||
      board.status === "PAUSED" ||
      board.status === "CLOSED") &&
    isFiniteNumber(board.waitingCount) &&
    (isFiniteNumber(board.ewtMinutes) || board.ewtMinutes === "unavailable") &&
    isArrayOf(board.current, isQueueCall),
  ) &&
  isArrayOf(value.recentCalls, isQueueCall) &&
  isRecord(value.config) &&
  typeof value.config.autoCallEnabled === "boolean" &&
  isFiniteNumber(value.version) &&
  isString(value.updatedAt);

const STAFF_ROLES = new Set<StaffRole>([
  "SUPER_ADMIN",
  "OFFICE_MANAGER",
  "SUPERVISOR",
  "BOOTH_OFFICER",
]);

export const isStaffLoginResponse: ResponseGuard<{
  userId?: string;
  name: string;
  email: string;
  role: StaffRole;
  officeId?: string | null;
}> = (
  value,
): value is {
  userId?: string;
  name: string;
  email: string;
  role: StaffRole;
  officeId?: string | null;
} =>
  isRecord(value) &&
  isString(value.name) &&
  isString(value.email) &&
  typeof value.role === "string" &&
  STAFF_ROLES.has(value.role as StaffRole);

export const isOffice: ResponseGuard<Office> = (value): value is Office =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  isString(value.code) &&
  isString(value.location) &&
  isString(value.timezone) &&
  typeof value.isOpen === "boolean" &&
  typeof value.isActive === "boolean" &&
  isString(value.createdAt);

export const isStaffUser: ResponseGuard<StaffUser> = (
  value,
): value is StaffUser =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  isString(value.email) &&
  typeof value.role === "string" &&
  STAFF_ROLES.has(value.role as StaffRole) &&
  isNullableString(value.officeId) &&
  typeof value.isActive === "boolean" &&
  isString(value.createdAt);

export const isOfficeList: ResponseGuard<Office[]> = (
  value,
): value is Office[] => isArrayOf(value, isOffice);

export const isStaffUserList: ResponseGuard<StaffUser[]> = (
  value,
): value is StaffUser[] => isArrayOf(value, isStaffUser);

export const isServiceList: ResponseGuard<Service[]> = (
  value,
): value is Service[] => isArrayOf(value, isService);

export const isBoothList: ResponseGuard<Booth[]> = (value): value is Booth[] =>
  isArrayOf(value, isBooth);

export const isUnknownResponse: ResponseGuard<unknown> = (
  value,
): value is unknown => {
  return (
    value === null ||
    Array.isArray(value) ||
    isRecord(value) ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
};
