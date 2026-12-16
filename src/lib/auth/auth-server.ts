import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { isLang, LANG_COOKIE } from "@/i18n";
import { ALLOWED_AUTH_PATHS } from "./login-guard";
import { normalizeUsername } from "./username";

const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const isTest = process.env.NODE_ENV === "test";

// Header chứa IP thật của người dùng (để giới hạn đăng nhập sai theo IP).
// Sau Cloudflare: IP_ADDRESS_HEADERS=cf-connecting-ip. Bỏ trống = mặc định x-forwarded-for.
const ipAddressHeaders = (process.env.IP_ADDRESS_HEADERS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const auth = betterAuth({
  appName: "Agena Service Portal",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: users, session: sessions, account: accounts, verification: verifications },
  }),
  // Chỉ Agena tạo tài khoản (trang Tài khoản), không cho tự đăng ký.
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8 },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      customerId: { type: "number", required: false, input: false },
      isActive: { type: "boolean", required: false, defaultValue: true, input: false },
      previousLoginAt: { type: "date", required: false, input: false },
    },
  },
  // Nhớ đăng nhập 365 ngày, tự gia hạn mỗi ngày khi còn dùng → quét QR trên thẻ bảo hành là vào thẳng, không cần đăng nhập lại.
  session: { expiresIn: 60 * 60 * 24 * 365, updateAge: 60 * 60 * 24 },
  ...(ipAddressHeaders.length ? { advanced: { ipAddress: { ipAddressHeaders } } } : {}),
  // Chống dò mật khẩu: tối đa 10 lần đăng nhập / phút / IP (cổng mở ra Internet cho khách hàng).
  rateLimit: {
    enabled: !isTest,
    window: 60,
    max: 200,
    customRules: { "/sign-in/username": { window: 60, max: 10 } },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!ALLOWED_AUTH_PATHS.has(ctx.path)) throw new APIError("NOT_FOUND");
      if (ctx.path !== "/sign-in/username") return;
      const name = typeof ctx.body?.username === "string" ? normalizeUsername(ctx.body.username) : "";
      if (!name) return;
      const [u] = await db.select({ isActive: users.isActive }).from(users).where(eq(users.username, name));
      if (u && !u.isActive) throw new APIError("FORBIDDEN", { message: "ACCOUNT_LOCKED" });
    }),
    // Đăng nhập thành công → lưu mốc lần trước để báo "phản hồi mới kể từ lần đăng nhập trước".
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/username") return;
      const s = ctx.context.newSession;
      if (!s) return;
      // Ngôn ngữ đang chọn ở trang đăng nhập → ghi vào tài khoản (dùng cho email thông báo).
      const lang = ctx.getCookie(LANG_COOKIE);
      await db
        .update(users)
        .set({ previousLoginAt: sql`${users.lastLoginAt}`, lastLoginAt: new Date(), ...(isLang(lang) ? { language: lang } : {}) })
        .where(eq(users.id, s.user.id));
    }),
  },
  databaseHooks: {
    session: {
      create: {
        // Chốt chặn cuối: không tạo phiên cho tài khoản bị khóa.
        before: async (session) => {
          const [u] = await db.select({ isActive: users.isActive }).from(users).where(eq(users.id, session.userId));
          if (!u?.isActive) return false;
        },
      },
    },
  },
  plugins: [username({ usernameNormalization: normalizeUsername }), nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
