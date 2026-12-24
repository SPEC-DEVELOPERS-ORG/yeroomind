import type { NextFunction, Request, Response } from "express";
import {
  emitQueueUpdated,
  emitRequestUpdated,
  emitTokenUpdated,
  triggerReadyNotificationsForService,
} from "../realtime/realtime.service.js";
import {
  validateApplicantSubmission,
  validateLookupInput,
} from "./citizen.schema.js";
import {
  cancelCitizenToken,
  enrichTokenById,
  getCenterWithServices,
  getCitizenToken,
  getPublicQueue,
  getServiceRequestDetail,
  joinServiceQueue,
  listCenterServiceRequests,
  listCenters,
  lookupServiceRequest,
  rescheduleCitizenToken,
  submitServiceRequest,
} from "./citizen.service.js";

export async function listCentersController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const centers = await listCenters();
    res.status(200).json(centers);
  } catch (error) {
    next(error);
  }
}

export async function getCenterController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await getCenterWithServices(req.params.code as string);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getPublicQueueController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const queue = await getPublicQueue(req.params.code as string);
    res.status(200).json(queue);
  } catch (error) {
    next(error);
  }
}

export async function listCenterRequestsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const requests = await listCenterServiceRequests(req.params.code as string);
    res.status(200).json(requests);
  } catch (error) {
    next(error);
  }
}

export async function submitServiceRequestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = validateApplicantSubmission(req.body, true);
    const result = await submitServiceRequest(
      req.params.serviceId as string,
      input,
    );
    void emitRequestUpdated(result.request.centerCode, result.request);
    void emitQueueUpdated(result.request.centerCode);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function lookupServiceRequestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = validateLookupInput(req.body);
    const result = await lookupServiceRequest(input);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getServiceRequestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const detail = await getServiceRequestDetail(req.params.requestId as string);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function joinServiceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = validateApplicantSubmission(req.body, false);
    const result = await joinServiceQueue(req.params.serviceId as string, input);
    void enrichTokenById(result.tokenId)
      .then(async (token) => {
        await emitTokenUpdated(token.centerCode, token);
        await emitQueueUpdated(token.centerCode);
      })
      .catch(() => undefined);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getTokenController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = await getCitizenToken(req.params.tokenId as string);
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}

export async function cancelTokenController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = await cancelCitizenToken(req.params.tokenId as string);
    void emitTokenUpdated(token.centerCode, token);
    void emitQueueUpdated(token.centerCode);
    void triggerReadyNotificationsForService(token.serviceId, token.serviceDate);
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}

export async function rescheduleTokenController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = await rescheduleCitizenToken(req.params.tokenId as string);
    void emitTokenUpdated(token.centerCode, token);
    void emitQueueUpdated(token.centerCode);
    void triggerReadyNotificationsForService(token.serviceId, token.serviceDate);
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}
