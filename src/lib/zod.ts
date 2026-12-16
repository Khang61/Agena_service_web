import { z } from "zod";

// Thông báo lỗi trong schema là khóa từ điển (vd "required"), dịch ở runProtected / form client.
export { z };

/** Chuỗi bắt buộc (đã trim). */
export const reqText = (max: number) => z.string().trim().min(1, "required").max(max, "tooLong");

/** Chuỗi tùy chọn: rỗng → null. */
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .nullish()
    .transform((v) => v || null);
