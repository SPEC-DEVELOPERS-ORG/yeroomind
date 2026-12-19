import type { TicketVisitPhase } from "./serviceRequest";

export type TokenStatus =
  | "WAITING"
  | "CALLED"
  | "RECALLED"
  | "IN_SERVICE"
  | "COMPLETED"
  | "NO_SHOW"
  | "DEFERRED_DOCS"
  | "CANCELLED"
  | "EXPIRED";

/** Statuses where a citizen currently occupies an enrollment booth. */
export const ACTIVE_TOKEN_STATUSES: TokenStatus[] = [
  "CALLED",
  "RECALLED",
  "IN_SERVICE",
];

export interface Token {
  id: string;
  centerCode?: string;
  centerName?: string;
  serviceId: string;
  serviceName?: string;
  serviceDate: string;
  sequenceNum: number;
  tokenCode: string;
  boothId: string | null;
  boothNumber: number | null;
  status: TokenStatus;
  applicantsAhead: number;
  queueTotal?: number;
  activeBooths?: number;
  serviceDurationMins?: number;
  ewtMinutes: number | "unavailable";
  recallCount: number;
  rescheduledCount?: number;
  joinedAt: string;
  calledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  applicantName?: string;
  phoneLast4?: string;
  requestId?: string;
  visitPhase?: TicketVisitPhase;
}

export interface JoinRequest {
  applicantName: string;
  phone: string;
  docsConfirmed: true;
}

export interface JoinResponse {
  tokenCode: string;
  status: TokenStatus;
  applicantsAhead: number;
  ewtMinutes: Token["ewtMinutes"];
  accessSecret: string;
  tokenId: string;
}
