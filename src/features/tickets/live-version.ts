import "server-only";
import { and, count, eq, max } from "drizzle-orm";
import { db } from "@/db/client";
import { tickets } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session-user";
import { isStaff } from "@/lib/rbac/role-permissions";

/**
 * "Phiên bản" dữ liệu người dùng đang xem. Mọi thao tác trên ticket (tin nhắn, trạng thái, tài liệu,
 * linh kiện, vận chuyển…) đều cập nhật tickets.updated_at → chuỗi này đổi → trình duyệt tự làm mới trang.
 * - Có ticketId: chỉ theo dõi ticket đó (trang chi tiết).
 * - Không có: mọi ticket người dùng được thấy (trang chủ, danh sách) – thêm số lượng để bắt ticket mới.
 */
export async function getLiveVersion(user: SessionUser, ticketId: number | null): Promise<string> {
  const scope = isStaff(user.role) ? undefined : eq(tickets.customerId, user.customerId ?? -1);
  const [r] = await db
    .select({ n: count(), last: max(tickets.updatedAt) })
    .from(tickets)
    .where(and(scope, ticketId ? eq(tickets.id, ticketId) : undefined));
  return `${r.n}:${r.last?.getTime() ?? 0}`;
}
