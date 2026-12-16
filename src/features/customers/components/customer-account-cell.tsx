"use client";

import { UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { PasswordField, passwordFieldError } from "@/features/users/components/password-field";
import { CredentialBox, UserPasswordDialog } from "@/features/users/components/user-password-dialog";
import { createCustomerAccountAction } from "../customer-actions";
import { useUsernameSuggestion } from "./customer-dialog";

type Account = { id: string; username: string; isActive: boolean };

/** Cột "Tài khoản" của 1 khách hàng (chỉ Admin): tên đăng nhập + xem / cấp mật khẩu, hoặc nút tạo tài khoản. */
export function CustomerAccountCell({
  customerId,
  customerName,
  accounts,
}: {
  customerId: number;
  customerName: string;
  accounts: Account[];
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-0.5">
      {accounts.map((a) => (
        <div key={a.id} className="flex items-center gap-1 whitespace-nowrap">
          <span className="mr-1 font-mono text-sm">{a.username}</span>
          {!a.isActive && <span className="mr-1 rounded bg-muted px-1.5 text-xs text-muted-foreground">{t.users.lockedBadge}</span>}
          <UserPasswordDialog id={a.id} name={customerName} username={a.username} />
        </div>
      ))}
      {/* Luôn giữ hộp tạo tài khoản trong cây: tạo xong trang tự làm mới (đã có tài khoản) mà hộp vẫn mở để Admin xem mật khẩu. */}
      <CreateAccountDialog customerId={customerId} customerName={customerName} showTrigger={accounts.length === 0} />
    </div>
  );
}

function CreateAccountDialog({
  customerId,
  customerName,
  showTrigger,
}: {
  customerId: number;
  customerName: string;
  showTrigger: boolean;
}) {
  const { t } = useI18n();
  const c = t.customers;
  const { pending, run } = useActionSubmit();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; username: string; password: string } | null>(null);
  const suggestion = useUsernameSuggestion(customerName, open, setUsername);

  async function create() {
    const localError = passwordFieldError(password, t);
    if (localError) return setPasswordError(localError);
    const res = await run(() => createCustomerAccountAction({ customerId, username, password }), { success: t.users.saved });
    if (res.ok) setCreated(res.data);
    else {
      setError(res.fieldErrors?.username ?? null);
      setPasswordError(res.fieldErrors?.password ?? null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setUsername("");
          setPassword("");
          setError(null);
          setPasswordError(null);
          setCreated(null);
          suggestion.reset();
        }
      }}
    >
      {showTrigger && (
        <DialogTrigger render={<Button variant="outline" size="sm" />}>
          <UserPlusIcon /> {c.createAccount}
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>{t.users.createdTitle}</DialogTitle>
              <DialogDescription>{t.users.createdHint}</DialogDescription>
            </DialogHeader>
            <CredentialBox username={created.username} password={created.password} />
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>{t.common.close}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{fmt(c.createAccountTitle, { name: customerName })}</DialogTitle>
            </DialogHeader>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-foreground/80">{t.users.username}</span>
              <Input
                value={username}
                autoComplete="off"
                autoCapitalize="none"
                aria-invalid={!!error || undefined}
                onChange={(e) => {
                  suggestion.markTouched();
                  setUsername(e.target.value);
                  setError(null);
                }}
              />
              {error ? <span className="text-xs text-destructive">{error}</span> : <span className="text-xs text-muted-foreground">{c.usernameHint}</span>}
            </label>
            <PasswordField
              value={password}
              onChange={(v) => {
                setPassword(v);
                setPasswordError(null);
              }}
              error={passwordError}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button onClick={create} disabled={pending || !username.trim()}>
                {pending ? t.common.saving : t.common.save}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
