import "server-only";
import { and, asc, count, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db, type DbOrTx } from "@/db/client";
import { customers, devices, sessions, users } from "@/db/schema";
import { realEmail, syntheticEmail } from "@/lib/auth/username";
import { AppError, notFound } from "@/lib/errors/app-error";
import type { z } from "@/lib/zod";
import { accountInUse, insertUserTx, type NewAccount } from "@/features/users/user-service";
import type { customerSchema, saveCustomerSchema } from "./customer-schemas";

type CustomerValues = Omit<z.output<typeof customerSchema>, "id">;

/** Thông tin tài khoản lấy theo khách hàng: tên hiển thị = người liên hệ (không có thì tên khách hàng). */
function accountProfile(c: CustomerValues, customerId: number) {
  return { name: c.contactPerson ?? c.name, role: "customer" as const, customerId, phone: c.phone, email: c.email };
}

/**
 * Thêm khách hàng; có `username` + `password` → tạo luôn tài khoản đăng nhập.
 * Sửa khách hàng → đồng bộ họ tên / điện thoại / email / trạng thái sang tài khoản của khách hàng đó;
 * khách hàng chưa có tài khoản + nhập `username` → tạo tài khoản. Đổi tên đăng nhập / mật khẩu: nút chìa khóa (updateCredentials).
 * Không cho trùng tên khách hàng (không phân biệt hoa/thường, khoảng trắng thừa).
 */
export async function saveCustomer(input: z.output<typeof saveCustomerSchema>): Promise<{ id: number; account: NewAccount | null }> {
  const { id, username, password, ...values } = input;
  return db.transaction(async (tx) => {
    await assertCustomerNameFree(tx, values.name, id ?? null);
    if (!id) {
      const [row] = await tx.insert(customers).values(values).returning({ id: customers.id });
      const account = username && password ? await insertUserTx(tx, { ...accountProfile(values, row.id), username, password, isActive: values.isActive }) : null;
      return { id: row.id, account };
    }
    const [row] = await tx.update(customers).set({ ...values, updatedAt: new Date() }).where(eq(customers.id, id)).returning({ id: customers.id });
    if (!row) throw notFound();
    await syncAccounts(tx, id, values);
    if (!username) return { id, account: null };
    // Tài khoản chính = tài khoản tạo sớm nhất (cùng thứ tự với cột Tài khoản).
    const [acc] = await tx
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(and(eq(users.customerId, id), eq(users.role, "customer")))
      .orderBy(asc(users.createdAt))
      .limit(1);
    if (acc) return { id, account: null };
    if (!password) throw new AppError("VALIDATION", "required", { password: "required" });
    return { id, account: await insertUserTx(tx, { ...accountProfile(values, id), username, password, isActive: values.isActive }) };
  });
}

/** Tên dùng để so trùng: bỏ khoảng trắng thừa, không phân biệt hoa/thường (so trong JS để đúng với chữ có dấu). */
const nameKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");

async function assertCustomerNameFree(tx: DbOrTx, name: string, exceptId: number | null) {
  // Khóa tư vấn: 2 Admin thêm cùng tên một lúc thì người sau vẫn bị chặn.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('agena_customer_name'))`);
  const key = nameKey(name);
  const rows = await tx.select({ id: customers.id, name: customers.name }).from(customers);
  // Sửa khách hàng mà không đổi tên → cho lưu (kể cả bản trùng có từ trước khi có kiểm tra này).
  const self = rows.find((r) => r.id === exceptId);
  if (self && nameKey(self.name) === key) return;
  if (rows.some((r) => r.id !== exceptId && nameKey(r.name) === key))
    throw new AppError("VALIDATION", "customerNameTaken", { name: "customerNameTaken" });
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

export type CustomerAccount = { id: string; username: string; isActive: boolean; lastLoginAt: Date | null };

/** Số dòng mỗi trang ở bảng Khách hàng và bảng Tài khoản nhân viên. */
export const ADMIN_PAGE_SIZE = 5;

/**
 * Khách hàng xóa được: chưa có phiếu nào (kể cả phiếu của máy thuộc khách hàng) và tài khoản chưa có dữ liệu.
 * Ghi rõ tên bảng vì Drizzle bỏ tiền tố bảng khi query chỉ có 1 bảng.
 */
const customerDeletable = sql<boolean>`(
  not exists (
    select 1 from "tickets" t
    where t."customer_id" = "customers"."id"
       or t."device_id" in (select d."id" from "devices" d where d."customer_id" = "customers"."id")
  )
  and not exists (select 1 from "users" where "users"."customer_id" = "customers"."id" and ${accountInUse})
)`;

/**
 * Xóa hẳn khách hàng (chỉ Admin) – kèm tài khoản đăng nhập và các máy (tay cầm xóa theo máy).
 * Chỉ khi khách hàng chưa có phiếu; đã có phiếu thì chỉ ngừng dùng.
 */
export async function deleteCustomer(id: number) {
  await db.transaction(async (tx) => {
    const [c] = await tx.select({ id: customers.id, deletable: customerDeletable }).from(customers).where(eq(customers.id, id)).for("update");
    if (!c) throw notFound();
    if (!c.deletable) throw new AppError("VALIDATION", "customerInUse");
    await tx.delete(users).where(eq(users.customerId, id));
    await tx.delete(devices).where(eq(devices.customerId, id));
    await tx.delete(customers).where(eq(customers.id, id));
  });
}

export async function listCustomers(q: string, withAccounts: boolean, page: number) {
  const term = q.trim();
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const deviceCounts = db
    .select({ customerId: devices.customerId, n: count().as("device_n") })
    .from(devices)
    .groupBy(devices.customerId)
    .as("dc");
  const where = term
    ? or(
        ilike(customers.name, like),
        ilike(customers.contactPerson, like),
        ilike(customers.phone, like),
        ilike(customers.email, like),
        // Tìm cả theo tên đăng nhập của khách hàng.
        sql`exists (select 1 from "users" u where u."customer_id" = "customers"."id" and u."username" ilike ${like})`,
      )
    : undefined;
  const [{ total }] = await db.select({ total: count() }).from(customers).where(where);
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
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
      deletable: customerDeletable,
    })
    .from(customers)
    .leftJoin(deviceCounts, eq(deviceCounts.customerId, customers.id))
    .where(where)
    .orderBy(asc(customers.name), asc(customers.id))
    .limit(ADMIN_PAGE_SIZE)
    .offset((current - 1) * ADMIN_PAGE_SIZE);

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
  return {
    rows: rows.map((r) => ({ ...r, email: r.email ?? fallbackEmail.get(r.id) ?? null, accounts: accounts.get(r.id) ?? [] })),
    total,
    page: current,
    pages,
  };
}

export type CustomerRow = Awaited<ReturnType<typeof listCustomers>>["rows"][number];

/** Danh sách gọn cho ô chọn khách hàng. */
export async function listCustomerOptions() {
  return db
    .select({ id: customers.id, name: customers.name, isActive: customers.isActive })
    .from(customers)
    .orderBy(asc(customers.name));
}
