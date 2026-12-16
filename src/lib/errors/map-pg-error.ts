import { AppError } from "./app-error";

type PgLikeError = { code?: string; constraint?: string; cause?: unknown };

/** Drizzle bọc lỗi pg trong `cause` → lần theo chuỗi cause để tìm mã lỗi PG. */
function findPgError(err: unknown): PgLikeError | undefined {
  let cur: unknown = err;
  for (let i = 0; i < 5 && cur && typeof cur === "object"; i++) {
    const e = cur as PgLikeError;
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) return e;
    cur = e.cause;
  }
  return undefined;
}

/** Chuyển lỗi PostgreSQL thành AppError (khóa lỗi trong từ điển). */
export function mapPgError(err: unknown): AppError | undefined {
  const pg = findPgError(err);
  if (!pg) return undefined;
  switch (pg.code) {
    case "23505":
      if (pg.constraint?.includes("users_email")) return new AppError("CONFLICT", "emailTaken", { email: "emailTaken" });
      if (pg.constraint?.includes("username")) return new AppError("CONFLICT", "usernameTaken", { username: "usernameTaken" });
      if (pg.constraint?.includes("device_models_name")) return new AppError("CONFLICT", "modelNameTaken", { name: "modelNameTaken" });
      if (pg.constraint?.includes("devices_serial")) return new AppError("CONFLICT", "serialTaken", { serialNumber: "serialTaken" });
      if (pg.constraint?.includes("handpieces")) return new AppError("CONFLICT", "handpieceDuplicate");
      return new AppError("CONFLICT", "conflict");
    case "22007":
    case "22008":
      return new AppError("VALIDATION", "invalidDate");
    case "23503":
      return new AppError("CONFLICT", "referenced");
    case "40P01":
    case "40001":
      return new AppError("CONFLICT", "busy");
    default:
      return undefined;
  }
}
