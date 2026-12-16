import { boolean, index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { USER_ROLES } from "../enums";
import { customers } from "./portal";

/**
 * admin      – nhân viên Agena, toàn quyền (kể cả quản lý tài khoản)
 * technician – kỹ thuật viên Agena: xử lý ticket, quản lý khách hàng/thiết bị
 * customer   – tài khoản của khách hàng (phòng khám, spa…): chỉ thấy ticket của khách hàng mình
 */
export const userRole = pgEnum("user_role", USER_ROLES);

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
};

// Bảng theo chuẩn Better Auth + cột mở rộng.
export const users = pgTable(
  "users",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull().unique(), // email tổng hợp <username>@noemail.local, ẩn khỏi UI
    emailVerified: boolean().notNull().default(false),
    image: text(),
    username: text().unique(),
    displayUsername: text(),
    role: userRole().notNull().default("customer"),
    customerId: integer().references(() => customers.id),
    phone: text(),
    isActive: boolean().notNull().default(true),
    /** Ngôn ngữ người dùng chọn trên web (vi/en) → dùng cho email thông báo. */
    language: text().notNull().default("vi"),
    /** Lần đăng nhập hiện tại và lần trước đó → "có X phản hồi mới kể từ lần đăng nhập trước". */
    lastLoginAt: timestamp({ withTimezone: true }),
    previousLoginAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("users_customer_idx").on(t.customerId), index("users_role_idx").on(t.role)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    ...timestamps,
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = pgTable("verifications", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ...timestamps,
});

/**
 * Bản sao mật khẩu MÃ HÓA HAI CHIỀU (AES-256-GCM, khóa suy từ BETTER_AUTH_SECRET) để Admin xem lại / in thẻ bảo hành.
 * Đăng nhập vẫn kiểm bằng hash trong accounts.password; bảng này chỉ phục vụ hiển thị cho Admin.
 */
export const userSecrets = pgTable("user_secrets", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  passwordEnc: text().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export type { UserRole } from "../enums";
