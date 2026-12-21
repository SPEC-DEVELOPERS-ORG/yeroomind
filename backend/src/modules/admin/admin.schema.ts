import { z } from "zod";
import { UUID_PARAM_REGEX } from "../../utils/platformMappers.js";

function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const officeIdParamSchema = z.object({
  officeId: z.string().regex(UUID_PARAM_REGEX, "Invalid office ID."),
});

export const userIdParamSchema = z.object({
  userId: z.string().regex(UUID_PARAM_REGEX, "Invalid user ID."),
});

export const createOfficeSchema = z.object({
  name: z.string().trim().min(3, "Office name must be at least 3 characters.").max(150),
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(
      z
        .string()
        .regex(
          /^[A-Z0-9-]{3,20}$/,
          "Office code must be 3–20 uppercase letters, numbers, or hyphens.",
        ),
    ),
  location: z.string().trim().min(2, "Location is required.").max(200),
  timezone: z
    .string()
    .trim()
    .min(1)
    .default("Africa/Addis_Ababa")
    .refine(isValidTimezone, "Invalid IANA timezone identifier."),
});

export const setOfficeStatusSchema = z.object({
  isActive: z.boolean(),
});

export const createManagerSchema = z.object({
  officeId: z.string().regex(UUID_PARAM_REGEX, "Invalid office ID."),
  name: z.string().trim().min(2, "Full name is required.").max(150),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(6, "Initial password must be at least 6 characters.")
    .max(128),
});

export const setUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(6, "New password must be at least 6 characters.")
    .max(128),
});

export type CreateOfficeInput = z.infer<typeof createOfficeSchema>;
export type SetOfficeStatusInput = z.infer<typeof setOfficeStatusSchema>;
export type CreateManagerInput = z.infer<typeof createManagerSchema>;
export type SetUserStatusInput = z.infer<typeof setUserStatusSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
