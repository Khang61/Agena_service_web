import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export function uploadRoot(): string {
  // Thư mục do cấu hình chỉ định lúc chạy → không để bundler truy vết.
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./uploads");
}

/** Đường dẫn tuyệt đối của 1 file trong thư mục upload; chặn thoát ra ngoài thư mục gốc. */
export function uploadPath(relPath: string): string {
  const root = uploadRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, relPath);
  if (!full.startsWith(root + path.sep)) throw new Error("Đường dẫn file không hợp lệ");
  return full;
}

/** Ghi file vào UPLOAD_DIR/yyyy/mm/<uuid>.<ext>; tên lưu = uuid nên không đoán/ghi đè được. */
export async function storeFile(bytes: Uint8Array, ext: string): Promise<string> {
  const now = new Date();
  const relDir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rel = `${relDir}/${randomUUID()}.${ext}`;
  await mkdir(uploadPath(relDir), { recursive: true });
  await writeFile(uploadPath(rel), bytes);
  return rel;
}

export async function removeFile(relPath: string) {
  await unlink(uploadPath(relPath)).catch(() => undefined);
}
