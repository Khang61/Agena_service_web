import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { users } from "./schema";
import { ensureAdmin } from "./seed/ensure-admin";

/**
 * Chạy mỗi lần container khởi động (trước server.js):
 *  1. Áp dụng migration còn thiếu (an toàn chạy lại nhiều lần).
 *  2. CSDL chưa có Quản trị nào → tạo từ ADMIN_USERNAME / ADMIN_PASSWORD.
 * Không bao giờ in mật khẩu ra log.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const pool = new Pool({ connectionString: url, max: 1 });
  const db = drizzle({ client: pool, casing: "snake_case" });
  try {
    await waitForDb(pool);
    await migrate(db, { migrationsFolder: process.env.MIGRATIONS_DIR || "./src/db/migrations" });
    console.log("[deploy] Migration xong");

    const [{ admins }] = await db.select({ admins: count() }).from(users).where(eq(users.role, "admin"));
    if (admins > 0) {
      console.log(`[deploy] Đã có ${admins} tài khoản Quản trị – bỏ qua tạo admin`);
      return;
    }
    const username = process.env.ADMIN_USERNAME || "admin";
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) {
      throw new Error("CSDL chưa có Quản trị: đặt ADMIN_PASSWORD (tối thiểu 8 ký tự) trong .env rồi khởi động lại");
    }
    await ensureAdmin(db, username, password);
    console.log(`[deploy] Đã tạo tài khoản Quản trị "${username}" (nên tự đổi mật khẩu sau lần đăng nhập đầu)`);
  } finally {
    await pool.end();
  }
}

/** PostgreSQL có thể chưa sẵn sàng ngay khi container web khởi động. */
async function waitForDb(pool: Pool) {
  for (let i = 1; ; i++) {
    try {
      await pool.query("select 1");
      return;
    } catch (err) {
      if (i >= 30) throw err;
      console.log(`[deploy] Chờ CSDL sẵn sàng (${i}/30)...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

main().catch((err) => {
  console.error("[deploy] LỖI:", err instanceof Error ? err.message : err);
  process.exit(1);
});
