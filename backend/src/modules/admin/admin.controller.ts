import type { NextFunction, Request, Response } from "express";
import type {
  CreateManagerInput,
  CreateOfficeInput,
  ResetPasswordInput,
  SetOfficeStatusInput,
  SetUserStatusInput,
} from "./admin.schema.js";
import {
  createOffice,
  createOfficeManager,
  getPlatformOverview,
  resetManagerPassword,
  setManagerActive,
  setOfficeActive,
} from "./admin.service.js";

export async function getOverviewController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const overview = await getPlatformOverview();
    res.status(200).json(overview);
  } catch (error) {
    next(error);
  }
}

export async function createOfficeController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const office = await createOffice(req.body as CreateOfficeInput);
    res.status(201).json(office);
  } catch (error) {
    next(error);
  }
}

export async function setOfficeStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const officeId = req.params.officeId as string;
    const { isActive } = req.body as SetOfficeStatusInput;
    const office = await setOfficeActive(officeId, isActive);
    res.status(200).json(office);
  } catch (error) {
    next(error);
  }
}

export async function createManagerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const manager = await createOfficeManager(req.body as CreateManagerInput);
    res.status(201).json(manager);
  } catch (error) {
    next(error);
  }
}

export async function setManagerStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.params.userId as string;
    const { isActive } = req.body as SetUserStatusInput;
    const manager = await setManagerActive(userId, isActive);
    res.status(200).json(manager);
  } catch (error) {
    next(error);
  }
}

export async function resetManagerPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.params.userId as string;
    const { password } = req.body as ResetPasswordInput;
    const manager = await resetManagerPassword(userId, password);
    res.status(200).json(manager);
  } catch (error) {
    next(error);
  }
}
