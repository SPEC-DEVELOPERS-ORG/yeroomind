import { Router } from "express";
import { joinRateLimiter } from "../../middleware/rateLimit.js";
import { requireCitizenAccess } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import {
  cancelTokenController,
  getCenterController,
  getPublicQueueController,
  getServiceRequestController,
  getTokenController,
  joinServiceController,
  listCenterRequestsController,
  listCentersController,
  lookupServiceRequestController,
  rescheduleTokenController,
  submitServiceRequestController,
} from "./citizen.controller.js";
import { centerCodeParamSchema } from "./citizen.schema.js";

export const citizenRouter = Router();

// Centers & public queue display
citizenRouter.get("/centers", listCentersController);
citizenRouter.get(
  "/centers/:code",
  validate({ params: centerCodeParamSchema }),
  getCenterController,
);
citizenRouter.get(
  "/centers/:code/queue",
  validate({ params: centerCodeParamSchema }),
  getPublicQueueController,
);
citizenRouter.get(
  "/centers/:code/requests",
  validate({ params: centerCodeParamSchema }),
  listCenterRequestsController,
);

// Citizen service requests (no ticket issued yet)
citizenRouter.post(
  "/services/:serviceId/requests",
  joinRateLimiter,
  submitServiceRequestController,
);
citizenRouter.post("/requests/lookup", lookupServiceRequestController);
citizenRouter.get(
  "/requests/:requestId",
  requireCitizenAccess,
  getServiceRequestController,
);

// Direct queue join & citizen token actions
citizenRouter.post(
  "/services/:serviceId/join",
  joinRateLimiter,
  joinServiceController,
);
citizenRouter.get(
  "/tokens/:tokenId",
  requireCitizenAccess,
  getTokenController,
);
citizenRouter.patch(
  "/tokens/:tokenId/cancel",
  requireCitizenAccess,
  cancelTokenController,
);
citizenRouter.patch(
  "/tokens/:tokenId/reschedule",
  requireCitizenAccess,
  rescheduleTokenController,
);
