import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import {
  createManagerController,
  createOfficeController,
  getOverviewController,
  resetManagerPasswordController,
  setManagerStatusController,
  setOfficeStatusController,
} from "./admin.controller.js";
import {
  createManagerSchema,
  createOfficeSchema,
  officeIdParamSchema,
  resetPasswordSchema,
  setOfficeStatusSchema,
  setUserStatusSchema,
  userIdParamSchema,
} from "./admin.schema.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("SUPER_ADMIN"));

adminRouter.get("/overview", getOverviewController);
adminRouter.post(
  "/offices",
  validate({ body: createOfficeSchema }),
  createOfficeController,
);
adminRouter.patch(
  "/offices/:officeId/status",
  validate({ params: officeIdParamSchema, body: setOfficeStatusSchema }),
  setOfficeStatusController,
);
adminRouter.post(
  "/managers",
  validate({ body: createManagerSchema }),
  createManagerController,
);
adminRouter.patch(
  "/managers/:userId/status",
  validate({ params: userIdParamSchema, body: setUserStatusSchema }),
  setManagerStatusController,
);
adminRouter.patch(
  "/managers/:userId/password",
  validate({ params: userIdParamSchema, body: resetPasswordSchema }),
  resetManagerPasswordController,
);
