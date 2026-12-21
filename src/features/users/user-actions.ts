"use server";

import { revalidatePath } from "next/cache";
import { protectedAction } from "@/lib/actions/protected-action";
import { getSessionToken } from "@/lib/auth/get-session";
import { z } from "@/lib/zod";
import { changeOwnPasswordSchema, createUserSchema, updateCredentialsSchema, updateUserSchema, userIdSchema } from "./user-schemas";
import { changeOwnPassword, createUser, deleteUser, setUserActive, updateCredentials, updateUser } from "./user-service";

/** Trả về tài khoản + mật khẩu vừa đặt để Admin ghi lại ngay. */
export const createUserAction = protectedAction("user.manage", createUserSchema, async (data) => {
  const created = await createUser(data);
  revalidatePath("/admin/customers");
  return created;
});

export const updateUserAction = protectedAction("user.manage", updateUserSchema, async (data) => {
  await updateUser(data);
  revalidatePath("/admin/customers");
});

/** Xóa hẳn tài khoản chưa có dữ liệu (phiếu / tin nhắn / file). */
export const deleteUserAction = protectedAction("user.manage", userIdSchema, async ({ id }, user) => {
  await deleteUser(id, user.id);
  revalidatePath("/admin/customers");
});

/** Nút chìa khóa: đổi tên đăng nhập và/hoặc đặt mật khẩu mới → trả về để hiển thị. */
export const updateCredentialsAction = protectedAction("user.manage", updateCredentialsSchema, async ({ id, username, password }) => {
  const res = await updateCredentials(id, username, password);
  revalidatePath("/admin/customers");
  return res;
});

export const setUserActiveAction = protectedAction(
  "user.manage",
  z.object({ id: z.string().min(1), active: z.boolean() }),
  async ({ id, active }, user) => {
    await setUserActive(id, active, user.id);
    revalidatePath("/admin/customers");
  },
);

/** Chỉ cần đăng nhập: ai cũng tự đổi được mật khẩu của mình. */
export const changeOwnPasswordAction = protectedAction(
  null,
  changeOwnPasswordSchema,
  async (data, user) => {
    await changeOwnPassword(user.id, await getSessionToken(), data);
    revalidatePath("/", "layout");
  },
);
