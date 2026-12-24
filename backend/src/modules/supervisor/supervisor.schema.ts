import { z } from "zod";
import { AppError } from "../../utils/errors.js";

const serviceStatusEnum = z.enum(["OPEN", "PAUSED", "CLOSED"]);

const prefixSchema = z
  .string()
  .trim()
  .transform((val) => val.toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        /^[A-Z0-9]{2,6}$/,
        "Service prefix must be 2–6 uppercase letters or digits.",
      ),
  );

const requiredDocsSchema = z
  .array(z.string().trim())
  .transform((items) => items.filter(Boolean))
  .refine((items) => items.length > 0, {
    message: "List at least one required document.",
  });

export const updateSupervisorServiceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "The service name must contain at least two characters.")
      .max(150)
      .optional(),
    prefix: prefixSchema.optional(),
    dailyCap: z
      .number()
      .int("The daily cap must be a whole number.")
      .min(1, "The daily cap must be at least 1.")
      .max(10_000)
      .optional(),
    defaultDurationMins: z
      .number()
      .int("The service duration must be a whole number of minutes.")
      .min(1, "The service duration must be greater than zero.")
      .max(480)
      .optional(),
    requiredDocs: requiredDocsSchema.optional(),
    status: serviceStatusEnum.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const announcementSchema = z.object({
  message: z.string().max(1000, "Announcement message is too long."),
});

export const automationConfigSchema = z
  .object({
    autoCallEnabled: z.boolean().optional(),
    responseTimeoutSeconds: z
      .number()
      .int("The no-show timeout must be a whole number of seconds.")
      .min(30, "The no-show timeout must be between 30 and 3600 seconds.")
      .max(3600, "The no-show timeout must be between 30 and 3600 seconds.")
      .optional(),
    recallLimit: z
      .number()
      .int("The recall limit must be a whole number from 0 to 10.")
      .min(0, "The recall limit must be a whole number from 0 to 10.")
      .max(10, "The recall limit must be a whole number from 0 to 10.")
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one automation setting to update.",
  });

export const progressRequestSchema = z.object({
  action: z.enum([
    "MARK_PREPARING",
    "MARK_READY_FOR_PICKUP",
    "MARK_COMPLETED",
  ]),
  note: z.string().max(500).optional(),
});

export const notifyRequestSchema = z.object({
  stage: z.enum(["READY", "COME_ON"]),
});

export interface ReviewDecisionInput {
  decision: "APPROVE" | "REJECT";
  reason?: string;
}

export function validateReviewDecision(rawBody: unknown): ReviewDecisionInput {
  const body =
    typeof rawBody === "object" && rawBody !== null && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};

  if (body.decision !== "APPROVE" && body.decision !== "REJECT") {
    throw new AppError(
      400,
      "REQUEST_FAILED",
      "Decision must be either APPROVE or REJECT.",
    );
  }

  if (body.decision === "REJECT") {
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (reason.length < 3) {
      throw new AppError(
        400,
        "REJECTION_REASON_REQUIRED",
        "Provide a clear rejection reason (at least 3 characters).",
      );
    }
    return { decision: "REJECT", reason };
  }

  return { decision: "APPROVE" };
}

export type UpdateSupervisorServiceInput = z.infer<
  typeof updateSupervisorServiceSchema
>;
export type AutomationConfigInput = z.infer<typeof automationConfigSchema>;
export type ProgressRequestInput = z.infer<typeof progressRequestSchema>;
export type NotifyRequestInput = z.infer<typeof notifyRequestSchema>;
