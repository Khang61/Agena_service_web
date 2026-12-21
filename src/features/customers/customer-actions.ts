"use server";

import { revalidatePath } from "next/cache";
import { protectedAction } from "@/lib/actions/protected-action";
import { suggestUsername } from "@/lib/auth/username";
import { forbidden } from "@/lib/errors/app-error";
import { can } from "@/lib/rbac/role-permissions";
import { z } from "@/lib/zod";
import { availableUsername } from "@/features/users/user-service";
import { saveCustomerSchema } from "./customer-schemas";
import { deleteCustomer, saveCustomer } from "./customer-service";

/**
 * KTV thêm/sửa khách hàng; phần tài khoản đăng nhập (tạo / đổi tên / đổi mật khẩu) chỉ Admin.
 * Trả về tài khoản vừa tạo + mật khẩu (nếu có).
 */
export const saveCustomerAction = protectedAction("customer.manage", saveCustomerSchema, async (data, user) => {
  if ((data.username || data.password) && !can(user.role, "user.manage")) throw forbidden();
  const res = await saveCustomer(data);
  revalidatePath("/admin/customers");
  return res;
});

/** Xóa hẳn khách hàng chưa có phiếu (kèm tài khoản + máy) – chỉ Admin. */
export const deleteCustomerAction = protectedAction("user.manage", z.object({ id: z.number().int().positive() }), async ({ id }) => {
  await deleteCustomer(id);
  revalidatePath("/admin/customers");
  revalidatePath("/admin/devices");
});

/** Gợi ý tên đăng nhập còn trống từ tên khách hàng (vd "Phòng khám Ánh Dương" → pk.anhduong, trùng thì pk.anhduong2). */
export const suggestUsernameAction = protectedAction("user.manage", z.object({ name: z.string().max(200) }), async ({ name }) => ({
  username: await availableUsername(suggestUsername(name)),
}));
