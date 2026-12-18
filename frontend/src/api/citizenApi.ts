import type {
  Center,
  JoinRequest,
  JoinResponse,
  PublicQueueData,
  Service,
  Token,
} from "@shared/types";
import {
  mockCancelToken,
  mockGetCenter,
  mockGetCenters,
  mockGetPublicQueue,
  mockGetToken,
  mockJoinService,
  mockRescheduleToken,
  resetMockCitizenData,
} from "./mockCitizenApi";
import { apiRequest } from "@shared/api/httpClient";
import {
  isCenterListResponse,
  isCenterResponse,
  isJoinResponse,
  isPublicQueueData,
  isToken,
} from "@shared/api/apiSchemas";
import { resetQueueEngine } from "@shared/api/queueEngine";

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

export const isMockApiEnabled = MOCK_API;

export function resetMockData(): void {
  if (!MOCK_API) return;

  resetMockCitizenData();
  resetQueueEngine();
}
