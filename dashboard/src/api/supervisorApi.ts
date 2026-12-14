import type {
  Booth,
  BoothStatus,
  CenterAnnouncement,
  QueueAutomationConfig,
  Service,
  ServiceUpdate,
  SupervisorData,
  SupervisorTokenAction,
  Token,
} from "@shared/types";
import { clearStaffSession } from "../utils/authStore";
import {
  mockCallNext,
  mockGetSupervisorData,
  mockSetBoothStatus as mockSetSupervisorBoothStatus,
  mockSetServiceStatus,
  mockTokenAction,
  mockUpdateAnnouncement,
  mockUpdateAutomationConfig,
  mockUpdateService,
} from "./mockSupervisorApi";
import { apiRequest } from "@shared/api/httpClient";
import {
  isBooth,
  isCenterAnnouncement,
  isQueueAutomationConfig,
  isService,
  isSupervisorData,
  isToken,
  isTokenOrNull,
} from "@shared/api/apiSchemas";
import { resetQueueEngine } from "@shared/api/queueEngine";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

function handleStaffUnauthorized(): void {
  clearStaffSession();
  window.dispatchEvent(new Event("yeroomind:session-expired"));
}

export function getSupervisorData(): Promise<SupervisorData> {
  return MOCK_API
    ? mockGetSupervisorData()
    : apiRequest<SupervisorData>(
        "/centers/current/supervisor",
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
