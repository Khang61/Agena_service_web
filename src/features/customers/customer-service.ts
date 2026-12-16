import "server-only";
import { and, asc, count, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db, type DbOrTx } from "@/db/client";
import { customers, devices, sessions, users } from "@/db/schema";
import { realEmail, syntheticEmail } from "@/lib/auth/username";
import { AppError, notFound } from "@/lib/errors/app-error";
import type { z } from "@/lib/zod";
import { insertUserTx, type NewAccount } from "@/features/users/user-service";
import type { customerSchema, saveCustomerSchema } from "./customer-schemas";

type CustomerValues = Omit<z.output<typeof customerSchema>, "id">;

/** Thông tin tài khoản lấy theo khách hàng: tên hiển thị = người liên hệ (không có thì tên khách hàng). */
function accountProfile(c: CustomerValues, customerId: number) {
  return { name: c.contactPerson ?? c.name, role: "customer" as const, customerId, phone: c.phone, email: c.email };
}

/** Khách hàng đã có tài khoản chưa (mỗi khách hàng 1 tài khoản). */
async function hasAccount(tx: DbOrTx, customerId: number) {
  const [row] = await tx.select({ id: users.id }).from(users).where(and(eq(users.customerId, customerId), eq(users.role, "customer"))).limit(1);
  return !!row;
}

/**
 * Thêm khách hàng; có `username` + `password` → tạo luôn tài khoản đăng nhập.
 * Sửa khách hàng → đồng bộ họ tên / điện thoại / email / trạng thái sang tài khoản của khách hàng đó.
 */
export async function saveCustomer(input: z.output<typeof saveCustomerSchema>): Promise<{ id: number; account: NewAccount | null }> {
  const { id, username, password, ...values } = input;
  return db.transaction(async (tx) => {
    if (!id) {
      const [row] = await tx.insert(customers).values(values).returning({ id: customers.id });
      const account = username && password ? await insertUserTx(tx, { ...accountProfile(values, row.id), username, password, isActive: values.isActive }) : null;
      return { id: row.id, account };
    }
    const [row] = await tx.update(customers).set({ ...values, updatedAt: new Date() }).where(eq(customers.id, id)).returning({ id: customers.id });
    if (!row) throw notFound();
    await syncAccounts(tx, id, values);
    return { id, account: null };
  });
}

async function syncAccounts(tx: DbOrTx, customerId: number, c: CustomerValues) {
  const accs = await tx
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(and(eq(users.customerId, customerId), eq(users.role, "customer")));
  for (const a of accs) {
    await tx
      .update(users)
      .set({
        name: c.contactPerson ?? c.name,
        phone: c.phone,
        // Email bắt buộc duy nhất trong Better Auth → không nhập thì dùng email tổng hợp theo username.
        email: c.email ?? syntheticEmail(a.username ?? a.id),
        isActive: c.isActive,
        updatedAt: new Date(),
      })
      .where(eq(users.id, a.id));
  }
  // Ngừng dùng khách hàng → khóa tài khoản và đăng xuất ngay trên mọi thiết bị.
  if (!c.isActive && accs.length) await tx.delete(sessions).where(inArray(sessions.userId, accs.map((a) => a.id)));
}

/** Tạo tài khoản cho khách hàng chưa có (khách do KTV thêm, hoặc khách cũ). */
export async function createCustomerAccount(customerId: number, username: string, password: string): Promise<NewAccount> {
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(customers).where(eq(customers.id, customerId)).for("update");
    if (!c) throw notFound();
    if (await hasAccount(tx, customerId)) throw new AppError("CONFLICT", "customerHasAccount");
    return insertUserTx(tx, { ...accountProfile(c, customerId), username, password, isActive: c.isActive });
  });
}

export type CustomerAccount = { id: string; username: string; isActive: boolean; lastLoginAt: Date | null };

export async function listCustomers(q: string, withAccounts: boolean) {
  const term = q.trim();
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const deviceCounts = db
    .select({ customerId: devices.customerId, n: count().as("device_n") })
    .from(devices)
    .groupBy(devices.customerId)
    .as("dc");
  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      contactPerson: customers.contactPerson,
      phone: customers.phone,
      email: customers.email,
      address: customers.address,
      notes: customers.notes,
      isActive: customers.isActive,
      devicesCount: deviceCounts.n,
    })
    .from(customers)
    .leftJoin(deviceCounts, eq(deviceCounts.customerId, customers.id))
    .where(
      term
        ? or(
            ilike(customers.name, like),
            ilike(customers.contactPerson, like),
            ilike(customers.phone, like),
            ilike(customers.email, like),
            // Tìm cả theo tên đăng nhập của khách hàng.
            sql`exists (select 1 from ${users} where ${users.customerId} = ${customers.id} and ${users.username} ilike ${like})`,
          )
        : undefined,
    )
    .orderBy(asc(customers.name));

  const accounts = new Map<number, CustomerAccount[]>();
  const fallbackEmail = new Map<number, string>();
  if (withAccounts && rows.length) {
    const accRows = await db
      .select({
        customerId: users.customerId,
        id: users.id,
        username: users.username,
        email: users.email,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(and(eq(users.role, "customer"), inArray(users.customerId, rows.map((r) => r.id))))
      .orderBy(asc(users.createdAt));
    for (const a of accRows) {
      if (a.customerId === null) continue;
      const list = accounts.get(a.customerId) ?? [];
      list.push({ id: a.id, username: a.username ?? "", isActive: a.isActive, lastLoginAt: a.lastLoginAt });
      accounts.set(a.customerId, list);
      const email = realEmail(a.email);
      if (email && !fallbackEmail.has(a.customerId)) fallbackEmail.set(a.customerId, email);
    }
  }
  // Dữ liệu cũ: email nằm ở tài khoản mà khách hàng chưa có → hiển thị email của tài khoản (lưu lại sẽ gộp về 1 ô).
  return rows.map((r) => ({ ...r, email: r.email ?? fallbackEmail.get(r.id) ?? null, accounts: accounts.get(r.id) ?? [] }));
}

export type CustomerRow = Awaited<ReturnType<typeof listCustomers>>[number];

/** Danh sách gọn cho ô chọn khách hàng. */
export async function listCustomerOptions() {
  return db
    .select({ id: customers.id, name: customers.name, isActive: customers.isActive })
    .from(customers)
    .orderBy(asc(customers.name));
}
