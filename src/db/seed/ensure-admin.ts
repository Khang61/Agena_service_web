import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { encryptPassword } from "../../lib/auth/password-vault";
import { normalizeUsername, syntheticEmail } from "../../lib/auth/username";
import { accounts, users, userSecrets } from "../schema";

/**
 * Tạo tài khoản Quản trị nếu chưa có tên đăng nhập này (nên tự đổi mật khẩu sau lần đăng nhập đầu).
 * Trả về false nếu tài khoản đã tồn tại (không đổi mật khẩu).
 */
export async function ensureAdmin(db: NodePgDatabase, rawUsername: string, password: string): Promise<boolean> {
  const username = normalizeUsername(rawUsername);
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (exists) return false;
  const id = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id,
      name: "Quản trị Agena",
      username,
      displayUsername: username,
      email: syntheticEmail(username),
      role: "admin",
    });
    await tx.insert(accounts).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(password) });
    await tx.insert(userSecrets).values({ userId: id, passwordEnc: encryptPassword(password) });
  });
  return true;
}
