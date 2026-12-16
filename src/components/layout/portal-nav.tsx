"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useI18n } from "@/i18n/client";
import { useLogout } from "@/lib/auth/use-logout";

export type NavKey = "home" | "list" | "new" | "customers" | "devices" | "changePassword";

const HREF: Record<NavKey, string> = {
  home: "/",
  list: "/tickets",
  new: "/tickets/new",
  customers: "/admin/customers",
  devices: "/admin/devices",
  changePassword: "/change-password",
};

function isActive(key: NavKey, path: string) {
  if (key === "home") return path === "/";
  if (key === "list") return path === "/tickets" || (/^\/tickets\/\d+/.test(path) && path !== "/tickets/new");
  return path === HREF[key] || path.startsWith(HREF[key] + "/");
}

const itemClass = "valo-btn flex items-center justify-center text-center text-base";

/** Hàng nút điều hướng như cổng dịch vụ gốc: Trang chủ · Danh sách · Tạo mới · … · Đổi mật khẩu · Đăng xuất. */
export function PortalNav({ items }: { items: NavKey[] }) {
  const { t } = useI18n();
  const path = usePathname();
  const logout = useLogout();

  return (
    <nav
      className="grid gap-y-2"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${items.length > 5 ? 130 : 150}px), 1fr))`, columnGap: 15 }}
    >
      {items.map((key) => (
        <Link
          key={key}
          href={HREF[key]}
          aria-current={isActive(key, path) ? "page" : undefined}
          className={itemClass}
        >
          {t.nav[key]}
        </Link>
      ))}
      <AlertDialog>
        <AlertDialogTrigger render={<button type="button" className={itemClass} />}>{t.nav.logout}</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.logout.title}</AlertDialogTitle>
            <AlertDialogDescription>{t.logout.question}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.no}</AlertDialogCancel>
            <AlertDialogAction onClick={() => logout()}>{t.common.yes}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </nav>
  );
}
