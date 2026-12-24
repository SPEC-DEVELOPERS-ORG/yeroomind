import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { idempotencyGuard } from "../../middleware/idempotency.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import {
  getSupervisorDataController,
  listRequestsController,
  notifyRequestController,
  progressRequestController,
  reviewRequestController,
  updateAnnouncementController,
  updateAutomationConfigController,
  updateSupervisorServiceController,
} from "./supervisor.controller.js";
import {
  announcementSchema,
  automationConfigSchema,
  notifyRequestSchema,
  progressRequestSchema,
  updateSupervisorServiceSchema,
} from "./supervisor.schema.js";

export const supervisorRouter = Router();

const STAFF_OPERATORS = ["SUPERVISOR", "BOOTH_OFFICER", "OFFICE_MANAGER"] as const;
const SUPERVISOR_LEVEL = ["SUPERVISOR", "OFFICE_MANAGER"] as const;

supervisorRouter.get(
  "/centers/current/supervisor",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  getSupervisorDataController,
);

supervisorRouter.put(
  "/services/:serviceId",
  requireAuth,
  requireRole(...SUPERVISOR_LEVEL),
  validate({ body: updateSupervisorServiceSchema }),
  updateSupervisorServiceController,
);

supervisorRouter.put(
  "/centers/current/announcement",
  requireAuth,
  requireRole(...SUPERVISOR_LEVEL),
  validate({ body: announcementSchema }),
  updateAnnouncementController,
);

supervisorRouter.patch(
  "/automation/config",
  requireAuth,
  requireRole(...SUPERVISOR_LEVEL),
  validate({ body: automationConfigSchema }),
  updateAutomationConfigController,
);

supervisorRouter.get(
  "/requests",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  listRequestsController,
);

supervisorRouter.post(
  "/requests/:requestId/review",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  idempotencyGuard,
  reviewRequestController,
);

supervisorRouter.post(
  "/requests/:requestId/progress",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  idempotencyGuard,
  validate({ body: progressRequestSchema }),
  progressRequestController,
);

supervisorRouter.post(
  "/requests/:requestId/notify",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  idempotencyGuard,
  validate({ body: notifyRequestSchema }),
  notifyRequestController,
);
