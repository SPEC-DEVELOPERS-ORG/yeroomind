import type { NextFunction, Request, Response } from "express";
import { db } from "../config/db.js";
import { verifyAccessSecret } from "../utils/crypto.js";
import { AppError } from "../utils/errors.js";
import type { StaffRole } from "./auth.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function requireRole(...roles: StaffRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action.",
        ),
      );
      return;
    }
    next();
  };
}

export function requireSameOffice(
  resolveOfficeId: (req: Request) => string | undefined = (req) =>
    getParam(req.params.officeId),
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
      return;
    }

    const targetOfficeId = resolveOfficeId(req);
    if (!targetOfficeId || !req.user.officeId || targetOfficeId !== req.user.officeId) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have access to this office.",
        ),
      );
      return;
    }

    next();
  };
}

export async function requireCitizenAccess(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const accessSecret = req.header("X-Access-Secret")?.trim();
    if (!accessSecret) {
      next(
        new AppError(
          401,
          "UNAUTHORIZED",
          "Missing X-Access-Secret header.",
        ),
      );
      return;
    }

    const tokenId = getParam(req.params.tokenId);
    if (tokenId !== undefined) {
      if (!UUID_REGEX.test(tokenId)) {
        next(new AppError(404, "TOKEN_NOT_FOUND", "Token not found."));
        return;
      }

      const token = await db("queue_tokens")
        .select("id", "access_hash", "request_id")
        .where({ id: tokenId })
        .first<{
          id: string;
          access_hash: string;
          request_id: string | null;
        }>();

      if (!token) {
        next(new AppError(404, "TOKEN_NOT_FOUND", "Token not found."));
        return;
      }

      if (verifyAccessSecret(accessSecret, token.access_hash)) {
        next();
        return;
      }

      if (token.request_id) {
        const parentRequest = await db("service_requests")
          .select("access_hash")
          .where({ id: token.request_id })
          .first<{ access_hash: string }>();

        if (
          parentRequest &&
          verifyAccessSecret(accessSecret, parentRequest.access_hash)
        ) {
          next();
          return;
        }
      }

      next(new AppError(403, "FORBIDDEN", "Invalid access secret for this token."));
      return;
    }

    const requestId = getParam(req.params.requestId);
    if (requestId !== undefined) {
      if (!UUID_REGEX.test(requestId)) {
        next(new AppError(404, "REQUEST_NOT_FOUND", "Service request not found."));
        return;
      }

      const requestRow = await db("service_requests")
        .select("id", "access_hash")
        .where({ id: requestId })
        .first<{ id: string; access_hash: string }>();

      if (!requestRow) {
        next(new AppError(404, "REQUEST_NOT_FOUND", "Service request not found."));
        return;
      }

      if (!verifyAccessSecret(accessSecret, requestRow.access_hash)) {
        next(
          new AppError(
            403,
            "FORBIDDEN",
            "Invalid access secret for this service request.",
          ),
        );
        return;
      }

      next();
      return;
    }

    next(new AppError(401, "UNAUTHORIZED", "Unable to verify citizen access."));
  } catch (error) {
    next(error);
  }
}
