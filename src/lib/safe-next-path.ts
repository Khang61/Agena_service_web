/**
 * Chỉ cho chuyển hướng sau đăng nhập tới đường dẫn nội bộ (chống open redirect).
 * Chặn "//evil.com", "/\evil.com" (trình duyệt coi "\" như "/"), URL tuyệt đối, ký tự điều khiển.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  if (/[\\\u0000-\u001f]/.test(next) || next.startsWith("//")) return "/";
  try {
    const base = "http://internal.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
