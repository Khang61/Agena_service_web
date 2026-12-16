import { LiveRefresh } from "@/components/layout/live-refresh";
import { PortalShell } from "@/components/layout/portal-shell";
import { requireUser } from "@/lib/auth/get-session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <PortalShell user={user}>
      {/* Tự cập nhật khi có ticket / tin nhắn mới, không cần tải lại trang. */}
      <LiveRefresh />
      {children}
    </PortalShell>
  );
}
