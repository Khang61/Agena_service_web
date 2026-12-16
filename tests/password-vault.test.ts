import { beforeAll, describe, expect, it } from "vitest";
import { decryptPassword, encryptPassword } from "@/lib/auth/password-vault";

beforeAll(() => {
  process.env.BETTER_AUTH_SECRET ??= "test-secret-for-password-vault-0123456789";
});

describe("password vault", () => {
  it("mã hóa rồi giải mã ra đúng mật khẩu, mỗi lần mã hóa ra chuỗi khác nhau", () => {
    const a = encryptPassword("Ab3dEf7h");
    const b = encryptPassword("Ab3dEf7h");
    expect(a).not.toBe(b);
    expect(a).not.toContain("Ab3dEf7h");
    expect(decryptPassword(a)).toBe("Ab3dEf7h");
  });

  it("dữ liệu bị sửa hoặc sai định dạng → null", () => {
    const enc = encryptPassword("Ab3dEf7h");
    const parts = enc.split(":");
    parts[3] = Buffer.from("xxxxxxxx").toString("base64");
    expect(decryptPassword(parts.join(":"))).toBeNull();
    expect(decryptPassword("plain-text")).toBeNull();
  });
});
