"use server";

import { revalidatePath } from "next/cache";
import { protectedAction } from "@/lib/actions/protected-action";
import { getSessionToken } from "@/lib/auth/get-session";
import { z } from "@/lib/zod";
import { changeOwnPasswordSchema, createUserSchema, resetPasswordSchema, updateUserSchema, userIdSchema } from "./user-schemas";
import { changeOwnPassword, createUser, getStoredPassword, resetPassword, setUserActive, updateUser } from "./user-service";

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

/** Cấp mật khẩu mới (Admin tự nhập) → trả về để hiển thị. */
export const resetPasswordAction = protectedAction("user.manage", resetPasswordSchema, async ({ id, password }) => {
  const res = await resetPassword(id, password);
  revalidatePath("/admin/customers");
  return res;
});

/** Admin xem lại mật khẩu đang dùng (null = chưa lưu trên web). */
export const getUserPasswordAction = protectedAction("user.manage", userIdSchema, async ({ id }) => ({ password: await getStoredPassword(id) }));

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
