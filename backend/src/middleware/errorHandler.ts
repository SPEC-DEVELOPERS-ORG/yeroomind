import type { NextFunction, Request, Response } from "express";
import pino from "pino";
import { AppError } from "../utils/errors.js";

const logger = pino({ name: "yeroomind-error-handler" });

interface PgLikeError {
  code?: string;
  detail?: string;
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    code: "NOT_FOUND",
    message: "Endpoint not found.",
  });
}

interface BodyParserError {
  type?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      code: err.code,
      message: err.message,
    });
    return;
  }

  const bodyErr = err as BodyParserError | null;
  if (bodyErr?.type === "entity.too.large") {
    res.status(413).json({
      code: "REQUEST_FAILED",
      message: "Request body is too large.",
    });
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({
      code: "REQUEST_FAILED",
      message: "Invalid JSON request body.",
    });
    return;
  }

  const pgErr = err as PgLikeError | null;
  if (pgErr && typeof pgErr.code === "string") {
    if (pgErr.code === "22P02") {
      res.status(400).json({
        code: "REQUEST_FAILED",
        message: "Invalid identifier or input format.",
      });
      return;
    }
    if (pgErr.code === "23505") {
      res.status(409).json({
        code: "REQUEST_FAILED",
        message: "A record with this unique value already exists.",
      });
      return;
    }
    if (pgErr.code === "23503") {
      res.status(400).json({
        code: "REQUEST_FAILED",
        message: "Referenced record does not exist.",
      });
      return;
    }
    if (pgErr.code === "23514") {
      res.status(400).json({
        code: "REQUEST_FAILED",
        message: "Request violates data validation constraints.",
      });
      return;
    }
  }

  logger.error({ err }, "Unhandled server error");
  res.status(500).json({
    code: "REQUEST_FAILED",
    message: "An unexpected server error occurred.",
  });
}
