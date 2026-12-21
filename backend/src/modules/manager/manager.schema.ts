import { z } from "zod";
import { UUID_PARAM_REGEX } from "../../utils/platformMappers.js";

const serviceStatusEnum = z.enum(["OPEN", "PAUSED", "CLOSED"]);
const boothStatusEnum = z.enum(["ACTIVE", "PAUSED", "CLOSED"]);
const allStaffRoleEnum = z.enum([
  "SUPER_ADMIN",
  "OFFICE_MANAGER",
  "SUPERVISOR",
  "BOOTH_OFFICER",
]);

export const managerOfficeParamSchema = z.object({
  officeId: z.string().min(1),
});

export const managerUserParamSchema = z.object({
  officeId: z.string().min(1),
  userId: z.string().regex(UUID_PARAM_REGEX, "Invalid user ID."),
});

export const managerServiceParamSchema = z.object({
  officeId: z.string().min(1),
  serviceId: z.string().regex(UUID_PARAM_REGEX, "Invalid service ID."),
});

export const managerBoothParamSchema = z.object({
  officeId: z.string().min(1),
  boothId: z.string().regex(UUID_PARAM_REGEX, "Invalid booth ID."),
});

export const createStaffSchema = z.object({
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
  role: allStaffRoleEnum,
});

export const setStaffStatusSchema = z.object({
  isActive: z.boolean(),
});

export const resetStaffPasswordSchema = z.object({
  password: z
    .string()
    .min(6, "New password must be at least 6 characters.")
    .max(128),
});

const prefixSchema = z
  .string()
  .trim()
  .transform((val) => val.toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        /^[A-Z0-9]{2,6}$/,
        "Service prefix must be 2–6 uppercase letters or digits (e.g. PKP).",
      ),
  );

const requiredDocsSchema = z
  .array(z.string().trim())
  .transform((items) => items.filter(Boolean))
  .refine((items) => items.length > 0, {
    message: "List at least one required document or item.",
  });

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, "Service name must be at least 2 characters.").max(150),
  prefix: prefixSchema,
  dailyCap: z
    .number()
    .int("Daily cap must be a whole number.")
    .min(1, "Daily cap must be at least 1.")
    .max(10_000),
  defaultDurationMins: z
    .number()
    .int("Default duration must be a whole number of minutes.")
    .min(1, "Default duration must be at least 1 minute.")
    .max(480),
  requiredDocs: requiredDocsSchema,
  status: serviceStatusEnum.optional().default("OPEN"),
});

export const updateServiceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Service name must be at least 2 characters.")
      .max(150)
      .optional(),
    prefix: prefixSchema.optional(),
    dailyCap: z
      .number()
      .int("Daily cap must be a whole number.")
      .min(1, "Daily cap must be at least 1.")
      .max(10_000)
      .optional(),
    defaultDurationMins: z
      .number()
      .int("Default duration must be a whole number of minutes.")
      .min(1, "Default duration must be at least 1 minute.")
      .max(480)
      .optional(),
    requiredDocs: requiredDocsSchema.optional(),
    status: serviceStatusEnum.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const setServiceStatusSchema = z.object({
  status: serviceStatusEnum,
});

const assignedOfficerSchema = z
  .union([
    z.null(),
    z.literal(""),
    z.string().regex(UUID_PARAM_REGEX, "Invalid assigned officer ID."),
  ])
  .transform((val) => (val === "" ? null : val));

export const createBoothSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Booth or desk name must be at least 2 characters.")
    .max(100),
  boothNumber: z
    .number()
    .int("Booth number must be a whole number.")
    .min(1, "Booth number must be 1 or greater.")
    .max(999)
    .optional(),
  serviceId: z.string().regex(UUID_PARAM_REGEX, "Invalid service ID."),
  assignedOfficerId: assignedOfficerSchema.optional().default(null),
  status: boothStatusEnum.optional().default("ACTIVE"),
});

export const updateBoothSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, "Booth or desk name must be at least 2 characters.")
      .max(100)
      .optional(),
    boothNumber: z
      .number()
      .int("Booth number must be a whole number.")
      .min(1, "Booth number must be 1 or greater.")
      .max(999)
      .optional(),
    serviceId: z.string().regex(UUID_PARAM_REGEX, "Invalid service ID.").optional(),
    assignedOfficerId: assignedOfficerSchema.optional(),
    status: boothStatusEnum.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export const setBoothStatusSchema = z.object({
  status: boothStatusEnum,
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type CreateBoothInput = z.infer<typeof createBoothSchema>;
export type UpdateBoothInput = z.infer<typeof updateBoothSchema>;
