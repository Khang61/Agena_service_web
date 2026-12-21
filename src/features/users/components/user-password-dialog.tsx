"use client";

import { CopyIcon, KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { updateCredentialsAction } from "../user-actions";
import { PasswordField, passwordFieldError } from "./password-field";

/** Tên đăng nhập + mật khẩu + nút sao chép – hiện 1 lần sau khi tạo tài khoản / đặt lại mật khẩu. */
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

/**
 * Nút chìa khóa (dòng nhân viên và dòng khách hàng): Admin đổi tên đăng nhập và/hoặc đặt mật khẩu mới.
 * Web không lưu mật khẩu nên không xem lại được; đặt mới xong hiện 1 lần để Admin ghi lại gửi người dùng.
 */
export function UserPasswordDialog({ id, name, username }: { id: string; name: string; username: string }) {
  const { t } = useI18n();
  const u = t.users;
  const { pending, run } = useActionSubmit();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<{ username: string; password: string } | null>(null);
  const [newUsername, setNewUsername] = useState(username);
  const [newPassword, setNewPassword] = useState("");
  const [errors, setErrors] = useState<{ username?: string | null; password?: string | null }>({});
  const changed = newUsername.trim().toLowerCase() !== username || newPassword.trim() !== "";

  async function save() {
    const usernameError = newUsername.trim() ? null : t.errors.required;
    const passwordError = newPassword.trim() ? passwordFieldError(newPassword, t) : null;
    if (usernameError || passwordError) return setErrors({ username: usernameError, password: passwordError });
    const res = await run(() => updateCredentialsAction({ id, username: newUsername, password: newPassword.trim() || null }), {
      success: newPassword.trim() ? u.passwordReset : u.credentialsSaved,
    });
    if (!res.ok) return setErrors({ username: res.fieldErrors?.username, password: res.fieldErrors?.password });
    // Có mật khẩu mới → hiện để ghi lại; chỉ đổi tên → đóng luôn.
    if (res.data.password) setDone({ username: res.data.username, password: res.data.password });
    else setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setDone(null);
          setNewUsername(username);
          setNewPassword("");
          setErrors({});
        }
      }}
    >
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={u.passwordButton} title={u.passwordButton} />}>
        <KeyRoundIcon className="text-muted-foreground" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{fmt(u.passwordTitle, { name })}</DialogTitle>
          <DialogDescription>{done ? u.passwordResetHint : u.credentialsHint}</DialogDescription>
        </DialogHeader>
        {done ? (
          <CredentialBox username={done.username} password={done.password} />
        ) : (
          <form
            id={`cred-${id}`}
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-foreground/80">
                {u.username}
                <span className="text-destructive">*</span>
              </span>
              <Input
                value={newUsername}
                autoComplete="off"
                autoCapitalize="none"
                className="font-mono"
                aria-invalid={!!errors.username || undefined}
                onChange={(e) => {
                  setNewUsername(e.target.value);
                  setErrors({ ...errors, username: null });
                }}
              />
              {errors.username ? <span className="text-xs text-destructive">{errors.username}</span> : <span className="text-xs text-muted-foreground">{u.usernameChangeHint}</span>}
            </label>
            <PasswordField
              value={newPassword}
              onChange={(v) => {
                setNewPassword(v);
                setErrors({ ...errors, password: null });
              }}
              error={errors.password}
              required={false}
              hint={u.passwordKeepHint}
            />
          </form>
        )}
        <DialogFooter>
          {done ? (
            <Button onClick={() => setOpen(false)}>{t.common.close}</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
                {t.common.cancel}
              </Button>
              <Button type="submit" form={`cred-${id}`} disabled={pending || !changed}>
                {pending ? t.common.saving : t.common.save}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
