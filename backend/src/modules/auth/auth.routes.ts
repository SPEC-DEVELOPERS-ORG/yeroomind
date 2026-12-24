import { Router } from "express";
import { loginRateLimiter } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { loginController, logoutController } from "./auth.controller.js";
import { loginSchema } from "./auth.schema.js";

export const authRouter = Router();

authRouter.post(
  "/login",
  validate({ body: loginSchema }),
  loginRateLimiter,
  loginController,
);
authRouter.post("/logout", logoutController);
