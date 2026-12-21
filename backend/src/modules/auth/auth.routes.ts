import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { loginController, logoutController } from "./auth.controller.js";
import { loginSchema } from "./auth.schema.js";

export const authRouter = Router();

authRouter.post("/login", validate({ body: loginSchema }), loginController);
authRouter.post("/logout", logoutController);
