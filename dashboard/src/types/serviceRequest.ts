import type { StaffRole } from "./auth";
import type { Token } from "./ticket";

export type ServiceRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "PREPARING"
  | "READY_FOR_PICKUP"
  | "COMPLETED";

export type TicketVisitPhase = "BIOMETRIC" | "PICKUP";

export type CitizenNotificationStage = "READY" | "COME_ON";

export interface CitizenNotification {
  id: string;
  stage: CitizenNotificationStage;
  visitPhase: TicketVisitPhase;
  title: string;
  message: string;
  tokenCode: string | null;
  boothNumber: number | null;
  createdAt: string;
}

export interface ServiceRequestAuditEntry {
  id: string;
  at: string;
  fromStatus: ServiceRequestStatus | null;
  toStatus: ServiceRequestStatus;
  actorName: string;
  actorRole: StaffRole | "CITIZEN" | "AUTOMATION";
  note?: string;
}

export interface PreparingSummary {
  citizenName: string;
  serviceLabel: string;
  statusLabel: "Preparing";
}

export interface ServiceRequest {
  id: string;
  requestCode: string;
  centerId: string;
  centerCode: string;
  centerName: string;
  serviceId: string;
  serviceName: string;
  pickupServiceId: string | null;
  applicantName: string;
  phone: string;
  phoneLast4: string;
  docsConfirmed: true;
  confirmedDocs: string[];
  status: ServiceRequestStatus;
  rejectionReason: string | null;
  biometricTokenId: string | null;
  biometricTokenCode: string | null;
  pickupTokenId: string | null;
  pickupTokenCode: string | null;
  activeTokenId: string | null;
  preparingSummary: PreparingSummary | null;
  notifications: CitizenNotification[];
  auditHistory: ServiceRequestAuditEntry[];
  reviewedBy: string | null;
  reviewedAt: string | null;
  preparingStartedAt: string | null;
  readyForPickupAt: string | null;
  completedBy: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmitServiceRequestPayload {
  applicantName: string;
  phone: string;
  docsConfirmed: true;
  confirmedDocs?: string[];
}

export interface SubmitServiceRequestResponse {
  requestId: string;
  requestCode: string;
  status: ServiceRequestStatus;
  accessSecret: string;
  request: ServiceRequest;
}

export interface ServiceRequestDecisionPayload {
  decision: "APPROVE" | "REJECT";
  reason?: string;
  actorName?: string;
  actorRole?: StaffRole;
}

export type ServiceRequestProgressAction =
  | "MARK_PREPARING"
  | "MARK_READY_FOR_PICKUP"
  | "MARK_COMPLETED";

export interface ServiceRequestProgressPayload {
  action: ServiceRequestProgressAction;
  actorName?: string;
  actorRole?: StaffRole;
  note?: string;
}

export interface ServiceRequestDetail {
  request: ServiceRequest;
  activeToken: Token | null;
  biometricToken: Token | null;
  pickupToken: Token | null;
}
