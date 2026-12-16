// Mọi ngày giờ hiển thị theo giờ Việt Nam, không phụ thuộc múi giờ máy chủ/trình duyệt.
export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: VN_TIMEZONE, day: "2-digit", month: "2-digit", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: VN_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function toDate(v: Date | string): Date {
  return typeof v === "string" ? new Date(v) : v;
}

/** Date/ISO → DD.MM.YYYY (định dạng của cổng dịch vụ gốc). */
export function formatDate(v: Date | string | null | undefined): string {
  if (!v) return "";
  // Cột kiểu date trả chuỗi YYYY-MM-DD → không qua múi giờ.
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-");
    return `${d}.${m}.${y}`;
  }
  return dateFmt.format(toDate(v)).replaceAll("/", ".");
}

/** Date/ISO → DD.MM.YYYY HH:mm. */
export function formatDateTime(v: Date | string | null | undefined): string {
  if (!v) return "";
  return dateTimeFmt.format(toDate(v)).replace(",", "").replaceAll("/", ".");
}

const dateTimeSecFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: VN_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

/** Date/ISO → DD.MM.YYYY,HH:mm:ss (dòng tiêu đề tin nhắn, như bản gốc). */
export function formatDateTimeSec(v: Date | string): string {
  return dateTimeSecFmt.format(toDate(v)).replace(", ", ",").replaceAll("/", ".");
}

/** Số byte → chuỗi dễ đọc (KB/MB). */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
