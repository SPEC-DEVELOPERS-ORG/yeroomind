import type {
  Booth,
  BoothStatus,
  CenterAnnouncement,
  CitizenNotificationStage,
  PublicQueueData,
  QueueAutomationConfig,
  Service,
  ServiceRequest,
  ServiceRequestDecisionPayload,
  ServiceRequestDetail,
  ServiceRequestProgressPayload,
  ServiceStatus,
  ServiceUpdate,
  SupervisorData,
  SupervisorTokenAction,
  Token,
} from "../types";
import {
  engineAdvanceServiceRequest,
  engineCallNext,
  engineGetCenter,
  engineListServiceRequests,
  enginePublicQueue,
  engineReviewServiceRequest,
  engineSendRequestNotification,
  engineSetBoothStatus,
  engineSetServiceStatus,
  engineSupervisorData,
  engineTokenAction,
  engineUpdateAnnouncement,
  engineUpdateConfig,
  engineUpdateService,
} from "./queueEngine";

const wait = (milliseconds = 250) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

export async function mockGetSupervisorData(
  officeId?: string | null,
): Promise<SupervisorData> {
  await wait();
  return engineSupervisorData(officeId);
}

export async function mockGetPublicQueue(
  centerCode: string,
): Promise<PublicQueueData> {
  await wait(120);
  return enginePublicQueue(centerCode);
}

export async function mockUpdateService(
  serviceId: string,
  patch: ServiceUpdate,
): Promise<Service> {
  await wait();
  return engineUpdateService(serviceId, patch);
}

export async function mockSetServiceStatus(
  serviceId: string,
  status: ServiceStatus,
): Promise<Service> {
  await wait();
  return engineSetServiceStatus(serviceId, status);
}

export async function mockSetBoothStatus(
  boothId: string,
  status: BoothStatus,
): Promise<Booth> {
  await wait();
  return engineSetBoothStatus(boothId, status);
}

export async function mockCallNext(serviceId: string): Promise<Token | null> {
  await wait();
  return engineCallNext(serviceId);
}

export async function mockTokenAction(
  tokenId: string,
  action: SupervisorTokenAction,
): Promise<Token> {
  await wait();
  return engineTokenAction(tokenId, action);
}

export async function mockUpdateAutomationConfig(
  patch: Partial<QueueAutomationConfig>,
): Promise<QueueAutomationConfig> {
  await wait();
  return engineUpdateConfig(patch);
}

export async function mockUpdateAnnouncement(
  message: string,
): Promise<CenterAnnouncement | null> {
  await wait();
  return engineUpdateAnnouncement(message);
}

export async function mockGetCenterSummary(centerCode: string) {
  await wait();
  return engineGetCenter(centerCode);
}

export async function mockListServiceRequests(
  centerCode?: string,
): Promise<ServiceRequest[]> {
  await wait(120);
  return engineListServiceRequests(centerCode);
}

export async function mockReviewServiceRequest(
  requestId: string,
  payload: ServiceRequestDecisionPayload,
): Promise<ServiceRequestDetail> {
  await wait();
  return engineReviewServiceRequest(requestId, payload);
}

export async function mockAdvanceServiceRequest(
  requestId: string,
  payload: ServiceRequestProgressPayload,
): Promise<ServiceRequestDetail> {
  await wait();
  return engineAdvanceServiceRequest(requestId, payload);
}

export async function mockSendRequestNotification(
  requestId: string,
  stage: CitizenNotificationStage,
  actorName?: string,
): Promise<ServiceRequestDetail> {
  await wait(120);
  return engineSendRequestNotification(requestId, stage, actorName);
}
