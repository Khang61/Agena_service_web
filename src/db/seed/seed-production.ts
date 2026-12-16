import "dotenv/config";
import { randomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { ensureAdmin } from "./ensure-admin";

/**
 * Tạo tài khoản Quản trị đầu tiên (chạy 1 lần sau `pnpm db:migrate`).
 * Đã có tài khoản trùng tên → bỏ qua, không đổi mật khẩu.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const pool = new Pool({ connectionString: url, max: 1 });
  const db = drizzle({ client: pool, casing: "snake_case" });
  try {
    const username = process.env.ADMIN_USERNAME || "admin";
    const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString("base64url");
    if (!(await ensureAdmin(db, username, password))) {
      console.log(`Tài khoản "${username}" đã tồn tại – bỏ qua.`);
      return;
    }
    console.log(`Đã tạo tài khoản Quản trị: ${username}`);
    if (!process.env.ADMIN_PASSWORD) console.log(`Mật khẩu tạm (đổi ngay ở lần đăng nhập đầu): ${password}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
