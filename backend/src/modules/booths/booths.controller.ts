import type { NextFunction, Request, Response } from "express";
import { db } from "../../config/db.js";
import { getCenterLocalDate } from "../../utils/dateTime.js";
import type { BoothStatus } from "../../utils/platformMappers.js";
import { getServiceRequestDtoById } from "../citizen/citizen.service.js";
import {
  emitQueueUpdated,
  emitRequestUpdated,
  emitTokenCalled,
  emitTokenUpdated,
  triggerReadyNotificationsForService,
} from "../realtime/realtime.service.js";
import type { TokenActionInput } from "./booths.schema.js";
import {
  applyTokenAction,
  callNextForBooth,
  callNextForService,
  setBoothStatus,
} from "./booths.service.js";

async function broadcastRequestIfLinked(
  centerCode: string,
  requestId: string | undefined,
): Promise<void> {
  if (!requestId) return;
  try {
    const reqDto = await getServiceRequestDtoById(requestId);
    await emitRequestUpdated(centerCode, reqDto);
  } catch {
    // Ignore broadcast lookup errors after commit.
  }
}

export async function setBoothStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { status } = req.body as { status: BoothStatus };
    const booth = await setBoothStatus(
      req.user!,
      req.params.boothId as string,
      status,
    );
    void db("offices")
      .select("code", "timezone")
      .where({ id: booth.centerId })
      .first<{ code: string; timezone: string }>()
      .then(async (office) => {
        if (!office) return;
        await emitQueueUpdated(office.code);
        if (booth.status === "ACTIVE") {
          await triggerReadyNotificationsForService(
            booth.serviceId,
            getCenterLocalDate(office.timezone),
          );
        }
      })
      .catch(() => undefined);
    res.status(200).json(booth);
  } catch (error) {
    next(error);
  }
}

export async function callNextForServiceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = await callNextForService(
      req.user!,
      req.params.serviceId as string,
    );
    if (token) {
      void emitTokenCalled(token.centerCode, token);
      void emitTokenUpdated(token.centerCode, token);
      void emitQueueUpdated(token.centerCode);
      void broadcastRequestIfLinked(token.centerCode, token.requestId);
      void triggerReadyNotificationsForService(token.serviceId, token.serviceDate);
    }
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}

export async function callNextForBoothController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = await callNextForBooth(
      req.user!,
      req.params.boothId as string,
    );
    if (token) {
      void emitTokenCalled(token.centerCode, token);
      void emitTokenUpdated(token.centerCode, token);
      void emitQueueUpdated(token.centerCode);
      void broadcastRequestIfLinked(token.centerCode, token.requestId);
      void triggerReadyNotificationsForService(token.serviceId, token.serviceDate);
    }
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}

export async function tokenActionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { action } = req.body as TokenActionInput;
    const token = await applyTokenAction(
      req.user!,
      req.params.tokenId as string,
      action,
    );
    if (action === "CALL_TOKEN" || action === "RECALL") {
      void emitTokenCalled(token.centerCode, token);
    }
    void emitTokenUpdated(token.centerCode, token);
    void emitQueueUpdated(token.centerCode);
    void broadcastRequestIfLinked(token.centerCode, token.requestId);
    void triggerReadyNotificationsForService(token.serviceId, token.serviceDate);
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}
