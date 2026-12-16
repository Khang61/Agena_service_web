import { en } from "./en";
import { type Dict, vi } from "./vi";

export const LANGS = ["vi", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "vi";
export const LANG_COOKIE = "lang";
export type { Dict };

const DICTS: Record<Lang, Dict> = { vi, en };

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

export function getDictFor(lang: Lang): Dict {
  return DICTS[lang];
}

/** Thay {tên} trong chuỗi bằng giá trị tương ứng. */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

export type ErrorKey = keyof Dict["errors"];

/** Khóa lỗi (vd "required") → câu thông báo theo ngôn ngữ; chuỗi lạ thì giữ nguyên. */
export function translateError(dict: Dict, keyOrText: string): string {
  return (dict.errors as Record<string, string>)[keyOrText] ?? keyOrText;
}
