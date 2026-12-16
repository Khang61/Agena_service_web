import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { vi as viDict } from "@/i18n/vi";
import { runProtected } from "@/lib/actions/run-protected";
import type { SessionUser } from "@/lib/auth/session-user";
import { AppError } from "@/lib/errors/app-error";
import { can, isStaff } from "@/lib/rbac/role-permissions";
import { reqText, z } from "@/lib/zod";

const user = (role: SessionUser["role"], extra: Partial<SessionUser> = {}): SessionUser => ({
  id: "u1",
  name: "Test",
  username: "test",
  role,
  customerId: role === "customer" ? 1 : null,
  isActive: true,
  previousLoginAt: null,
  ...extra,
});

const schema = z.object({ name: reqText(10) });
const ok = async () => "done";

describe("phân quyền", () => {
  it("ma trận quyền", () => {
    expect(can("customer", "ticket.create")).toBe(true);
    expect(can("customer", "ticket.manage")).toBe(false);
    expect(can("customer", "ticket.view_all")).toBe(false);
    expect(can("technician", "ticket.manage")).toBe(true);
    expect(can("technician", "user.manage")).toBe(false);
    expect(can("admin", "user.manage")).toBe(true);
    expect(isStaff("customer")).toBe(false);
    expect(isStaff("technician")).toBe(true);
  });
});

describe("runProtected", () => {
  it("chưa đăng nhập → báo theo ngôn ngữ", async () => {
    expect(await runProtected(en, null, null, schema, ok, { name: "a" })).toEqual({ ok: false, error: en.errors.unauthorized, fieldErrors: undefined });
    expect(await runProtected(viDict, null, null, schema, ok, { name: "a" })).toMatchObject({ error: viDict.errors.unauthorized });
  });

  it("thiếu quyền → từ chối", async () => {
    expect(await runProtected(en, user("customer"), "ticket.manage", schema, ok, { name: "a" })).toMatchObject({ ok: false, error: en.errors.forbidden });
  });

  it("dữ liệu sai → lỗi từng ô đã dịch", async () => {
    const r = await runProtected(viDict, user("admin"), null, schema, ok, { name: "  " });
    expect(r).toEqual({ ok: false, error: viDict.errors.invalid, fieldErrors: { name: viDict.errors.required } });
  });

  it("AppError → thông báo đã dịch", async () => {
    const fail = async () => {
      throw new AppError("CONFLICT", "usernameTaken", { username: "usernameTaken" });
    };
    const r = await runProtected(en, user("admin"), "user.manage", schema, fail, { name: "a" });
    expect(r).toEqual({ ok: false, error: en.errors.usernameTaken, fieldErrors: { username: en.errors.usernameTaken } });
  });

  it("hợp lệ → chạy handler", async () => {
    expect(await runProtected(en, user("technician"), "ticket.manage", schema, ok, { name: "a" })).toEqual({ ok: true, data: "done" });
  });
});
