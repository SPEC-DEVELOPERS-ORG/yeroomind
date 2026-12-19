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
  engineCancelByCitizen,
  engineGetCenter,
  engineGetCenters,
  engineGetServiceRequest,
  engineGetToken,
  engineJoin,
  engineListServiceRequests,
  engineLookupServiceRequest,
  enginePublicQueue,
  engineRescheduleByCitizen,
  engineSubmitServiceRequest,
} from "./queueEngine";
import {
  clearStoredRequestAccess,
  clearStoredTicketAccess,
  readStoredTicketAccess,
} from "../utils/ticketStorage";

const wait = (milliseconds = 200) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

export async function mockGetCenters(): Promise<Center[]> {
  await wait(120);
  return engineGetCenters();
}

export async function mockGetCenter(
  code: string,
): Promise<{ center: Center; services: Service[] }> {
  await wait();
  return engineGetCenter(code);
}

export async function mockGetPublicQueue(
  centerCode: string,
): Promise<PublicQueueData> {
  await wait(120);
  return enginePublicQueue(centerCode);
}

export async function mockJoinService(
  serviceId: string,
  request: JoinRequest,
): Promise<JoinResponse> {
  await wait();
  const stored = readStoredTicketAccess();
  return engineJoin(serviceId, request, stored?.tokenId);
}

export async function mockGetToken(
  tokenId: string,
  accessSecret?: string,
): Promise<Token> {
  await wait(150);
  return engineGetToken(tokenId, accessSecret);
}

export async function mockCancelToken(
  tokenId: string,
  accessSecret: string,
): Promise<Token> {
  await wait();
  return engineCancelByCitizen(tokenId, accessSecret);
}

export async function mockRescheduleToken(
  tokenId: string,
  accessSecret: string,
): Promise<Token> {
  await wait();
  return engineRescheduleByCitizen(tokenId, accessSecret);
}

export async function mockSubmitServiceRequest(
  serviceId: string,
  payload: SubmitServiceRequestPayload,
): Promise<SubmitServiceRequestResponse> {
  await wait();
  return engineSubmitServiceRequest(serviceId, payload);
}

export async function mockGetServiceRequest(
  requestId: string,
  accessSecret?: string,
): Promise<ServiceRequestDetail> {
  await wait(120);
  return engineGetServiceRequest(requestId, accessSecret);
}

export async function mockLookupServiceRequest(
  requestCode: string,
  phoneLast4: string,
): Promise<SubmitServiceRequestResponse> {
  await wait(150);
  return engineLookupServiceRequest(requestCode, phoneLast4);
}

export async function mockGetCenterServiceRequests(
  centerCode: string,
): Promise<ServiceRequest[]> {
  await wait(120);
  return engineListServiceRequests(centerCode);
}

export function resetMockCitizenData(): void {
  clearStoredTicketAccess();
  clearStoredRequestAccess();
}
