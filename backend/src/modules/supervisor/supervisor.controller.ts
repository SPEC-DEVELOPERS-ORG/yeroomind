import type { NextFunction, Request, Response } from "express";
import { db } from "../../config/db.js";
import { getCenterLocalDate } from "../../utils/dateTime.js";
import {
  emitQueueUpdated,
  emitRequestUpdated,
  emitTokenUpdated,
  triggerReadyNotificationsForService,
} from "../realtime/realtime.service.js";
import type {
  AutomationConfigInput,
  NotifyRequestInput,
  ProgressRequestInput,
  UpdateSupervisorServiceInput,
} from "./supervisor.schema.js";
import { validateReviewDecision } from "./supervisor.schema.js";
import {
  advanceServiceRequest,
  getSupervisorData,
  listStaffServiceRequests,
  reviewServiceRequest,
  sendRequestNotification,
  updateAutomationConfig,
  updateCenterAnnouncement,
  updateSupervisorService,
} from "./supervisor.service.js";

async function lookupOfficeCodeAndDate(
  officeId: string | null,
): Promise<{ code: string; today: string } | null> {
  if (!officeId) return null;
  const office = (await db("offices")
    .select("code", "timezone")
    .where({ id: officeId })
    .first()) as { code: string; timezone: string } | undefined;
  if (!office) return null;
  return {
    code: office.code,
    today: getCenterLocalDate(office.timezone),
  };
}

export async function getSupervisorDataController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const officeId =
      typeof req.query.officeId === "string" ? req.query.officeId : undefined;
    const data = await getSupervisorData(req.user!, officeId);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function updateSupervisorServiceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const service = await updateSupervisorService(
      req.user!,
      req.params.serviceId as string,
      req.body as UpdateSupervisorServiceInput,
    );
    void lookupOfficeCodeAndDate(req.user!.officeId)
      .then(async (info) => {
        if (!info) return;
        await emitQueueUpdated(info.code);
        await triggerReadyNotificationsForService(service.id, info.today);
      })
      .catch(() => undefined);
    res.status(200).json(service);
  } catch (error) {
    next(error);
  }
}

export async function updateAnnouncementController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { message } = req.body as { message: string };
    const announcement = await updateCenterAnnouncement(req.user!, message);
    void lookupOfficeCodeAndDate(req.user!.officeId)
      .then(async (info) => {
        if (!info) return;
        await emitQueueUpdated(info.code);
      })
      .catch(() => undefined);
    res.status(200).json(announcement);
  } catch (error) {
    next(error);
  }
}

export async function updateAutomationConfigController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const config = await updateAutomationConfig(
      req.user!,
      req.body as AutomationConfigInput,
    );
    void lookupOfficeCodeAndDate(req.user!.officeId)
      .then(async (info) => {
        if (!info) return;
        await emitQueueUpdated(info.code);
      })
      .catch(() => undefined);
    res.status(200).json(config);
  } catch (error) {
    next(error);
  }
}

export async function listRequestsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const centerCode =
      typeof req.query.centerCode === "string"
        ? req.query.centerCode
        : undefined;
    const requests = await listStaffServiceRequests(req.user!, centerCode);
    res.status(200).json(requests);
  } catch (error) {
    next(error);
  }
}

export async function reviewRequestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = validateReviewDecision(req.body);
    const detail = await reviewServiceRequest(
      req.user!,
      req.params.requestId as string,
      input,
    );
    void emitRequestUpdated(detail.request.centerCode, detail.request);
    if (detail.biometricToken) {
      void emitTokenUpdated(detail.request.centerCode, detail.biometricToken);
    }
    void emitQueueUpdated(detail.request.centerCode);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function progressRequestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const detail = await advanceServiceRequest(
      req.user!,
      req.params.requestId as string,
      req.body as ProgressRequestInput,
    );
    void emitRequestUpdated(detail.request.centerCode, detail.request);
    if (detail.activeToken) {
      void emitTokenUpdated(detail.request.centerCode, detail.activeToken);
    }
    void emitQueueUpdated(detail.request.centerCode);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function notifyRequestController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { stage } = req.body as NotifyRequestInput;
    const detail = await sendRequestNotification(
      req.user!,
      req.params.requestId as string,
      stage,
    );
    void emitRequestUpdated(detail.request.centerCode, detail.request);
    if (detail.activeToken) {
      void emitTokenUpdated(detail.request.centerCode, detail.activeToken);
    }
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}
