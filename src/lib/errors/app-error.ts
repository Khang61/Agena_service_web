import type { ErrorKey } from "@/i18n";

export type AppErrorCode = "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "INTERNAL";

/**
 * Lỗi nghiệp vụ. `message` và giá trị của `fieldErrors` là khóa trong từ điển errors (vd "required"),
 * được dịch sang ngôn ngữ của người dùng ở runProtected.
 */
export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: ErrorKey,
    public readonly fieldErrors?: Record<string, ErrorKey>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const forbidden = () => new AppError("FORBIDDEN", "forbidden");
export const notFound = () => new AppError("NOT_FOUND", "notFound");
