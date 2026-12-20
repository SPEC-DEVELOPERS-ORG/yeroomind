import type {
  Booth,
  BoothStatus,
  CenterAnnouncement,
  CitizenNotificationStage,
  QueueAutomationConfig,
  Service,
  ServiceRequest,
  ServiceRequestDecisionPayload,
  ServiceRequestDetail,
  ServiceRequestProgressPayload,
  ServiceUpdate,
  SupervisorData,
  SupervisorTokenAction,
  Token,
} from "../types";
import { clearStaffSession } from "../utils/authStore";
import {
  mockAdvanceServiceRequest,
  mockCallNext,
  mockGetSupervisorData,
  mockListServiceRequests,
  mockReviewServiceRequest,
  mockSendRequestNotification,
  mockSetBoothStatus as mockSetSupervisorBoothStatus,
  mockSetServiceStatus,
  mockTokenAction,
  mockUpdateAnnouncement,
  mockUpdateAutomationConfig,
  mockUpdateService,
} from "./mockSupervisorApi";
import { apiRequest } from "./httpClient";
import {
  isBooth,
  isCenterAnnouncement,
  isQueueAutomationConfig,
  isService,
  isServiceRequestDetail,
  isServiceRequestList,
  isSupervisorData,
  isToken,
  isTokenOrNull,
} from "./apiSchemas";
import { resetQueueEngine } from "./queueEngine";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

function handleStaffUnauthorized(): void {
  clearStaffSession();
  window.dispatchEvent(new Event("yeroomind:session-expired"));
}

export function getSupervisorData(
  officeId?: string | null,
): Promise<SupervisorData> {
  const query =
    officeId && officeId.trim()
      ? `?officeId=${encodeURIComponent(officeId.trim())}`
      : "";
  return MOCK_API
    ? mockGetSupervisorData(officeId)
    : apiRequest<SupervisorData>(
        `/centers/current/supervisor${query}`,
        {},
        isSupervisorData,
        handleStaffUnauthorized,
      );
}

export function updateSupervisorService(
  serviceId: string,
  patch: ServiceUpdate,
): Promise<Service> {
  return MOCK_API
    ? mockUpdateService(serviceId, patch)
    : apiRequest<Service>(
        `/services/${encodeURIComponent(serviceId)}`,
        {
          method: "PUT",
          body: JSON.stringify(patch),
        },
        isService,
        handleStaffUnauthorized,
      );
}

export function setSupervisorServiceStatus(
  serviceId: string,
  status: Service["status"],
): Promise<Service> {
  return MOCK_API
    ? mockSetServiceStatus(serviceId, status)
    : apiRequest<Service>(
        `/services/${encodeURIComponent(serviceId)}`,
        {
          method: "PUT",
          body: JSON.stringify({ status }),
        },
        isService,
        handleStaffUnauthorized,
      );
}

export function setSupervisorBoothStatus(
  boothId: string,
  status: BoothStatus,
): Promise<Booth> {
  return MOCK_API
    ? mockSetSupervisorBoothStatus(boothId, status)
    : apiRequest<Booth>(
        `/booths/${encodeURIComponent(boothId)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
        isBooth,
        handleStaffUnauthorized,
      );
}

export function callNextForService(serviceId: string): Promise<Token | null> {
  return MOCK_API
    ? mockCallNext(serviceId)
    : apiRequest<Token | null>(
        `/services/${encodeURIComponent(serviceId)}/call-next`,
        { method: "POST" },
        isTokenOrNull,
        handleStaffUnauthorized,
      );
}

export function applySupervisorTokenAction(
  tokenId: string,
  action: SupervisorTokenAction,
): Promise<Token> {
  return MOCK_API
    ? mockTokenAction(tokenId, action)
    : apiRequest<Token>(
        `/tokens/${encodeURIComponent(tokenId)}/actions`,
        {
          method: "POST",
          body: JSON.stringify({ action }),
        },
        isToken,
        handleStaffUnauthorized,
      );
}

export function updateCenterAnnouncement(
  message: string,
): Promise<CenterAnnouncement | null> {
  return MOCK_API
    ? mockUpdateAnnouncement(message)
    : apiRequest<CenterAnnouncement | null>(
        "/centers/current/announcement",
        {
          method: "PUT",
          body: JSON.stringify({ message }),
        },
        (value): value is CenterAnnouncement | null =>
          value === null || isCenterAnnouncement(value),
        handleStaffUnauthorized,
      );
}

export function updateAutomationConfig(
  patch: Partial<QueueAutomationConfig>,
): Promise<QueueAutomationConfig> {
  return MOCK_API
    ? mockUpdateAutomationConfig(patch)
    : apiRequest<QueueAutomationConfig>(
        "/automation/config",
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        },
        isQueueAutomationConfig,
        handleStaffUnauthorized,
      );
}

export function listServiceRequests(
  centerCode?: string,
): Promise<ServiceRequest[]> {
  const query = centerCode
    ? `?centerCode=${encodeURIComponent(centerCode)}`
    : "";
  return MOCK_API
    ? mockListServiceRequests(centerCode)
    : apiRequest<ServiceRequest[]>(
        `/requests${query}`,
        {},
        isServiceRequestList,
        handleStaffUnauthorized,
      );
}

export function reviewServiceRequest(
  requestId: string,
  payload: ServiceRequestDecisionPayload,
): Promise<ServiceRequestDetail> {
  return MOCK_API
    ? mockReviewServiceRequest(requestId, payload)
    : apiRequest<ServiceRequestDetail>(
        `/requests/${encodeURIComponent(requestId)}/review`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        isServiceRequestDetail,
        handleStaffUnauthorized,
      );
}

export function advanceServiceRequest(
  requestId: string,
  payload: ServiceRequestProgressPayload,
): Promise<ServiceRequestDetail> {
  return MOCK_API
    ? mockAdvanceServiceRequest(requestId, payload)
    : apiRequest<ServiceRequestDetail>(
        `/requests/${encodeURIComponent(requestId)}/progress`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        isServiceRequestDetail,
        handleStaffUnauthorized,
      );
}

export function sendRequestNotification(
  requestId: string,
  stage: CitizenNotificationStage,
  actorName?: string,
): Promise<ServiceRequestDetail> {
  return MOCK_API
    ? mockSendRequestNotification(requestId, stage, actorName)
    : apiRequest<ServiceRequestDetail>(
        `/requests/${encodeURIComponent(requestId)}/notify`,
        {
          method: "POST",
          body: JSON.stringify({ stage, actorName }),
        },
        isServiceRequestDetail,
        handleStaffUnauthorized,
      );
}

export const isMockApiEnabled = MOCK_API;

export function resetMockData(): void {
  if (!MOCK_API) return;

  resetQueueEngine();
  try {
    clearStaffSession();
  } catch {
    // The demo state reset still succeeds when browser storage is unavailable.
  }
}
