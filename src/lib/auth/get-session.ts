import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Permission } from "@/lib/rbac/permissions";
import { can } from "@/lib/rbac/role-permissions";
import { auth } from "./auth-server";
import { toSessionUser, type SessionUser } from "./session-user";

// Better Auth đọc user từ DB mỗi lần (không cookie cache) → khóa TK có hiệu lực ngay.
const getRawSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Người dùng đăng nhập hiện tại (cache trong 1 request); TK bị khóa → null. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await getRawSession();
  if (!session) return null;
  const user = toSessionUser(session.user);
  return user.isActive ? user : null;
});

export async function getSessionToken(): Promise<string | null> {
  return (await getRawSession())?.session.token ?? null;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Dùng đầu mỗi page cần quyền: thiếu quyền → về trang chủ. */
export async function requirePagePermission(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect("/");
  return user;
}
