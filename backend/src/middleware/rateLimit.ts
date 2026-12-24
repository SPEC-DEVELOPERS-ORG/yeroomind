import type { Request } from "express";
import rateLimit from "express-rate-limit";

function shouldSkipRateLimit(): boolean {
  return (
    process.env.NODE_ENV === "test" &&
    process.env.DISABLE_RATE_LIMIT === "true"
  );
}

/**
 * Limits citizen queue joins & service request submissions:
 * max 5 requests per IP per 10 minutes -> 429 RATE_LIMITED.
 */
export const joinRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  message: {
    code: "RATE_LIMITED",
    message:
      "Too many queue or service requests from this IP. Please try again in 10 minutes.",
  },
});

/**
 * Limits failed staff login attempts:
 * max 5 failures per account email per 15 minutes -> 429 RATE_LIMITED.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: shouldSkipRateLimit,
  keyGenerator: (req: Request): string => {
    const email =
      req.body && typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    if (email) {
      return `login:${email}`;
    }
    return `login-ip:${req.ip || "unknown"}`;
  },
  message: {
    code: "RATE_LIMITED",
    message:
      "Too many failed login attempts for this account. Please try again in 15 minutes.",
  },
});
