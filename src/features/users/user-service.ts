import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, ne } from "drizzle-orm";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { db, type DbOrTx } from "@/db/client";
import { accounts, sessions, users, userSecrets } from "@/db/schema";
import { decryptPassword, encryptPassword } from "@/lib/auth/password-vault";
import { realEmail, syntheticEmail, USERNAME_PATTERN } from "@/lib/auth/username";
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

/** Ghi (hoặc thay) bản mã hóa hai chiều của mật khẩu → Admin xem lại. */
export async function savePasswordCopy(tx: DbOrTx, userId: string, password: string) {
  const passwordEnc = encryptPassword(password);
  await tx
    .insert(userSecrets)
    .values({ userId, passwordEnc })
    .onConflictDoUpdate({ target: userSecrets.userId, set: { passwordEnc, updatedAt: new Date() } });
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
  const [dup] = await tx.select({ id: users.id }).from(users).where(eq(users.username, d.username));
  if (dup) throw new AppError("CONFLICT", "usernameTaken", { username: "usernameTaken" });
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
  await savePasswordCopy(tx, id, password);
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
    const [row] = await tx.update(users).set({ ...profile, updatedAt: new Date() }).where(eq(users.id, d.id)).returning({ id: users.id });
    if (!row) throw notFound();
  });
}

/**
 * Cấp mật khẩu mới (Admin tự nhập) → đăng xuất tài khoản đó trên mọi thiết bị (vd khi khách quên mật khẩu).
 */
export async function resetPassword(userId: string, password: string): Promise<{ password: string }> {
  const hash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(accounts)
      .set({ password: hash, updatedAt: new Date() })
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")))
      .returning({ id: accounts.id });
    if (!updated.length) throw notFound();
    await savePasswordCopy(tx, userId, password);
    await tx.delete(sessions).where(eq(sessions.userId, userId));
  });
  return { password };
}

/** Mật khẩu hiện tại (Admin xem lại). null = chưa lưu (tài khoản tạo trước khi có tính năng này) hoặc không giải mã được. */
export async function getStoredPassword(userId: string): Promise<string | null> {
  const [row] = await db.select({ enc: userSecrets.passwordEnc }).from(userSecrets).where(eq(userSecrets.userId, userId));
  return row ? decryptPassword(row.enc) : null;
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
    await savePasswordCopy(tx, userId, d.newPassword);
    const others = currentSessionToken ? and(eq(sessions.userId, userId), ne(sessions.token, currentSessionToken)) : eq(sessions.userId, userId);
    await tx.delete(sessions).where(others);
  });
}

/** Tài khoản nhân viên Agena (Quản trị + Kỹ thuật viên). */
export async function listStaffUsers() {
  return db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
      phone: users.phone,
      email: users.email,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .where(ne(users.role, "customer"))
    .orderBy(asc(users.role), asc(users.username))
    .then((rows) => rows.map((r) => ({ ...r, email: realEmail(r.email) })));
}

export type UserRow = Awaited<ReturnType<typeof listStaffUsers>>[number];
