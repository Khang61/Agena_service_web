import type { Metadata } from "next";
import Link from "next/link";
import { ActiveBadge, DataTable, Td } from "@/components/data-table";
import { Panel } from "@/components/panel";
import { SearchBox } from "@/components/search-box";
import { getDict } from "@/i18n/server";
import { requirePagePermission } from "@/lib/auth/get-session";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/rbac/role-permissions";
import { CustomerAccountCell } from "@/features/customers/components/customer-account-cell";
import { CustomerDialog } from "@/features/customers/components/customer-dialog";
import { listCustomers } from "@/features/customers/customer-service";
import { UserDialog } from "@/features/users/components/user-dialog";
import { UserPasswordDialog } from "@/features/users/components/user-password-dialog";
import { UserRowActions } from "@/features/users/components/user-row-actions";
import { listStaffUsers } from "@/features/users/user-service";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).customers.panel };
}

/**
 * Khách hàng + tài khoản đăng nhập của khách (mỗi khách hàng 1 tài khoản) + tài khoản nhân viên Agena.
 * KTV: chỉ thông tin khách hàng. Admin: thêm cột tài khoản (xem / cấp mật khẩu) và phần nhân viên.
 */
export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const user = await requirePagePermission("customer.manage");
  const isAdmin = can(user.role, "user.manage");
  const [t, sp] = await Promise.all([getDict(), searchParams]);
  const q = typeof sp.q === "string" ? sp.q : "";
  const [rows, staff] = await Promise.all([listCustomers(q, isAdmin), isAdmin ? listStaffUsers() : []]);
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
                  <CustomerAccountCell customerId={r.id} customerName={r.name} accounts={r.accounts} />
                </Td>
              )}
              <Td>
                <ActiveBadge active={r.isActive} labels={t.common} />
              </Td>
              <Td className="w-10">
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
                    username: "",
                    password: "",
                  }}
                />
              </Td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      {isAdmin && (
        <Panel title={u.staffPanel} actions={<UserDialog />}>
          <DataTable headers={[u.username, u.name, u.role, u.phone, u.email, u.lastLogin, t.common.status, ""]} empty={staff.length === 0 ? t.common.noData : undefined} minWidth={900}>
            {staff.map((r) => (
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
                    <UserRowActions id={r.id} name={r.name} isActive={r.isActive} />
                  </div>
                </Td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      )}
    </div>
  );
}
