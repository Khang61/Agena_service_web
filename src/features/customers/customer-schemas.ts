import { normalizeUsername, USERNAME_PATTERN } from "@/lib/auth/username";
import { optText, reqText, z } from "@/lib/zod";
import { accountPassword } from "@/features/users/user-schemas";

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

const username = z.string().transform(normalizeUsername).pipe(z.string().regex(USERNAME_PATTERN, "usernameFormat"));

/**
 * Thêm/sửa khách hàng. `username` + `password` (chỉ khi thêm mới, chỉ Admin) → tạo luôn tài khoản đăng nhập.
 */
export const saveCustomerSchema = customerSchema
  .extend({
    username: username.nullish().transform((v) => v ?? null),
    password: accountPassword.nullish().transform((v) => v ?? null),
  })
  .refine((v) => !v.username || v.password, { path: ["password"], message: "required" });

export const customerAccountSchema = z.object({ customerId: z.number().int().positive(), username, password: accountPassword });

export type CustomerInput = z.input<typeof customerSchema>;
