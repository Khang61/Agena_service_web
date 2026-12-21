import { normalizeUsername, USERNAME_PATTERN } from "@/lib/auth/username";
import { optText, reqText, z } from "@/lib/zod";

const password = z.string().min(8, "passwordMin").max(128, "tooLong");

/** Mật khẩu Admin tự nhập khi tạo tài khoản / cấp mật khẩu mới: bắt buộc, ≥ 8 ký tự (bỏ khoảng trắng hai đầu). */
export const accountPassword = z.string().trim().min(1, "required").min(8, "passwordMin").max(128, "tooLong");

/** Tên đăng nhập: chữ thường không dấu, số, dấu chấm, gạch dưới (3–30 ký tự). */
export const usernameField = z.string().transform(normalizeUsername).pipe(z.string().regex(USERNAME_PATTERN, "usernameFormat"));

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
    username: usernameField,
    password: accountPassword,
    ...profile,
  })
  .transform((v) => ({ ...v, customerId: null }));

/** Sửa thông tin nhân viên (tên đăng nhập / mật khẩu đổi riêng ở nút chìa khóa – updateCredentialsSchema). */
export const updateUserSchema = z.object({ id: z.string().min(1), ...profile }).transform((v) => ({ ...v, customerId: null }));

export const userIdSchema = z.object({ id: z.string().min(1) });

/** Nút chìa khóa (nhân viên và khách hàng): đổi tên đăng nhập và/hoặc đặt mật khẩu mới (null = giữ mật khẩu cũ). */
export const updateCredentialsSchema = z.object({ id: z.string().min(1), username: usernameField, password: accountPassword.nullable() });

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
