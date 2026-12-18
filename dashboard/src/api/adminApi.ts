import type { CreateOfficeManagerRequest, StaffUser } from "@shared/types/auth";
import type { CreateOfficeRequest, Office } from "@shared/types/center";
import { clearStaffSession } from "../utils/authStore";
import { apiRequest } from "@shared/api/httpClient";
import {
  createMockOffice,
  createMockOfficeManager,
  getMockPlatformOverview,
  resetMockUserPassword,
  setMockOfficeActive,
  setMockUserActive,
} from "./platformStore";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

export interface PlatformOverview {
  offices: Office[];
  managers: StaffUser[];
  totalStaffCount: number;
}

function handleUnauthorized(): void {
  clearStaffSession();
  window.dispatchEvent(new Event("yeroomind:session-expired"));
}

const isPlatformOverview = (value: unknown): value is PlatformOverview =>
  Boolean(value && typeof value === "object" && "offices" in value);

const isOffice = (value: unknown): value is Office =>
  Boolean(value && typeof value === "object" && "code" in value);

const isStaffUser = (value: unknown): value is StaffUser =>
  Boolean(value && typeof value === "object" && "email" in value);

export async function getPlatformOverview(): Promise<PlatformOverview> {
  if (MOCK_API) {
    return getMockPlatformOverview();
  }
  return apiRequest<PlatformOverview>(
    "/admin/overview",
    {},
    isPlatformOverview,
    handleUnauthorized,
  );
}

export async function createOffice(
  payload: CreateOfficeRequest,
): Promise<Office> {
  if (MOCK_API) {
    return createMockOffice(payload);
  }
  return apiRequest<Office>(
    "/admin/offices",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    isOffice,
    handleUnauthorized,
  );
}

export async function setOfficeActive(
  officeId: string,
  isActive: boolean,
): Promise<Office> {
  if (MOCK_API) {
    return setMockOfficeActive(officeId, isActive);
  }
  return apiRequest<Office>(
    `/admin/offices/${encodeURIComponent(officeId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
    isOffice,
    handleUnauthorized,
  );
}

export async function createOfficeManager(
  payload: CreateOfficeManagerRequest,
): Promise<StaffUser> {
  if (MOCK_API) {
    return createMockOfficeManager(payload);
  }
  return apiRequest<StaffUser>(
    "/admin/managers",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    isStaffUser,
    handleUnauthorized,
  );
}

export async function setManagerActive(
  userId: string,
  isActive: boolean,
): Promise<StaffUser> {
  if (MOCK_API) {
    return setMockUserActive(userId, isActive);
  }
  return apiRequest<StaffUser>(
    `/admin/managers/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
    isStaffUser,
    handleUnauthorized,
  );
}

export async function resetManagerPassword(
  userId: string,
  password: string,
): Promise<StaffUser> {
  if (MOCK_API) {
    return resetMockUserPassword(userId, password);
  }
  return apiRequest<StaffUser>(
    `/admin/managers/${encodeURIComponent(userId)}/password`,
    {
      method: "PATCH",
      body: JSON.stringify({ password }),
    },
    isStaffUser,
    handleUnauthorized,
  );
}
