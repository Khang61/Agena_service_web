import type { UserRole } from "@/db/enums";
import { PERMISSIONS, type Permission } from "./permissions";

// Ma trận quyền duy nhất của hệ thống. Sửa quyền = sửa file này.
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: PERMISSIONS,
  technician: ["ticket.create", "ticket.view_all", "ticket.manage", "customer.manage", "device.manage"],
  customer: ["ticket.create"],
};

export function can(role: UserRole | null | undefined, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}

/** Nhân viên Agena (admin/kỹ thuật viên) – đối lập với tài khoản khách hàng. */
export function isStaff(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "technician";
}
