import { optText, reqText, z } from "@/lib/zod";
import { accountPassword, usernameField } from "@/features/users/user-schemas";

export const customerSchema = z.object({
  id: z.number().int().positive().nullish(),
  name: reqText(200),
  contactPerson: optText(200),
  phone: optText(50),
  /** Một email dùng chung: liên hệ của khách hàng + nhận thông báo của tài khoản. */
  email: optText(200)
    .transform((v) => v?.toLowerCase() ?? null)
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "invalidEmail"),
  address: optText(500),
  notes: optText(2000),
  isActive: z.boolean(),
});

const username = usernameField;

/**
 * Thêm/sửa khách hàng kèm tài khoản đăng nhập (phần tài khoản chỉ Admin).
 * Thêm mới: có `username` thì bắt buộc `password`. Sửa: đổi tên / mật khẩu nếu khác, chưa có tài khoản thì tạo
 * (`password` null = giữ mật khẩu cũ – kiểm tra ở service).
 */
export const saveCustomerSchema = customerSchema
  .extend({
    username: username.nullish().transform((v) => v ?? null),
    password: accountPassword.nullish().transform((v) => v ?? null),
  })
  .refine((v) => v.id || !v.username || v.password, { path: ["password"], message: "required" });

export type CustomerInput = z.input<typeof customerSchema>;
