import { describe, expect, it } from "vitest";
import { saveCustomerSchema } from "@/features/customers/customer-schemas";
import { accountPassword } from "@/features/users/user-schemas";

describe("mật khẩu Admin tự nhập cho tài khoản", () => {
  it("bắt buộc nhập, tối thiểu 8 ký tự, bỏ khoảng trắng hai đầu", () => {
    expect(accountPassword.safeParse("").error?.issues[0]?.message).toBe("required");
    expect(accountPassword.safeParse("   ").error?.issues[0]?.message).toBe("required");
    expect(accountPassword.safeParse("abc1234").error?.issues[0]?.message).toBe("passwordMin");
    expect(accountPassword.safeParse("x".repeat(129)).success).toBe(false);
    expect(accountPassword.parse("  KhachHang2026 ")).toBe("KhachHang2026");
  });

  it("thêm khách hàng: có tên đăng nhập thì phải có mật khẩu; không tạo tài khoản thì không cần", () => {
    const base = { name: "Spa A", isActive: true };
    const noPw = saveCustomerSchema.safeParse({ ...base, username: "spa.a", password: null });
    expect(noPw.success).toBe(false);
    expect(noPw.error?.issues[0]?.path).toEqual(["password"]);
    expect(saveCustomerSchema.parse({ ...base, username: "spa.a", password: "KhachHang2026" }).password).toBe("KhachHang2026");
    expect(saveCustomerSchema.parse({ ...base, username: null, password: null }).password).toBeNull();
  });
});
