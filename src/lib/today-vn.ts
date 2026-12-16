// Mọi khái niệm "hôm nay" (hạn trả, hạn hiệu chuẩn, HSD) tính theo giờ Việt Nam,
// không phụ thuộc múi giờ của máy chủ.
export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: VN_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Ngày theo giờ VN dạng YYYY-MM-DD. */
export function todayVN(now: Date = new Date()): string {
  return dateFormatter.format(now);
}

/** Chuỗi YYYY-MM-DD là ngày có thật (loại 2026-13-45, 2026-02-30...). */
export function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Cộng/trừ số ngày cho chuỗi YYYY-MM-DD (tính theo lịch, không theo giờ). */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** YYMM theo giờ VN, dùng cho số phiếu. */
export function yymmVN(now: Date = new Date()): string {
  const iso = todayVN(now);
  return iso.slice(2, 4) + iso.slice(5, 7);
}

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN_TIMEZONE,
  dateStyle: "short",
  timeStyle: "short",
});

export function formatDateTimeVN(value: Date | string): string {
  return dateTimeFormatter.format(typeof value === "string" ? new Date(value) : value);
}

/** YYYY-MM-DD → DD/MM/YYYY */
export function formatDateVN(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
