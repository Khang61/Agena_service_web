import "server-only";
import type { z, ZodType } from "zod";
import { getDict } from "@/i18n/server";
import { getSessionUser } from "@/lib/auth/get-session";
import type { ActionResult } from "@/lib/errors/action-result";
import type { Permission } from "@/lib/rbac/permissions";
import { type ActionHandler, runProtected } from "./run-protected";

/**
 * Tạo server action có kiểm quyền. Dùng trong file "use server":
 *   export const saveX = protectedAction("customer.manage", schema, async (input, user) => ...)
 * `permission = null` → chỉ cần đăng nhập.
 */
export function protectedAction<S extends ZodType, O>(
  permission: Permission | null,
  schema: S,
  handler: ActionHandler<S, O>,
): (raw: z.input<S>) => Promise<ActionResult<O>> {
  return async (raw) => runProtected(await getDict(), await getSessionUser(), permission, schema, handler, raw);
}
