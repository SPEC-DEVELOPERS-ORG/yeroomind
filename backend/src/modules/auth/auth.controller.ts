import type { NextFunction, Request, Response } from "express";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  signAuthToken,
} from "../../middleware/auth.js";
import type { LoginInput } from "./auth.schema.js";
import { loginWithCredentials } from "./auth.service.js";

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password } = req.body as LoginInput;
    const user = await loginWithCredentials(email, password);
    const token = signAuthToken(user);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(200).json({
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      officeId: user.officeId,
    });
  } catch (error) {
    next(error);
  }
}

export function logoutController(_req: Request, res: Response): void {
  const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
  res.status(204).send().json({ msg: "Logout Successfully" });
}
