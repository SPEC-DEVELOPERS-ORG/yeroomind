import type { NextFunction, Request, Response } from "express";
import type { BoothStatus } from "../../utils/platformMappers.js";
import type { TokenActionInput } from "./booths.schema.js";
import {
  applyTokenAction,
  callNextForBooth,
  callNextForService,
  setBoothStatus,
} from "./booths.service.js";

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
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
}
