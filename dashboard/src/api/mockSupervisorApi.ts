import type {
  Booth,
  BoothStatus,
  CenterAnnouncement,
  PublicQueueData,
  QueueAutomationConfig,
  Service,
  ServiceStatus,
  ServiceUpdate,
  SupervisorData,
  SupervisorTokenAction,
  Token,
} from "@shared/types";
import {
  engineCallNext,
  engineGetCenter,
  enginePublicQueue,
  engineSetBoothStatus,
  engineSetServiceStatus,
  engineSupervisorData,
  engineTokenAction,
  engineUpdateAnnouncement,
  engineUpdateConfig,
  engineUpdateService,
} from "@shared/api/queueEngine";

const wait = (milliseconds = 250) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

export async function mockGetSupervisorData(): Promise<SupervisorData> {
  await wait();
  return engineSupervisorData();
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
