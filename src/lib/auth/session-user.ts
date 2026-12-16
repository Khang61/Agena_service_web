import type { UserRole } from "@/db/enums";

/** Thông tin người dùng đăng nhập dùng trong toàn app (server). */
export type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  customerId: number | null;
  isActive: boolean;
  previousLoginAt: Date | null;
};

type RawUser = Record<string, unknown> & { id: string; name: string };

function toDate(v: unknown): Date | null {
  if (v instanceof Date) return v;
  if (typeof v === "string" && v) return new Date(v);
  return null;
}

export function toSessionUser(u: RawUser): SessionUser {
  return {
    id: u.id,
    name: u.name,
    username: String(u.username ?? ""),
    role: (u.role as UserRole) ?? "customer",
    customerId: (u.customerId as number | null) ?? null,
    isActive: u.isActive !== false,
    previousLoginAt: toDate(u.previousLoginAt),
  };
}
