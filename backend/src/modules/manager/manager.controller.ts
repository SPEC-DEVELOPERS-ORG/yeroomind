import type { NextFunction, Request, Response } from "express";
import type { BoothStatus, ServiceStatus } from "../../utils/platformMappers.js";
import type {
  CreateBoothInput,
  CreateServiceInput,
  CreateStaffInput,
  UpdateBoothInput,
  UpdateServiceInput,
} from "./manager.schema.js";
import {
  createOfficeBooth,
  createOfficeService,
  createOfficeStaff,
  getOfficeManagerOverview,
  listOfficeBooths,
  listOfficeServices,
  listOfficeStaff,
  resetOfficeStaffPassword,
  setOfficeBoothStatus,
  setOfficeServiceStatus,
  setOfficeStaffActive,
  updateOfficeBooth,
  updateOfficeService,
} from "./manager.service.js";

export async function getOverviewController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const overview = await getOfficeManagerOverview(req.params.officeId as string);
    res.status(200).json(overview);
  } catch (error) {
    next(error);
  }
}

export async function listStaffController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const staff = await listOfficeStaff(req.params.officeId as string);
    res.status(200).json(staff);
  } catch (error) {
    next(error);
  }
}

export async function createStaffController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const staff = await createOfficeStaff(
      req.params.officeId as string,
      req.body as CreateStaffInput,
    );
    res.status(201).json(staff);
  } catch (error) {
    next(error);
  }
}

export async function setStaffStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { isActive } = req.body as { isActive: boolean };
    const staff = await setOfficeStaffActive(
      req.params.officeId as string,
      req.params.userId as string,
      isActive,
    );
    res.status(200).json(staff);
  } catch (error) {
    next(error);
  }
}

export async function resetStaffPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { password } = req.body as { password: string };
    const staff = await resetOfficeStaffPassword(
      req.params.officeId as string,
      req.params.userId as string,
      password,
    );
    res.status(200).json(staff);
  } catch (error) {
    next(error);
  }
}

export async function listServicesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const services = await listOfficeServices(req.params.officeId as string);
    res.status(200).json(services);
  } catch (error) {
    next(error);
  }
}

export async function createServiceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const service = await createOfficeService(
      req.params.officeId as string,
      req.body as CreateServiceInput,
    );
    res.status(201).json(service);
  } catch (error) {
    next(error);
  }
}

export async function updateServiceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const service = await updateOfficeService(
      req.params.officeId as string,
      req.params.serviceId as string,
      req.body as UpdateServiceInput,
    );
    res.status(200).json(service);
  } catch (error) {
    next(error);
  }
}

export async function setServiceStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { status } = req.body as { status: ServiceStatus };
    const service = await setOfficeServiceStatus(
      req.params.officeId as string,
      req.params.serviceId as string,
      status,
    );
    res.status(200).json(service);
  } catch (error) {
    next(error);
  }
}

export async function listBoothsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const booths = await listOfficeBooths(req.params.officeId as string);
    res.status(200).json(booths);
  } catch (error) {
    next(error);
  }
}

export async function createBoothController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const booth = await createOfficeBooth(
      req.params.officeId as string,
      req.body as CreateBoothInput,
    );
    res.status(201).json(booth);
  } catch (error) {
    next(error);
  }
}

export async function updateBoothController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const booth = await updateOfficeBooth(
      req.params.officeId as string,
      req.params.boothId as string,
      req.body as UpdateBoothInput,
    );
    res.status(200).json(booth);
  } catch (error) {
    next(error);
  }
}

export async function setBoothStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { status } = req.body as { status: BoothStatus };
    const booth = await setOfficeBoothStatus(
      req.params.officeId as string,
      req.params.boothId as string,
      status,
    );
    res.status(200).json(booth);
  } catch (error) {
    next(error);
  }
}
