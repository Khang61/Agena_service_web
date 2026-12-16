/** Tên đăng nhập: chữ thường, không khoảng trắng. Dùng chung cho Better Auth và service tạo user. */
export function normalizeUsername(raw: string): string {
  return raw.normalize("NFC").trim().toLowerCase();
}

// Khớp validator mặc định của Better Auth username plugin (chữ, số, _ và .; tối đa 30).
export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

/** Email tổng hợp vì Better Auth bắt buộc email; không hiển thị trên UI. */
export function syntheticEmail(username: string): string {
  return `${normalizeUsername(username)}${SYNTHETIC_EMAIL_DOMAIN}`;
}

export const SYNTHETIC_EMAIL_DOMAIN = "@noemail.local";

/** Email thật để gửi thông báo (null nếu chỉ là email tổng hợp). */
export function realEmail(email: string | null | undefined): string | null {
  return email && !email.endsWith(SYNTHETIC_EMAIL_DOMAIN) ? email : null;
}

// Cụm từ loại hình hay gặp ở đầu tên khách hàng → viết tắt (đã bỏ dấu, chữ thường).
const PREFIXES: [string, string][] = [
  ["phong kham", "pk"],
  ["tham my vien", "tmv"],
  ["benh vien", "bv"],
  ["trung tam", "tt"],
  ["cong ty", "cty"],
  ["tham my", "tm"],
  ["thammy", "tm"],
  ["spa", "spa"],
  ["clinic", "clinic"],
];

/** Bỏ dấu tiếng Việt (kể cả đ/Đ) → chữ thường không dấu. */
export function stripVietnamese(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}

/**
 * Gợi ý tên đăng nhập từ tên khách hàng: "Phòng khám Ánh Dương" → "pk.anhduong", "Spa Hoa Sen" → "spa.hoasen".
 * Luôn khớp USERNAME_PATTERN (trả về "" nếu tên không có chữ/số nào).
 */
export function suggestUsername(customerName: string): string {
  const words = stripVietnamese(customerName).replace(/[^a-z0-9]+/g, " ").trim();
  if (!words) return "";
  let prefix = "";
  let rest = words;
  for (const [phrase, short] of PREFIXES) {
    if (rest === phrase) break;
    if (rest.startsWith(phrase + " ")) {
      prefix = short;
      rest = rest.slice(phrase.length + 1);
      break;
    }
  }
  const body = rest.replace(/ /g, "");
  let name = prefix ? `${prefix}.${body}` : body;
  name = name.slice(0, 30).replace(/[._]+$/, "");
  return name.length >= 3 ? name : name.padEnd(3, "0");
}
