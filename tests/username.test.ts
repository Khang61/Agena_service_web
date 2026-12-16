import { describe, expect, it } from "vitest";
import { suggestUsername, USERNAME_PATTERN } from "@/lib/auth/username";

describe("gợi ý tên đăng nhập từ tên khách hàng", () => {
  it.each([
    ["Phòng khám Ánh Dương", "pk.anhduong"],
    ["Phòng Khám Da liễu Ánh Dương", "pk.dalieuanhduong"],
    ["Spa Hoa Sen", "spa.hoasen"],
    ["Thẩm mỹ viện Đông Á", "tmv.donga"],
    ["Huỳnh Trọng Khang", "huynhtrongkhang"],
    ["Spa", "spa"],
    ["  Bệnh viện Da liễu TP.HCM  ", "bv.dalieutphcm"],
    ["An", "an0"],
    ["!!!", ""],
  ])("%s → %s", (name, expected) => {
    expect(suggestUsername(name)).toBe(expected);
  });

  it("tên dài vẫn hợp lệ (tối đa 30 ký tự)", () => {
    const u = suggestUsername("Phòng khám Chuyên khoa Da liễu Thẩm mỹ Quốc tế Sài Gòn");
    expect(u.length).toBeLessThanOrEqual(30);
    expect(u).toMatch(USERNAME_PATTERN);
  });
});
