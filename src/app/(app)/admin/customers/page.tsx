import type { Metadata } from "next";
import Link from "next/link";
import { ActiveBadge, DataTable, Td } from "@/components/data-table";
import { Pagination } from "@/components/pagination";
import { Panel } from "@/components/panel";
import { SearchBox } from "@/components/search-box";
import { getDict } from "@/i18n/server";
import { requirePagePermission } from "@/lib/auth/get-session";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/rbac/role-permissions";
import { CustomerDialog } from "@/features/customers/components/customer-dialog";
import { DeleteCustomerButton } from "@/features/customers/components/delete-customer-button";
import { ADMIN_PAGE_SIZE, listCustomers } from "@/features/customers/customer-service";
import { UserDialog } from "@/features/users/components/user-dialog";
import { UserPasswordDialog } from "@/features/users/components/user-password-dialog";
import { UserRowActions } from "@/features/users/components/user-row-actions";
import { listStaffUsers } from "@/features/users/user-service";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).customers.panel };
}

/**
 * Khách hàng + tài khoản đăng nhập của khách (mỗi khách hàng 1 tài khoản) + tài khoản nhân viên Agena.
 * KTV: chỉ thông tin khách hàng. Admin: thêm cột tài khoản (tên đăng nhập; sửa tên / mật khẩu trong hộp Sửa khách hàng) và phần nhân viên.
 */
export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const user = await requirePagePermission("customer.manage");
  const isAdmin = can(user.role, "user.manage");
  const [t, sp] = await Promise.all([getDict(), searchParams]);
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const q = str(sp.q);
  // 2 bảng phân trang riêng: ?page= cho Khách hàng, ?spage= cho Tài khoản nhân viên (5 dòng / trang).
  const pageNum = (v: string) => Math.max(1, Number.parseInt(v, 10) || 1);
  const [customers, staff] = await Promise.all([
    listCustomers(q, isAdmin, pageNum(str(sp.page))),
    isAdmin ? listStaffUsers(pageNum(str(sp.spage)), ADMIN_PAGE_SIZE) : null,
  ]);
  const rows = customers.rows;
  const keep = (v: number) => (v > 1 ? String(v) : undefined);
  const c = t.customers;
  const u = t.users;

  return (
    <div className="flex flex-col gap-5">
      <Panel title={c.panel} actions={<CustomerDialog canManageAccounts={isAdmin} />}>
        <div className="mb-4">
          <SearchBox placeholder={isAdmin ? c.searchPlaceholderAdmin : c.searchPlaceholder} initial={q} />
        </div>
        <DataTable
          headers={[c.name, c.contactPerson, c.phone, c.email, c.address, c.devicesCount, ...(isAdmin ? [c.account] : []), t.common.status, ""]}
          empty={rows.length === 0 ? t.common.noData : undefined}
          minWidth={isAdmin ? 1200 : 1000}
        >
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-muted/40">
              <Td className="font-medium">{r.name}</Td>
              <Td>{r.contactPerson}</Td>
              <Td className="whitespace-nowrap">{r.phone}</Td>
              <Td>{r.email}</Td>
              <Td className="max-w-64">{r.address}</Td>
              <Td>
                <Link href={`/admin/devices?customer=${r.id}`} className="text-primary underline-offset-2 hover:underline">
                  {r.devicesCount ?? 0}
                </Link>
              </Td>
              {isAdmin && (
                <Td>
                  <div className="flex flex-col gap-0.5">
                    {r.accounts.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 whitespace-nowrap">
                        <span className="font-mono text-sm">{a.username}</span>
                        {!a.isActive && <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">{u.lockedBadge}</span>}
                      </div>
                    ))}
                  </div>
                </Td>
              )}
              <Td>
                <ActiveBadge active={r.isActive} labels={t.common} />
              </Td>
              <Td className="w-28">
                <div className="flex items-center">
                  <CustomerDialog
                    canManageAccounts={isAdmin}
                    initial={{
                      id: r.id,
                      name: r.name,
                      contactPerson: r.contactPerson ?? "",
                      phone: r.phone ?? "",
                      email: r.email ?? "",
                      address: r.address ?? "",
                      notes: r.notes ?? "",
                      isActive: r.isActive,
                      accountId: r.accounts[0]?.id ?? null,
                      username: r.accounts[0]?.username ?? "",
                      password: "",
                    }}
                  />
                  {/* Đặt lại mật khẩu nhanh, giống dòng tài khoản nhân viên (khách chưa có tài khoản → không hiện). */}
                  {isAdmin && r.accounts[0] && <UserPasswordDialog id={r.accounts[0].id} name={r.name} username={r.accounts[0].username ?? ""} />}
                  {isAdmin && r.deletable && <DeleteCustomerButton id={r.id} name={r.name} devices={r.devicesCount ?? 0} />}
                </div>
              </Td>
            </tr>
          ))}
        </DataTable>
        <div className="mt-3 empty:hidden">
          <Pagination page={customers.page} pages={customers.pages} params={{ q, spage: keep(staff?.page ?? 1) }} basePath="/admin/customers" t={t} />
        </div>
      </Panel>

      {staff && (
        <Panel title={u.staffPanel} actions={<UserDialog />}>
          <DataTable headers={[u.username, u.name, u.role, u.phone, u.email, u.lastLogin, t.common.status, ""]} empty={staff.rows.length === 0 ? t.common.noData : undefined} minWidth={900}>
            {staff.rows.map((r) => (
              <tr key={r.id} className="hover:bg-muted/40">
                <Td className="font-medium">{r.username}</Td>
                <Td>{r.name}</Td>
                <Td className="whitespace-nowrap">{t.roles[r.role]}</Td>
                <Td className="whitespace-nowrap">{r.phone}</Td>
                <Td>{r.email}</Td>
                <Td className="whitespace-nowrap">{formatDateTime(r.lastLoginAt)}</Td>
                <Td>
                  <ActiveBadge active={r.isActive} labels={t.common} />
                </Td>
                <Td className="w-36">
                  <div className="flex items-center">
                    {r.role !== "customer" && (
                      <UserDialog
                        initial={{ id: r.id, username: r.username ?? "", password: "", name: r.name, role: r.role, phone: r.phone ?? "", email: r.email ?? "" }}
                      />
                    )}
                    <UserPasswordDialog id={r.id} name={r.name} username={r.username ?? ""} />
                    <UserRowActions id={r.id} name={r.name} username={r.username ?? ""} isActive={r.isActive} canDelete={!r.inUse && r.id !== user.id} />
                  </div>
                </Td>
              </tr>
            ))}
          </DataTable>
          <div className="mt-3 empty:hidden">
            <Pagination
              page={staff.page}
              pages={staff.pages}
              params={{ q, page: keep(customers.page) }}
              pageParam="spage"
              basePath="/admin/customers"
              t={t}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}
