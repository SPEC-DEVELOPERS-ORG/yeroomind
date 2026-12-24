import { z } from "zod";

export const boothStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED", "CLOSED"]),
});

export const tokenActionSchema = z.object({
  action: z.enum([
    "RECALL",
    "START_SERVICE",
    "COMPLETE",
    "NO_SHOW",
    "DEFER_DOCS",
    "CANCEL",
    "REQUEUE",
    "CALL_TOKEN",
  ]),
});

export type BoothStatusInput = z.infer<typeof boothStatusSchema>;
export type TokenActionInput = z.infer<typeof tokenActionSchema>;
