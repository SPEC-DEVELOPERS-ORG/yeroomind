import type {
  Center,
  CenterAnnouncement,
  JoinResponse,
  PublicQueueData,
  QueueCall,
  Service,
  Token,
  TokenStatus,
} from "../types";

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
