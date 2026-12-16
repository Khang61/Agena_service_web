import type { ZodError } from "zod";
import { type Dict, translateError } from "@/i18n";
import { AppError } from "./app-error";
import { mapPgError } from "./map-pg-error";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function translateFields(dict: Dict, fields?: Record<string, string>) {
  if (!fields) return undefined;
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, translateError(dict, v)]));
}

export function zodFieldErrors(dict: Dict, err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    out[key] ??= translateError(dict, issue.message);
  }
  return out;
}

/** Chuẩn hóa mọi lỗi thành ActionResult thất bại (đã dịch); lỗi không lường trước → log + thông điệp chung. */
export function toFailure(dict: Dict, err: unknown): Extract<ActionResult, { ok: false }> {
  const appErr = err instanceof AppError ? err : mapPgError(err);
  if (appErr) return { ok: false, error: translateError(dict, appErr.message), fieldErrors: translateFields(dict, appErr.fieldErrors) };
  console.error("[action] lỗi không xác định:", err);
  return { ok: false, error: dict.errors.generic };
}
