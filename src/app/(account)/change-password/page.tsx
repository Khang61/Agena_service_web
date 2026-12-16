import type { Metadata } from "next";
import { PortalShell } from "@/components/layout/portal-shell";
import { Panel } from "@/components/panel";
import { getDict } from "@/i18n/server";
import { requireUser } from "@/lib/auth/get-session";
import { ChangePasswordForm } from "@/features/users/components/change-password-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).password.panel };
}

// Đổi mật khẩu là tùy chọn (không bắt buộc) – ai đăng nhập cũng tự đổi được.
export default async function ChangePasswordPage() {
  const [user, t] = await Promise.all([requireUser(), getDict()]);
  return (
    <PortalShell user={user}>
      <Panel title={t.password.panel}>
        <ChangePasswordForm />
      </Panel>
    </PortalShell>
  );
}
