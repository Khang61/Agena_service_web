import { TICKET_STATE_VALUES, type TicketState } from "@/db/enums";

export const TICKET_STATES = TICKET_STATE_VALUES;

/** Màu trạng thái (giữ theo bảng màu của cổng dịch vụ gốc). */
export const STATE_COLORS: Record<TicketState, string> = {
  requested: "#80CB69",
  opened: "#C1CDCF",
  in_progress: "#7CD5E8",
  waiting: "#D8846A",
  can_be_closed: "#E6C274",
  closed: "#D19C29",
};

/** Bộ lọc trạng thái trên trang Danh sách: Tất cả / Đang mở (mọi trạng thái trừ Đã đóng) / từng trạng thái. */
export const STATE_FILTERS = ["all", "open", ...TICKET_STATES] as const;
export type StateFilter = (typeof STATE_FILTERS)[number];
export const DEFAULT_STATE_FILTER: StateFilter = "open";

export const FILTER_CATEGORIES = [
  "ticket",
  "customer",
  "custTech",
  "deviceName",
  "serial",
  "hp",
  "requestDate",
  "state",
  "waitingSince",
  "agenaTech",
  "deliveryDate",
  "errorDescription",
] as const;
export type FilterCategory = (typeof FILTER_CATEGORIES)[number];
/** Chỉ nhân viên Agena mới lọc/xem theo khách hàng. */
export const STAFF_ONLY_CATEGORIES: readonly FilterCategory[] = ["customer"];

export const PAGE_SIZE = 50;

export function parseStateFilter(v: unknown): StateFilter {
  return typeof v === "string" && (STATE_FILTERS as readonly string[]).includes(v) ? (v as StateFilter) : DEFAULT_STATE_FILTER;
}

export function parseCategory(v: unknown, staff: boolean): FilterCategory {
  const ok = typeof v === "string" && (FILTER_CATEGORIES as readonly string[]).includes(v);
  if (!ok) return "ticket";
  const c = v as FilterCategory;
  return !staff && STAFF_ONLY_CATEGORIES.includes(c) ? "ticket" : c;
}

/**
 * "Thời gian chờ" dạng 06d17h03m: từ lúc gửi đến khi Agena đề nghị đóng / đóng ticket;
 * ticket còn mở thì tính đến hiện tại. Tính ở server để không lệch giữa server và trình duyệt.
 */
export function waitingDuration(
  t: { state: string; createdAt: Date; stateChangedAt: Date },
  now: Date = new Date(),
): string {
  const end = t.state === "can_be_closed" || t.state === "closed" ? t.stateChangedAt : now;
  const totalMin = Math.max(0, Math.floor((end.getTime() - t.createdAt.getTime()) / 60_000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d)}d${p(h)}h${p(m)}m`;
}

/** Màu chữ trên nền màu trạng thái: chữ trắng cho nền đậm, chữ tối cho nền nhạt (đủ tương phản để đọc). */
export const STATE_TEXT: Record<TicketState, string> = {
  requested: "#14301a",
  opened: "#1f2a30",
  in_progress: "#0e3640",
  waiting: "#ffffff",
  can_be_closed: "#3d2e05",
  closed: "#ffffff",
};
