import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, ilike, ne, sql } from "drizzle-orm";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { db, type DbOrTx } from "@/db/client";
import { accounts, sessions, users } from "@/db/schema";
import { realEmail, SYNTHETIC_EMAIL_DOMAIN, syntheticEmail, USERNAME_PATTERN } from "@/lib/auth/username";
import { AppError, notFound } from "@/lib/errors/app-error";
import type { z } from "@/lib/zod";
import { changeOwnPasswordSchema, type createUserSchema, type updateUserSchema } from "./user-schemas";

/** Luôn phải còn ít nhất 1 Admin đang hoạt động (ngoài người đang bị hạ quyền/khóa). */
async function assertAnotherActiveAdmin(tx: DbOrTx, userId: string) {
  const [target] = await tx.select({ role: users.role, isActive: users.isActive }).from(users).where(eq(users.id, userId));
  if (!target || target.role !== "admin" || !target.isActive) return;
  const admins = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "admin"), eq(users.isActive, true)))
    .for("update");
  if (!admins.some((a) => a.id !== userId)) throw new AppError("VALIDATION", "lastAdmin");
}

/**
 * Tài khoản đã có dữ liệu trên web: tạo / được giao phiếu, viết tin nhắn hoặc upload file.
 * Có dữ liệu → không xóa được (giữ lịch sử phiếu bảo hành), chỉ khóa (ngừng dùng).
 */
// Ghi rõ tên bảng: Drizzle bỏ tiền tố bảng khi query chỉ có 1 bảng → "id" trong truy vấn con sẽ bị hiểu nhầm.
export const accountInUse = sql<boolean>`(
  exists (select 1 from "tickets" t where t."created_by_id" = "users"."id" or t."assigned_to_id" = "users"."id")
  or exists (select 1 from "ticket_entries" e where e."author_id" = "users"."id")
  or exists (select 1 from "ticket_documents" d where d."uploaded_by_id" = "users"."id")
)`;

/** Tên đăng nhập mới không được trùng với tài khoản khác. */
async function assertUsernameFree(tx: DbOrTx, username: string, exceptId: string | null) {
  const [dup] = await tx
    .select({ id: users.id })
    .from(users)
    .where(exceptId ? and(eq(users.username, username), ne(users.id, exceptId)) : eq(users.username, username));
  if (dup) throw new AppError("CONFLICT", "usernameTaken", { username: "usernameTaken" });
}

export type Profile = { name: string; role: (typeof users.$inferInsert)["role"]; customerId: number | null; phone: string | null; email: string | null };

function profileValues(d: Profile, username: string) {
  return {
    name: d.name,
    role: d.role,
    customerId: d.role === "customer" ? d.customerId : null,
    phone: d.phone,
    // Better Auth bắt buộc email duy nhất → không nhập thì dùng email tổng hợp theo username.
    email: d.email ?? syntheticEmail(username),
  };
}

export type NewAccount = { id: string; username: string; password: string };

/**
 * Tạo tài khoản trong transaction có sẵn (dùng chung cho trang Khách hàng và tài khoản nhân viên).
 * Mật khẩu do Admin tự nhập. Lưu hash để đăng nhập + bản mã hóa để Admin xem lại.
 */
export async function insertUserTx(
  tx: DbOrTx,
  d: Profile & { username: string; password: string; isActive?: boolean },
): Promise<NewAccount> {
  await assertUsernameFree(tx, d.username, null);
  const password = d.password;
  const hash = await hashPassword(password);
  const id = randomUUID();
  await tx.insert(users).values({
    id,
    username: d.username,
    displayUsername: d.username,
    isActive: d.isActive ?? true,
    ...profileValues(d, d.username),
  });
  await tx.insert(accounts).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
  return { id, username: d.username, password };
}

/** Tài khoản nhân viên Agena (Quản trị / Kỹ thuật viên). Tài khoản khách hàng tạo ở trang Khách hàng. */
export async function createUser(d: z.output<typeof createUserSchema>): Promise<NewAccount> {
  return db.transaction((tx) => insertUserTx(tx, d));
}

/** Tên đăng nhập còn trống: base, base2, base3… (giữ trong 30 ký tự). "" nếu base không hợp lệ. */
export async function availableUsername(base: string): Promise<string> {
  if (!USERNAME_PATTERN.test(base)) return "";
  const taken = new Set(
    (await db.select({ u: users.username }).from(users).where(ilike(users.username, `${base.replace(/[\\%_]/g, (c) => `\\${c}`)}%`))).map((r) => r.u),
  );
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const cand = `${base.slice(0, 30 - String(i).length)}${i}`;
    if (!taken.has(cand)) return cand;
  }
  return "";
}

export async function updateUser(d: z.output<typeof updateUserSchema>) {
  await db.transaction(async (tx) => {
    const [current] = await tx.select({ username: users.username, role: users.role }).from(users).where(eq(users.id, d.id));
    // Tài khoản khách hàng chỉ sửa qua trang Khách hàng (đồng bộ theo khách hàng).
    if (!current || current.role === "customer") throw notFound();
    const profile = profileValues(d, current.username ?? d.id);
    if (profile.role !== "admin") await assertAnotherActiveAdmin(tx, d.id);
    const [row] = await tx
      .update(users)
      .set({ ...profile, updatedAt: new Date() })
      .where(eq(users.id, d.id))
      .returning({ id: users.id });
    if (!row) throw notFound();
  });
}

/**
 * Admin đổi tên đăng nhập (trong transaction có sẵn). Mật khẩu và các phiên đang đăng nhập giữ nguyên;
 * lần đăng nhập sau dùng tên mới. Email tổng hợp (khi không có email thật) đổi theo tên mới.
 */
export async function renameUserTx(tx: DbOrTx, id: string, username: string) {
  const [current] = await tx.select({ username: users.username, email: users.email }).from(users).where(eq(users.id, id)).for("update");
  if (!current) throw notFound();
  if (current.username === username) return;
  await assertUsernameFree(tx, username, id);
  const email = current.email.endsWith(SYNTHETIC_EMAIL_DOMAIN) ? syntheticEmail(username) : current.email;
  await tx.update(users).set({ username, displayUsername: username, email, updatedAt: new Date() }).where(eq(users.id, id));
}

/**
 * Xóa hẳn tài khoản – chỉ khi chưa có dữ liệu (xem `accountInUse`). Không tự xóa mình, luôn còn 1 Admin hoạt động.
 * Phiên đăng nhập, mật khẩu, dấu "đã đọc" của tài khoản bị xóa theo (ON DELETE CASCADE).
 */
export async function deleteUser(id: string, actorId: string) {
  if (id === actorId) throw new AppError("VALIDATION", "selfDelete");
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ id: users.id, inUse: accountInUse }).from(users).where(eq(users.id, id)).for("update");
    if (!row) throw notFound();
    if (row.inUse) throw new AppError("VALIDATION", "accountInUse");
    await assertAnotherActiveAdmin(tx, id);
    await tx.delete(users).where(eq(users.id, id));
  });
}

/**
 * Nút chìa khóa: Admin đổi tên đăng nhập và/hoặc đặt mật khẩu mới (null = giữ mật khẩu cũ).
 * Đặt mật khẩu mới → đăng xuất tài khoản đó trên mọi thiết bị. Trả về để hiện cho Admin ghi lại.
 */
export async function updateCredentials(id: string, username: string, password: string | null): Promise<{ username: string; password: string | null }> {
  await db.transaction(async (tx) => {
    await renameUserTx(tx, id, username);
    if (password) await setPasswordTx(tx, id, password);
  });
  return { username, password };
}

/** Đặt mật khẩu mới trong transaction có sẵn → đăng xuất tài khoản đó trên mọi thiết bị. */
export async function setPasswordTx(tx: DbOrTx, userId: string, password: string) {
  const hash = await hashPassword(password);
  const updated = await tx
    .update(accounts)
    .set({ password: hash, updatedAt: new Date() })
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")))
    .returning({ id: accounts.id });
  if (!updated.length) throw notFound();
  await tx.delete(sessions).where(eq(sessions.userId, userId));
}

/** Khóa / mở khóa. Khóa → thu hồi mọi phiên ngay. */
export async function setUserActive(id: string, active: boolean, actorId: string) {
  if (!active && id === actorId) throw new AppError("VALIDATION", "selfLock");
  await db.transaction(async (tx) => {
    if (!active) await assertAnotherActiveAdmin(tx, id);
    const [row] = await tx.update(users).set({ isActive: active, updatedAt: new Date() }).where(eq(users.id, id)).returning({ id: users.id });
    if (!row) throw notFound();
    if (!active) await tx.delete(sessions).where(eq(sessions.userId, id));
  });
}

/** Người dùng tự đổi mật khẩu (không bắt buộc). Giữ phiên hiện tại, thu hồi phiên khác. */
export async function changeOwnPassword(userId: string, currentSessionToken: string | null, input: unknown) {
  const d = changeOwnPasswordSchema.parse(input);
  const [acc] = await db
    .select({ id: accounts.id, password: accounts.password })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")));
  if (!acc?.password || !(await verifyPassword({ hash: acc.password, password: d.currentPassword }))) {
    throw new AppError("VALIDATION", "passwordWrong", { currentPassword: "passwordWrong" });
  }
  const hash = await hashPassword(d.newPassword);
  await db.transaction(async (tx) => {
    await tx.update(accounts).set({ password: hash, updatedAt: new Date() }).where(eq(accounts.id, acc.id));
    const others = currentSessionToken ? and(eq(sessions.userId, userId), ne(sessions.token, currentSessionToken)) : eq(sessions.userId, userId);
    await tx.delete(sessions).where(others);
  });
}

/** Tài khoản nhân viên Agena (Quản trị + Kỹ thuật viên), phân trang `pageSize` dòng. */
export async function listStaffUsers(page: number, pageSize: number) {
  const [{ total }] = await db.select({ total: count() }).from(users).where(ne(users.role, "customer"));
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
      phone: users.phone,
      email: users.email,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      inUse: accountInUse,
    })
    .from(users)
    .where(ne(users.role, "customer"))
    .orderBy(asc(users.role), asc(users.username))
    .limit(pageSize)
    .offset((current - 1) * pageSize);
  return { rows: rows.map((r) => ({ ...r, email: realEmail(r.email) })), total, page: current, pages };
}

export type UserRow = Awaited<ReturnType<typeof listStaffUsers>>["rows"][number];
