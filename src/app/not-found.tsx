import type { Metadata } from "next";
import { PortalShell } from "@/components/layout/portal-shell";
import { NotFoundPanel } from "@/components/not-found-panel";
import { getDict } from "@/i18n/server";
import { getSessionUser } from "@/lib/auth/get-session";

/**
 * 404 cho đường dẫn không tồn tại (vd /abc). Đã đăng nhập → kèm menu portal; chưa → chỉ khung + nút Đăng nhập.
 * notFound() trong các trang đã đăng nhập dùng (app)/not-found.tsx (layout (app) đã vẽ sẵn khung + menu).
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).notFound.title };
}

export default async function NotFound() {
  const user = await getSessionUser();
  return (
    <PortalShell user={user} showNav={!!user}>
      <NotFoundPanel loggedIn={!!user} />
    </PortalShell>
  );
}
