import { DOCUMENT_CATEGORIES, TICKET_STATE_VALUES, TICKET_TYPE_VALUES } from "@/db/enums";
import { optText, reqText, z } from "@/lib/zod";

export const createTicketSchema = z
  .object({
    /** Chọn trong danh sách hoặc nhập tay; serial chưa có → đăng ký máy mới (cần dòng máy, nhân viên cần chọn khách hàng). */
    serialNumber: reqText(100),
    modelId: z.number().int().positive().nullish(),
    customerId: z.number().int().positive().nullish(),
    type: z.enum(TICKET_TYPE_VALUES),
    handpieceSerial: optText(100),
    /** Bắt buộc / bỏ qua tùy dòng máy (kiểm tra ở service). */
    laserCounter: optText(50),
    personInjured: z.boolean(),
    installedSoftware: optText(100),
    errorDescription: reqText(10_000),
  })
  .refine((v) => v.type !== "handpiece" || !!v.handpieceSerial, { path: ["handpieceSerial"], message: "handpieceRequired" });

export const addMessageSchema = z.object({
  ticketId: z.number().int().positive(),
  body: reqText(10_000),
  /** Chỉ nhân viên Agena: đổi trạng thái cùng lúc gửi tin. */
  newState: z.enum(TICKET_STATE_VALUES).nullish(),
});

export const updateTicketSchema = z.object({
  ticketId: z.number().int().positive(),
  state: z.enum(TICKET_STATE_VALUES),
  assignedToId: z.string().min(1).nullable(),
  issueFixed: z.boolean(),
  /** Lý do đóng (khi chưa tick Đã khắc phục) / mở lại → ghi thành tin nhắn trong phần Trao đổi. */
  reason: optText(2000),
});

export const updateShippingSchema = z.object({
  ticketId: z.number().int().positive(),
  shippingCompany: optText(100),
  trackingNumber: optText(100),
});

export const ticketIdSchema = z.object({ ticketId: z.number().int().positive() });

const isoDate = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null)
  .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "invalidDate");

export const sparePartSchema = z.object({
  id: z.number().int().positive().nullish(),
  ticketId: z.number().int().positive(),
  sapPart: optText(50),
  partNumber: optText(50),
  description: optText(500),
  quantity: z.number({ error: "required" }).int().min(1, "required").max(100_000),
  charged: z.boolean(),
  price: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? v.replace(/[\s,]/g, "") : null))
    .refine((v) => v === null || /^\d{1,12}(\.\d{1,2})?$/.test(v), "invalid"),
  snShipped: optText(100),
  requestBack: z.boolean(),
  received: z.boolean(),
  snReceived: optText(100),
  dateReceived: isoDate,
  comment: optText(1000),
});

export const documentCategorySchema = z.enum(DOCUMENT_CATEGORIES);

export type CreateTicketInput = z.input<typeof createTicketSchema>;
export type SparePartInput = z.input<typeof sparePartSchema>;
