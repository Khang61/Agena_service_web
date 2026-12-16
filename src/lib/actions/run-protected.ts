import type { z, ZodType } from "zod";
import type { Dict } from "@/i18n";
import type { SessionUser } from "@/lib/auth/session-user";
import { type ActionResult, toFailure, zodFieldErrors } from "@/lib/errors/action-result";
import { AppError, forbidden } from "@/lib/errors/app-error";
import type { Permission } from "@/lib/rbac/permissions";
import { can } from "@/lib/rbac/role-permissions";

export type ActionHandler<S extends ZodType, O> = (input: z.output<S>, user: SessionUser) => Promise<O>;

/**
 * Lõi mọi server action: kiểm phiên → kiểm quyền → validate Zod → chạy handler → ActionResult (thông báo đã dịch).
 * Tách khỏi next/headers để test trực tiếp với user giả lập từng vai trò.
 */
export async function runProtected<S extends ZodType, O>(
  dict: Dict,
  user: SessionUser | null,
  permission: Permission | null,
  schema: S,
  handler: ActionHandler<S, O>,
  raw: unknown,
): Promise<ActionResult<O>> {
  try {
    if (!user || !user.isActive) throw new AppError("UNAUTHORIZED", "unauthorized");
    if (permission && !can(user.role, permission)) throw forbidden();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: dict.errors.invalid, fieldErrors: zodFieldErrors(dict, parsed.error) };
    return { ok: true, data: await handler(parsed.data, user) };
  } catch (err) {
    return toFailure(dict, err);
  }
}
