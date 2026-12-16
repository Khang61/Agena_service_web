import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/layout/portal-shell";
import { Panel } from "@/components/panel";
import { getDict } from "@/i18n/server";
import { getSessionUser } from "@/lib/auth/get-session";
import { safeNextPath } from "@/lib/safe-next-path";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).login.panel };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSessionUser()) redirect("/");
  const [{ next }, t] = await Promise.all([searchParams, getDict()]);
  return (
    <PortalShell user={null}>
      <Panel title={t.login.panel}>
        <LoginForm nextPath={safeNextPath(next)} />
      </Panel>
    </PortalShell>
  );
}
