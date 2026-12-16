import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { DEFAULT_LANG, getDictFor, isLang, LANG_COOKIE, type Lang } from "./index";

export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : DEFAULT_LANG;
});

export async function getDict() {
  return getDictFor(await getLang());
}
