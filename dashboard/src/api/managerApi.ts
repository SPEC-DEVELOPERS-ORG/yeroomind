import type { CreateOfficeStaffRequest, StaffUser } from "@shared/types/auth";
import type {
  Booth,
  BoothStatus,
  BoothUpdate,
  CreateBoothRequest,
} from "@shared/types/booth";
import type { Office } from "@shared/types/center";
import type {
  CreateServiceRequest,
  Service,
  ServiceStatus,
  ServiceUpdate,
} from "@shared/types/service";
import { clearStaffSession } from "../utils/authStore";
import {
  isBooth,
  isBoothList,
  isOffice,
  isService,
  isServiceList,
  isStaffUser,
  isStaffUserList,
  type ResponseGuard,
} from "@shared/api/apiSchemas";
import { apiRequest } from "@shared/api/httpClient";
import {
  createMockOfficeBooth,
  createMockOfficeService,
  createMockOfficeStaff,
  getMockOfficeManagerOverview,
  listMockOfficeBooths,
  listMockOfficeServices,
  listMockOfficeStaff,
  resetMockOfficeStaffPassword,
  setMockOfficeBoothStatus,
  setMockOfficeServiceStatus,
  setMockOfficeStaffActive,
  updateMockOfficeBooth,
  updateMockOfficeService,
} from "./platformStore";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

export interface OfficeManagerOverview {
  office: Office;
  staff: StaffUser[];
  services: Service[];
  booths: Booth[];
}

const isOfficeManagerOverview: ResponseGuard<OfficeManagerOverview> = (
  value,
): value is OfficeManagerOverview =>
  Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      isOffice((value as Partial<OfficeManagerOverview>).office) &&
      isStaffUserList((value as Partial<OfficeManagerOverview>).staff) &&
      isServiceList((value as Partial<OfficeManagerOverview>).services) &&
      isBoothList((value as Partial<OfficeManagerOverview>).booths),
  );

function requireOfficeId(officeId: string | null | undefined): string {
  if (!officeId || !officeId.trim()) {
    throw {
      status: 403,
      code: "FORBIDDEN",
      message: "No office is assigned to this Office Manager account.",
    };
  }
  return officeId;
}

function handleUnauthorized(): void {
  clearStaffSession();
  window.dispatchEvent(new Event("yeroomind:session-expired"));
}

export async function getOfficeManagerOverview(
  officeId: string | null | undefined,
): Promise<OfficeManagerOverview> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return getMockOfficeManagerOverview(scopedOfficeId);
  }
  return apiRequest<OfficeManagerOverview>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/overview`,
    {},
    isOfficeManagerOverview,
    handleUnauthorized,
  );
}

export async function listOfficeStaff(
  officeId: string | null | undefined,
): Promise<StaffUser[]> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return listMockOfficeStaff(scopedOfficeId);
  }
  return apiRequest<StaffUser[]>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/staff`,
    {},
    isStaffUserList,
    handleUnauthorized,
  );
}

export async function createOfficeStaff(
  officeId: string | null | undefined,
  payload: CreateOfficeStaffRequest,
): Promise<StaffUser> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return createMockOfficeStaff(scopedOfficeId, payload);
  }
  return apiRequest<StaffUser>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/staff`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    isStaffUser,
    handleUnauthorized,
  );
}

export async function setOfficeStaffActive(
  officeId: string | null | undefined,
  userId: string,
  isActive: boolean,
): Promise<StaffUser> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return setMockOfficeStaffActive(scopedOfficeId, userId, isActive);
  }
  return apiRequest<StaffUser>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/staff/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
    isStaffUser,
    handleUnauthorized,
  );
}

export async function resetOfficeStaffPassword(
  officeId: string | null | undefined,
  userId: string,
  password: string,
): Promise<StaffUser> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return resetMockOfficeStaffPassword(scopedOfficeId, userId, password);
  }
  return apiRequest<StaffUser>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/staff/${encodeURIComponent(userId)}/password`,
    {
      method: "PATCH",
      body: JSON.stringify({ password }),
    },
    isStaffUser,
    handleUnauthorized,
  );
}

export async function listOfficeServices(
  officeId: string | null | undefined,
): Promise<Service[]> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return listMockOfficeServices(scopedOfficeId);
  }
  return apiRequest<Service[]>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/services`,
    {},
    isServiceList,
    handleUnauthorized,
  );
}

export async function createOfficeService(
  officeId: string | null | undefined,
  payload: CreateServiceRequest,
): Promise<Service> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return createMockOfficeService(scopedOfficeId, payload);
  }
  return apiRequest<Service>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/services`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    isService,
    handleUnauthorized,
  );
}

export async function updateOfficeService(
  officeId: string | null | undefined,
  serviceId: string,
  patch: ServiceUpdate,
): Promise<Service> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return updateMockOfficeService(scopedOfficeId, serviceId, patch);
  }
  return apiRequest<Service>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/services/${encodeURIComponent(serviceId)}`,
    {
      method: "PUT",
      body: JSON.stringify(patch),
    },
    isService,
    handleUnauthorized,
  );
}

export async function setOfficeServiceStatus(
  officeId: string | null | undefined,
  serviceId: string,
  status: ServiceStatus,
): Promise<Service> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return setMockOfficeServiceStatus(scopedOfficeId, serviceId, status);
  }
  return apiRequest<Service>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/services/${encodeURIComponent(serviceId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
    isService,
    handleUnauthorized,
  );
}

export async function listOfficeBooths(
  officeId: string | null | undefined,
): Promise<Booth[]> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return listMockOfficeBooths(scopedOfficeId);
  }
  return apiRequest<Booth[]>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/booths`,
    {},
    isBoothList,
    handleUnauthorized,
  );
}

export async function createOfficeBooth(
  officeId: string | null | undefined,
  payload: CreateBoothRequest,
): Promise<Booth> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return createMockOfficeBooth(scopedOfficeId, payload);
  }
  return apiRequest<Booth>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/booths`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    isBooth,
    handleUnauthorized,
  );
}

export async function updateOfficeBooth(
  officeId: string | null | undefined,
  boothId: string,
  patch: BoothUpdate,
): Promise<Booth> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return updateMockOfficeBooth(scopedOfficeId, boothId, patch);
  }
  return apiRequest<Booth>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/booths/${encodeURIComponent(boothId)}`,
    {
      method: "PUT",
      body: JSON.stringify(patch),
    },
    isBooth,
    handleUnauthorized,
  );
}

export async function setOfficeBoothStatus(
  officeId: string | null | undefined,
  boothId: string,
  status: BoothStatus,
): Promise<Booth> {
  const scopedOfficeId = requireOfficeId(officeId);
  if (MOCK_API) {
    return setMockOfficeBoothStatus(scopedOfficeId, boothId, status);
  }
  return apiRequest<Booth>(
    `/manager/offices/${encodeURIComponent(scopedOfficeId)}/booths/${encodeURIComponent(boothId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
    isBooth,
    handleUnauthorized,
  );
}
