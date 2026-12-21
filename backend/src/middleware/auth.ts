import type { CookieOptions, NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { db } from "../config/db.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

export type StaffRole =
  | "SUPER_ADMIN"
  | "OFFICE_MANAGER"
  | "SUPERVISOR"
  | "BOOTH_OFFICER";

export interface AuthenticatedStaff {
  userId: string;
  name: string;
  email: string;
  role: StaffRole;
  officeId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedStaff;
    }
  }
}

export const AUTH_COOKIE_NAME = "yeroomind_session";
export const AUTH_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const STAFF_ROLES = new Set<StaffRole>([
  "SUPER_ADMIN",
  "OFFICE_MANAGER",
  "SUPERVISOR",
  "BOOTH_OFFICER",
]);

function isAuthenticatedStaff(value: unknown): value is AuthenticatedStaff {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const payload = value as Record<string, unknown>;
  return (
    typeof payload.userId === "string" &&
    typeof payload.name === "string" &&
    typeof payload.email === "string" &&
    typeof payload.role === "string" &&
    STAFF_ROLES.has(payload.role as StaffRole) &&
    (payload.officeId === null || typeof payload.officeId === "string")
  );
}

export function signAuthToken(user: AuthenticatedStaff): string {
  return jwt.sign(
    {
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      officeId: user.officeId,
    },
    env.jwtSecret,
    { algorithm: "HS256", expiresIn: "12h" },
  );
}

export function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: env.nodeEnv === "production",
    maxAge: AUTH_TOKEN_TTL_MS,
    path: "/",
  };
}

interface ActiveStaffRow {
  id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  office_id: string | null;
  is_active: boolean;
  office_is_active: boolean | null;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof token !== "string" || !token.trim()) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
    return;
  }

  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    next(
      new AppError(401, "UNAUTHORIZED", "Session has expired. Please log in again."),
    );
    return;
  }

  if (!isAuthenticatedStaff(decoded)) {
    next(new AppError(401, "UNAUTHORIZED", "Invalid authentication session."));
    return;
  }

  try {
    const user = await db("staff_users as u")
      .leftJoin("offices as o", "o.id", "u.office_id")
      .select(
        "u.id",
        "u.full_name",
        "u.email",
        "u.role",
        "u.office_id",
        "u.is_active",
        "o.is_active as office_is_active",
      )
      .where("u.id", decoded.userId)
      .first<ActiveStaffRow>();

    if (!user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication session is no longer valid."));
      return;
    }

    if (!user.is_active) {
      next(new AppError(403, "FORBIDDEN", "Your account has been suspended."));
      return;
    }

    if (user.office_id !== null && user.office_is_active === false) {
      next(new AppError(403, "FORBIDDEN", "Your assigned office is currently deactivated."));
      return;
    }

    req.user = {
      userId: user.id,
      name: user.full_name,
      email: user.email,
      role: user.role,
      officeId: user.office_id,
    };
    next();
  } catch (error) {
    next(error);
  }
}
