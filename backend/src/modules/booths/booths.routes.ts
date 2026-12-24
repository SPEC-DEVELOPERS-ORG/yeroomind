import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { idempotencyGuard } from "../../middleware/idempotency.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import {
  callNextForBoothController,
  callNextForServiceController,
  setBoothStatusController,
  tokenActionController,
} from "./booths.controller.js";
import { boothStatusSchema, tokenActionSchema } from "./booths.schema.js";

export const boothsRouter = Router();

const STAFF_OPERATORS = ["SUPERVISOR", "BOOTH_OFFICER", "OFFICE_MANAGER"] as const;

boothsRouter.patch(
  "/booths/:boothId/status",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  validate({ body: boothStatusSchema }),
  setBoothStatusController,
);

boothsRouter.post(
  "/services/:serviceId/call-next",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  idempotencyGuard,
  callNextForServiceController,
);

boothsRouter.post(
  "/booths/:boothId/call-next",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  idempotencyGuard,
  callNextForBoothController,
);

boothsRouter.post(
  "/tokens/:tokenId/actions",
  requireAuth,
  requireRole(...STAFF_OPERATORS),
  idempotencyGuard,
  validate({ body: tokenActionSchema }),
  tokenActionController,
);
