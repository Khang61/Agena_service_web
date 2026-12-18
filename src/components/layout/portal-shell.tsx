import { APP_VERSION } from "@/config/site";
import { getDict } from "@/i18n/server";
import type { SessionUser } from "@/lib/auth/session-user";
import { can } from "@/lib/rbac/role-permissions";
import { LanguageSwitcher } from "./language-switcher";
import { type NavKey, PortalNav } from "./portal-nav";

function navFor(user: SessionUser): NavKey[] {
  const items: NavKey[] = ["home", "list", "new"];
  if (can(user.role, "customer.manage")) items.push("customers");
  if (can(user.role, "device.manage")) items.push("devices");
  items.push("changePassword");
  return items;
}

/** Khung chung mọi trang: tiêu đề cổng, nút điều hướng, nội dung, chân trang. */
export async function PortalShell({ user, showNav = true, children }: { user: SessionUser | null; showNav?: boolean; children: React.ReactNode }) {
  const t = await getDict();
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-[1920px] flex-col px-3 py-4 sm:px-[25px] sm:py-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3 sm:mt-6 sm:mb-10">
        <h1 className="pt-1 text-[1.75rem] leading-tight font-normal text-[#191919] sm:pl-[46px] sm:text-[2.4rem]">{t.site.title}</h1>
        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden text-right text-xs leading-tight text-muted-foreground sm:block">
              <div className="font-medium text-foreground">{user.name}</div>
              <div>{t.roles[user.role]}</div>
            </div>
          )}
          <LanguageSwitcher />
        </div>
      </header>

      {user && showNav && (
        <div className="mb-5 sm:mb-[46px]">
          <PortalNav items={navFor(user)} />
        </div>
      )}

      <main className="flex-1">{children}</main>

      <footer className="mt-6 font-mono text-[11px] leading-snug text-[#191919]">
        <div>Version: {APP_VERSION}</div>
        <div>{t.site.footerCopyright}</div>
        <div>{t.site.footerBrand}</div>
      </footer>
    </div>
  );
}
