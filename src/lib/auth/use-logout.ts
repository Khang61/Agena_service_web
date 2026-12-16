"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { authClient } from "./auth-client";

/** Đăng xuất rồi về trang đăng nhập; lỗi thì báo rõ, không chuyển trang. */
export function useLogout() {
  const router = useRouter();
  const { t } = useI18n();
  return async function logout() {
    const { error } = await authClient.signOut();
    if (error) {
      toast.error(error.code === "INVALID_ORIGIN" ? t.logout.invalidOrigin : fmt(t.logout.failed, { message: error.message ?? "?" }));
      return;
    }
    router.replace("/login");
    router.refresh();
  };
}
