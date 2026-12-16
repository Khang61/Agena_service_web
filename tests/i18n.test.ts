import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { fmt, translateError } from "@/i18n";
import { vi as viDict } from "@/i18n/vi";

function keys(o: object, prefix = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
}

function placeholders(s: string) {
  return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe("từ điển", () => {
  it("tiếng Việt và tiếng Anh có cùng bộ khóa", () => {
    expect(keys(en).sort()).toEqual(keys(viDict).sort());
  });

  it("chỗ điền giá trị {…} khớp nhau giữa 2 ngôn ngữ", () => {
    const get = (o: object, path: string) => path.split(".").reduce<unknown>((a, k) => (a as Record<string, unknown>)[k], o) as string;
    for (const k of keys(viDict)) expect(placeholders(get(en, k)), k).toEqual(placeholders(get(viDict, k)));
  });

  it("fmt thay giá trị, giữ nguyên chỗ không có giá trị", () => {
    expect(fmt("Ticket #{id} – {device}", { id: 250163 })).toBe("Ticket #250163 – {device}");
  });

  it("translateError dịch khóa lỗi, giữ nguyên chuỗi lạ", () => {
    expect(translateError(en, "required")).toBe("Required");
    expect(translateError(viDict, "required")).toBe("Bắt buộc nhập");
    expect(translateError(en, "something else")).toBe("something else");
  });
});
