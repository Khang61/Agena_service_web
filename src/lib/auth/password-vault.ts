import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Lưu mật khẩu dạng mã hóa HAI CHIỀU để Admin xem lại.
 * - AES-256-GCM, khóa suy ra từ BETTER_AUTH_SECRET (HKDF) → lộ riêng file backup database thì vẫn không đọc được.
 * - Đổi BETTER_AUTH_SECRET → các bản đã lưu không giải mã được nữa (Admin cấp mật khẩu mới là xong).
 * Không import "server-only" để script triển khai (deploy.mjs) dùng chung được; chỉ dùng phía server.
 */

const VERSION = "v1";

function key(): Buffer {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Thiếu BETTER_AUTH_SECRET");
  return Buffer.from(hkdfSync("sha256", secret, "agena-password-vault", VERSION, 32));
}

export function encryptPassword(password: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64"), cipher.getAuthTag().toString("base64"), ct.toString("base64")].join(":");
}

/** null nếu dữ liệu hỏng hoặc khóa đã đổi. */
export function decryptPassword(stored: string): string | null {
  const [ver, iv, tag, ct] = stored.split(":");
  if (ver !== VERSION || !iv || !tag || !ct) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(ct, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
