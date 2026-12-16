"use client";

import { CopyIcon, KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { getUserPasswordAction, resetPasswordAction } from "../user-actions";
import { PasswordField, passwordFieldError } from "./password-field";

/** Tên đăng nhập + mật khẩu + nút sao chép – dùng sau khi tạo tài khoản và trong hộp "Xem mật khẩu". */
export function CredentialBox({ username, password }: { username: string; password: string }) {
  const { t } = useI18n();
  const u = t.users;
  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      toast.success(u.copied);
    } catch {
      toast.error(t.errors.generic);
    }
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded border bg-muted/40 p-3 text-sm">
      <dt className="text-foreground/80">{u.username}</dt>
      <dd className="font-mono text-base">{username}</dd>
      <dt className="text-foreground/80">{u.password}</dt>
      <dd className="flex items-center gap-2">
        <span className="font-mono text-lg tracking-wider">{password}</span>
        <Button variant="ghost" size="icon-sm" onClick={copy} aria-label={u.copy} title={u.copy}>
          <CopyIcon className="text-muted-foreground" />
        </Button>
      </dd>
    </dl>
  );
}

/** Nút chìa khóa trên dòng tài khoản: xem mật khẩu đang dùng, cấp mật khẩu mới. */
export function UserPasswordDialog({ id, name, username }: { id: string; name: string; username: string }) {
  const { t } = useI18n();
  const u = t.users;
  const { pending, run } = useActionSubmit();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState<string | null | undefined>(undefined); // undefined = đang tải
  const [confirming, setConfirming] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);

  function startConfirm(on: boolean) {
    setConfirming(on);
    setNewPassword("");
    setNewPasswordError(null);
  }

  async function load() {
    setPassword(undefined);
    startConfirm(false);
    const res = await getUserPasswordAction({ id });
    setPassword(res.ok ? res.data.password : null);
    if (!res.ok) toast.error(res.error);
  }

  async function issueNew() {
    const localError = passwordFieldError(newPassword, t);
    if (localError) return setNewPasswordError(localError);
    const res = await run(() => resetPasswordAction({ id, password: newPassword }), { success: u.passwordReset });
    if (res.ok) {
      setPassword(res.data.password);
      startConfirm(false);
    } else setNewPasswordError(res.fieldErrors?.password ?? null);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) void load();
      }}
    >
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={u.passwordButton} title={u.passwordButton} />}>
        <KeyRoundIcon className="text-muted-foreground" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{fmt(u.passwordTitle, { name })}</DialogTitle>
          {password === null && <DialogDescription>{u.noStoredPassword}</DialogDescription>}
        </DialogHeader>
        {password === undefined && <p className="text-sm text-muted-foreground">{t.common.loading}</p>}
        {password && <CredentialBox username={username} password={password} />}
        {confirming && (
          <>
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{fmt(u.newPasswordQuestion, { name })}</p>
            <PasswordField
              value={newPassword}
              onChange={(v) => {
                setNewPassword(v);
                setNewPasswordError(null);
              }}
              error={newPasswordError}
            />
          </>
        )}
        <DialogFooter>
          {confirming ? (
            <>
              <Button variant="outline" onClick={() => startConfirm(false)} disabled={pending}>
                {t.common.no}
              </Button>
              <Button onClick={issueNew} disabled={pending}>
                {pending ? t.common.saving : t.common.yes}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => startConfirm(true)} disabled={password === undefined}>
                {u.newPassword}
              </Button>
              <Button onClick={() => setOpen(false)}>{t.common.close}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
