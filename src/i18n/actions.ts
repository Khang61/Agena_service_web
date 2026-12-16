"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth/get-session";
import { isLang, LANG_COOKIE } from "./index";

export async function setLanguageAction(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  // Đã đăng nhập → nhớ ngôn ngữ theo tài khoản để gửi email đúng ngôn ngữ.
  const user = await getSessionUser();
  if (user) await db.update(users).set({ language: lang }).where(eq(users.id, user.id));
}
