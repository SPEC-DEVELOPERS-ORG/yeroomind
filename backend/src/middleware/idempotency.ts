import type { NextFunction, Request, Response } from "express";
import { db } from "../config/db.js";
import { AppError } from "../utils/errors.js";

interface IdempotencyRow {
  key: string;
  actor_id: string;
  endpoint: string;
  status_code: number;
  response_body: unknown;
}

export async function idempotencyGuard(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const rawKey = req.header("Idempotency-Key")?.trim();
  if (!rawKey) {
    next();
    return;
  }

  if (rawKey.length > 128) {
    next(
      new AppError(
        400,
        "REQUEST_FAILED",
        "Idempotency-Key must be 128 characters or fewer.",
      ),
    );
    return;
  }

  const actorId = req.user?.userId ?? "anonymous";
  const endpoint = `${req.method} ${req.baseUrl}${req.path}`;

  try {
    const existing = (await db("idempotency_keys")
      .select("key", "actor_id", "endpoint", "status_code", "response_body")
      .where({ key: rawKey })
      .first()) as IdempotencyRow | undefined;

    if (existing) {
      if (existing.actor_id !== actorId || existing.endpoint !== endpoint) {
        next(
          new AppError(
            409,
            "REQUEST_FAILED",
            "Idempotency-Key was already used for a different request.",
          ),
        );
        return;
      }

      res.setHeader("X-Idempotency-Replayed", "true");
      res.status(existing.status_code).json(existing.response_body);
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        void db("idempotency_keys")
          .insert({
            key: rawKey,
            actor_id: actorId,
            endpoint,
            status_code: res.statusCode,
            response_body: JSON.stringify(body ?? null),
          })
          .onConflict("key")
          .ignore()
          .catch(() => {
            // Do not fail a completed HTTP response if idempotency persistence races.
          });
      }
      return originalJson(body);
    }) as Response["json"];

    next();
  } catch (error) {
    next(error);
  }
}
