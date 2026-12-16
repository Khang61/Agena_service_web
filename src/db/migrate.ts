import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/** Áp dụng migration lên DATABASE_URL (dùng cho dev, test, production). */
export async function runMigrations(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "./src/db/migrations" });
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("src/db/migrate.ts")) {
  runMigrations()
    .then(() => console.log("Migration xong"))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
