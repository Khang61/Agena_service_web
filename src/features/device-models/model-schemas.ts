import { reqText, z } from "@/lib/zod";

export const deviceModelSchema = z.object({
  id: z.number().int().positive().nullish(),
  name: reqText(200),
  hasHandpiece: z.boolean(),
  hasLaserCounter: z.boolean(),
  hasSoftwareVersion: z.boolean(),
  isActive: z.boolean(),
});

export type DeviceModelInput = z.input<typeof deviceModelSchema>;
