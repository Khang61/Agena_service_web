"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";
import { authClient } from "@/lib/auth/auth-client";
import { FormRow } from "@/components/form/form-row";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error: err } = await authClient.signIn.username({
      username: String(form.get("username") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    });
    if (err) {
      setError(err.status === 429 ? t.login.tooFast : err.status === 403 ? t.login.locked : t.login.wrong);
      setPending(false);
      return;
    }
    router.replace(nextPath);
    router.refresh();
  }

  return (
    <form method="post" onSubmit={onSubmit} className="max-w-xl">
      <p className="mb-5 text-base text-foreground sm:ml-[11rem]">{t.login.welcome}</p>
      <div className="flex flex-col gap-4">
        <FormRow label={t.login.username} htmlFor="username" required>
          <Input
            id="username"
            name="username"
            placeholder={t.login.usernamePlaceholder}
            autoComplete="username"
            autoCapitalize="none"
            required
            autoFocus
            className="sm:max-w-[232px]"
          />
        </FormRow>
        <FormRow label={t.login.password} htmlFor="password" required>
          <Input id="password" name="password" type="password" autoComplete="current-password" required className="sm:max-w-[232px]" />
        </FormRow>
        <FormRow label="">
          {error && (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" variant="outline" size="lg" disabled={pending} className="px-5">
            {pending ? t.login.submitting : t.login.submit}
          </Button>
        </FormRow>
      </div>
    </form>
  );
}
