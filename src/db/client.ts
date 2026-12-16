import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, types } from "pg";
import * as schema from "./schema";

// date → giữ chuỗi YYYY-MM-DD (tránh lệch múi giờ).
types.setTypeParser(1082, (v) => v);

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

const globalForDb = globalThis as unknown as { pgPool?: Pool };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu biến môi trường DATABASE_URL");
  const p = new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30_000 });
  // Kết nối rảnh bị đứt (PG khởi động lại, backup...) → chỉ log, không để sập tiến trình.
  p.on("error", (err) => console.error("[pg pool] lỗi kết nối:", err.message));
  return p;
}

// Giữ 1 pool qua các lần hot-reload ở dev. Pool chỉ thật sự kết nối khi có truy vấn đầu tiên.
export const pool = globalForDb.pgPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

export const db: Db = drizzle({ client: pool, schema, casing: "snake_case" });
