import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole, requireSameOffice } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import {
  createBoothController,
  createServiceController,
  createStaffController,
  getOverviewController,
  listBoothsController,
  listServicesController,
  listStaffController,
  resetStaffPasswordController,
  setBoothStatusController,
  setServiceStatusController,
  setStaffStatusController,
  updateBoothController,
  updateServiceController,
} from "./manager.controller.js";
import {
  createBoothSchema,
  createServiceSchema,
  createStaffSchema,
  managerBoothParamSchema,
  managerOfficeParamSchema,
  managerServiceParamSchema,
  managerUserParamSchema,
  resetStaffPasswordSchema,
  setBoothStatusSchema,
  setServiceStatusSchema,
  setStaffStatusSchema,
  updateBoothSchema,
  updateServiceSchema,
} from "./manager.schema.js";

export const managerRouter = Router();

const officeRouter = Router({ mergeParams: true });

officeRouter.use(requireAuth, requireRole("OFFICE_MANAGER"), requireSameOffice());

officeRouter.get(
  "/overview",
  validate({ params: managerOfficeParamSchema }),
  getOverviewController,
);

// Staff CRUD
officeRouter.get(
  "/staff",
  validate({ params: managerOfficeParamSchema }),
  listStaffController,
);
officeRouter.post(
  "/staff",
  validate({ params: managerOfficeParamSchema, body: createStaffSchema }),
  createStaffController,
);
officeRouter.patch(
  "/staff/:userId/status",
  validate({ params: managerUserParamSchema, body: setStaffStatusSchema }),
  setStaffStatusController,
);
officeRouter.patch(
  "/staff/:userId/password",
  validate({ params: managerUserParamSchema, body: resetStaffPasswordSchema }),
  resetStaffPasswordController,
);

// Services CRUD
officeRouter.get(
  "/services",
  validate({ params: managerOfficeParamSchema }),
  listServicesController,
);
officeRouter.post(
  "/services",
  validate({ params: managerOfficeParamSchema, body: createServiceSchema }),
  createServiceController,
);
officeRouter.put(
  "/services/:serviceId",
  validate({ params: managerServiceParamSchema, body: updateServiceSchema }),
  updateServiceController,
);
officeRouter.patch(
  "/services/:serviceId/status",
  validate({ params: managerServiceParamSchema, body: setServiceStatusSchema }),
  setServiceStatusController,
);

// Booths CRUD
officeRouter.get(
  "/booths",
  validate({ params: managerOfficeParamSchema }),
  listBoothsController,
);
officeRouter.post(
  "/booths",
  validate({ params: managerOfficeParamSchema, body: createBoothSchema }),
  createBoothController,
);
officeRouter.put(
  "/booths/:boothId",
  validate({ params: managerBoothParamSchema, body: updateBoothSchema }),
  updateBoothController,
);
officeRouter.patch(
  "/booths/:boothId/status",
  validate({ params: managerBoothParamSchema, body: setBoothStatusSchema }),
  setBoothStatusController,
);

managerRouter.use("/offices/:officeId", officeRouter);
