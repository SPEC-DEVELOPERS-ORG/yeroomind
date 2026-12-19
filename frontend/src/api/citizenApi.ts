import type {
  Center,
  JoinRequest,
  JoinResponse,
  PublicQueueData,
  Service,
  ServiceRequest,
  ServiceRequestDetail,
  SubmitServiceRequestPayload,
  SubmitServiceRequestResponse,
  Token,
} from "../types";
import {
  mockCancelToken,
  mockGetCenter,
  mockGetCenterServiceRequests,
  mockGetCenters,
  mockGetPublicQueue,
  mockGetServiceRequest,
  mockGetToken,
  mockJoinService,
  mockLookupServiceRequest,
  mockRescheduleToken,
  mockSubmitServiceRequest,
  resetMockCitizenData,
} from "./mockCitizenApi";
import { apiRequest } from "./httpClient";
import {
  isCenterListResponse,
  isCenterResponse,
  isJoinResponse,
  isPublicQueueData,
  isServiceRequestDetail,
  isServiceRequestList,
  isSubmitServiceRequestResponse,
  isToken,
} from "./apiSchemas";
import { resetQueueEngine } from "./queueEngine";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

export function getCenters(): Promise<Center[]> {
  return MOCK_API
    ? mockGetCenters()
    : apiRequest<Center[]>("/centers", {}, isCenterListResponse);
}

export function getCenter(
  code: string,
): Promise<{ center: Center; services: Service[] }> {
  return MOCK_API
    ? mockGetCenter(code)
    : apiRequest<{ center: Center; services: Service[] }>(
        `/centers/${encodeURIComponent(code)}`,
        {},
        isCenterResponse,
      );
}

export function getPublicQueue(code: string): Promise<PublicQueueData> {
  return MOCK_API
    ? mockGetPublicQueue(code)
    : apiRequest<PublicQueueData>(
        `/centers/${encodeURIComponent(code)}/queue`,
        {},
        isPublicQueueData,
      );
}

export function joinService(
  serviceId: string,
  request: JoinRequest,
): Promise<JoinResponse> {
  return MOCK_API
    ? mockJoinService(serviceId, request)
    : apiRequest<JoinResponse>(
        `/services/${encodeURIComponent(serviceId)}/join`,
        {
          method: "POST",
          body: JSON.stringify(request),
        },
        isJoinResponse,
      );
}

export function getToken(
  tokenId: string,
  accessSecret: string,
): Promise<Token> {
  const headers = { "X-Access-Secret": accessSecret };
  return MOCK_API
    ? mockGetToken(tokenId, accessSecret)
    : apiRequest<Token>(
        `/tokens/${encodeURIComponent(tokenId)}`,
        { headers },
        isToken,
      );
}

export function cancelToken(
  tokenId: string,
  accessSecret: string,
): Promise<Token> {
  const headers = { "X-Access-Secret": accessSecret };
  return MOCK_API
    ? mockCancelToken(tokenId, accessSecret)
    : apiRequest<Token>(
        `/tokens/${encodeURIComponent(tokenId)}/cancel`,
        { method: "PATCH", headers },
        isToken,
      );
}

export function rescheduleToken(
  tokenId: string,
  accessSecret: string,
): Promise<Token> {
  const headers = { "X-Access-Secret": accessSecret };
  return MOCK_API
    ? mockRescheduleToken(tokenId, accessSecret)
    : apiRequest<Token>(
        `/tokens/${encodeURIComponent(tokenId)}/reschedule`,
        { method: "PATCH", headers },
        isToken,
      );
}

export function submitServiceRequest(
  serviceId: string,
  payload: SubmitServiceRequestPayload,
): Promise<SubmitServiceRequestResponse> {
  return MOCK_API
    ? mockSubmitServiceRequest(serviceId, payload)
    : apiRequest<SubmitServiceRequestResponse>(
        `/services/${encodeURIComponent(serviceId)}/requests`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        isSubmitServiceRequestResponse,
      );
}

export function getServiceRequest(
  requestId: string,
  accessSecret: string,
): Promise<ServiceRequestDetail> {
  const headers = { "X-Access-Secret": accessSecret };
  return MOCK_API
    ? mockGetServiceRequest(requestId, accessSecret)
    : apiRequest<ServiceRequestDetail>(
        `/requests/${encodeURIComponent(requestId)}`,
        { headers },
        isServiceRequestDetail,
      );
}

export function lookupServiceRequest(
  requestCode: string,
  phoneLast4: string,
): Promise<SubmitServiceRequestResponse> {
  return MOCK_API
    ? mockLookupServiceRequest(requestCode, phoneLast4)
    : apiRequest<SubmitServiceRequestResponse>(
        "/requests/lookup",
        {
          method: "POST",
          body: JSON.stringify({
            requestCode: requestCode.trim().toUpperCase(),
            phoneLast4: phoneLast4.replace(/\D/g, ""),
          }),
        },
        isSubmitServiceRequestResponse,
      );
}

export function getCenterServiceRequests(
  centerCode: string,
): Promise<ServiceRequest[]> {
  return MOCK_API
    ? mockGetCenterServiceRequests(centerCode)
    : apiRequest<ServiceRequest[]>(
        `/centers/${encodeURIComponent(centerCode)}/requests`,
        {},
        isServiceRequestList,
      );
}

export const isMockApiEnabled = MOCK_API;

export function resetMockData(): void {
  if (!MOCK_API) return;

  resetMockCitizenData();
  resetQueueEngine();
}
