import type { Booth } from "./booth";
import type { Center } from "./center";
import type { Service, ServiceStatus } from "./service";
import type { ServiceRequest } from "./serviceRequest";
import type { DailyStats } from "./stats";
import type { Token, TokenStatus } from "./ticket";

export interface QueueAutomationConfig {
  autoCallEnabled: boolean;
  responseTimeoutSeconds: number;
  recallLimit: number;
}

export type QueueEventType =
  | "TOKEN_JOINED"
  | "TOKEN_CALLED"
  | "TOKEN_RECALLED"
  | "SERVICE_STARTED"
  | "TOKEN_COMPLETED"
  | "TOKEN_NO_SHOW"
  | "TOKEN_DEFERRED"
  | "TOKEN_CANCELLED"
  | "TOKEN_REQUEUED"
  | "BOOTH_ACTIVATED"
  | "BOOTH_PAUSED"
  | "BOOTH_CLOSED"
  | "SERVICE_OPENED"
  | "SERVICE_PAUSED"
  | "SERVICE_CLOSED"
  | "SERVICE_UPDATED"
  | "CONFIG_UPDATED"
  | "REQUEST_SUBMITTED"
  | "REQUEST_APPROVED"
  | "REQUEST_REJECTED"
  | "REQUEST_PREPARING"
  | "REQUEST_READY_FOR_PICKUP"
  | "REQUEST_COMPLETED"
  | "NOTIFICATION_READY"
  | "NOTIFICATION_COME_ON";

export type QueueActor = "AUTOMATION" | "SUPERVISOR" | "STAFF" | "CITIZEN";

export interface QueueEvent {
  id: string;
  at: string;
  type: QueueEventType;
  actor: QueueActor;
  serviceId: string | null;
  tokenCode: string | null;
  boothNumber: number | null;
}

export interface QueueCall {
  tokenCode: string;
  boothNumber: number | null;
  status: Extract<TokenStatus, "CALLED" | "RECALLED" | "IN_SERVICE">;
  at: string;
  recallCount: number;
}

export interface ServiceQueueSummary {
  serviceId: string;
  status: ServiceStatus;
  waitingCount: number;
  calledCount: number;
  inServiceCount: number;
  completedCount: number;
  noShowCount: number;
  deferredCount: number;
  activeBooths: number;
  ewtMinutes: number | "unavailable";
  current: QueueCall[];
  nextWaiting: string[];
}

export interface SupervisorData {
  center: Center;
  services: Service[];
  booths: Booth[];
  stats: DailyStats;
  tokens: Token[];
  queues: ServiceQueueSummary[];
  events: QueueEvent[];
  requests?: ServiceRequest[];
  config: QueueAutomationConfig;
  version: number;
  generatedAt: string;
}

export interface PublicServiceBoard {
  serviceId: string;
  name?: string;
  prefix: string;
  status: ServiceStatus;
  waitingCount: number;
  ewtMinutes: number | "unavailable";
  current: QueueCall[];
}

export interface PublicQueueData {
  center: Center;
  boards: PublicServiceBoard[];
  recentCalls: QueueCall[];
  config: Pick<QueueAutomationConfig, "autoCallEnabled">;
  version: number;
  updatedAt: string;
}

export type SupervisorTokenAction =
  | "RECALL"
  | "START_SERVICE"
  | "COMPLETE"
  | "NO_SHOW"
  | "DEFER_DOCS"
  | "CANCEL"
  | "REQUEUE"
  | "CALL_TOKEN";
