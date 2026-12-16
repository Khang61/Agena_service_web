"use server";

import { revalidatePath } from "next/cache";
import { protectedAction } from "@/lib/actions/protected-action";
import { suggestUsername } from "@/lib/auth/username";
import { forbidden } from "@/lib/errors/app-error";
import { can } from "@/lib/rbac/role-permissions";
import { z } from "@/lib/zod";
import { availableUsername } from "@/features/users/user-service";
import { customerAccountSchema, saveCustomerSchema } from "./customer-schemas";
import { createCustomerAccount, saveCustomer } from "./customer-service";

/** KTV thêm/sửa khách hàng; tạo kèm tài khoản đăng nhập (username) chỉ Admin. Trả về tài khoản vừa tạo + mật khẩu (nếu có). */
export const saveCustomerAction = protectedAction("customer.manage", saveCustomerSchema, async (data, user) => {
  if ((data.username || data.password) && (data.id || !can(user.role, "user.manage"))) throw forbidden();
  const res = await saveCustomer(data);
  revalidatePath("/admin/customers");
  return res;
});

export const createCustomerAccountAction = protectedAction("user.manage", customerAccountSchema, async ({ customerId, username, password }) => {
  const account = await createCustomerAccount(customerId, username, password);
  revalidatePath("/admin/customers");
  return account;
});

/** Gợi ý tên đăng nhập còn trống từ tên khách hàng (vd "Phòng khám Ánh Dương" → pk.anhduong, trùng thì pk.anhduong2). */
export const suggestUsernameAction = protectedAction("user.manage", z.object({ name: z.string().max(200) }), async ({ name }) => ({
  username: await availableUsername(suggestUsername(name)),
}));
