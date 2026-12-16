import { optText, reqText, z } from "@/lib/zod";

const isoDate = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null)
  .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "invalidDate");

export const deviceSchema = z
  .object({
    id: z.number().int().positive().nullish(),
    customerId: z.number({ error: "required" }).int().positive("required"),
    serialNumber: reqText(100),
    modelId: z.number({ error: "required" }).int().positive("required"),
    deliveryDate: isoDate,
    softwareVersion: optText(100),
    notes: optText(2000),
    isActive: z.boolean(),
    handpieces: z
      .array(z.object({ serialNumber: z.string().trim().max(100, "tooLong"), name: optText(200) }))
      .transform((list) => list.filter((h) => h.serialNumber)),
  })
  .refine((v) => new Set(v.handpieces.map((h) => h.serialNumber.toLowerCase())).size === v.handpieces.length, {
    path: ["handpieces"],
    message: "handpieceDuplicate",
  });

export type DeviceInput = z.input<typeof deviceSchema>;
