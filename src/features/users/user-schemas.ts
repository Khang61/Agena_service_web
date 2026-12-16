import { normalizeUsername, USERNAME_PATTERN } from "@/lib/auth/username";
import { optText, reqText, z } from "@/lib/zod";

const password = z.string().min(8, "passwordMin").max(128, "tooLong");

/** Mật khẩu Admin tự nhập khi tạo tài khoản / cấp mật khẩu mới: bắt buộc, ≥ 8 ký tự (bỏ khoảng trắng hai đầu). */
export const accountPassword = z.string().trim().min(1, "required").min(8, "passwordMin").max(128, "tooLong");

/** Tài khoản nhân viên Agena. Tài khoản khách hàng tạo/sửa qua trang Khách hàng (customer-schemas). */
export const STAFF_ROLES = ["admin", "technician"] as const;

const profile = {
  name: reqText(200),
  role: z.enum(STAFF_ROLES),
  phone: optText(50),
  /** Email nhận thông báo (tùy chọn). */
  email: optText(200)
    .transform((v) => v?.toLowerCase() ?? null)
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "invalidEmail"),
};

export const createUserSchema = z
  .object({
    username: z.string().transform(normalizeUsername).pipe(z.string().regex(USERNAME_PATTERN, "usernameFormat")),
    password: accountPassword,
    ...profile,
  })
  .transform((v) => ({ ...v, customerId: null }));

export const updateUserSchema = z.object({ id: z.string().min(1), ...profile }).transform((v) => ({ ...v, customerId: null }));

export const userIdSchema = z.object({ id: z.string().min(1) });

export const resetPasswordSchema = z.object({ id: z.string().min(1), password: accountPassword });

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "required"),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "passwordMismatch" })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ["newPassword"], message: "passwordSame" });

export type CreateUserInput = z.input<typeof createUserSchema>;
export type UpdateUserInput = z.input<typeof updateUserSchema>;
