"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/client";
import { PasswordField, passwordFieldError } from "@/features/users/components/password-field";
import { CredentialBox } from "@/features/users/components/user-password-dialog";
import { saveCustomerAction, suggestUsernameAction } from "../customer-actions";

export type CustomerFormValues = {
  id: number | null;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  isActive: boolean;
  /** Tài khoản đăng nhập hiện có của khách hàng (null = chưa có). */
  accountId: string | null;
  username: string;
  password: string;
};

const EMPTY: CustomerFormValues = {
  id: null,
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  isActive: true,
  accountId: null,
  username: "",
  password: "",
};

type Created = { id: string; username: string; password: string };

/**
 * Gợi ý tên đăng nhập còn trống theo tên khách hàng (chờ ngừng gõ ~0,4 giây).
 * Admin tự sửa ô tên đăng nhập → không ghi đè nữa.
 */
export function useUsernameSuggestion(name: string, enabled: boolean, apply: (username: string) => void) {
  const touched = useRef(false);
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  useEffect(() => {
    if (!enabled || touched.current || !name.trim()) return;
    const id = setTimeout(async () => {
      const res = await suggestUsernameAction({ name });
      if (res.ok && !touched.current) applyRef.current(res.data.username);
    }, 400);
    return () => clearTimeout(id);
  }, [name, enabled]);
  return {
    markTouched: () => {
      touched.current = true;
    },
    reset: () => {
      touched.current = false;
    },
  };
}

export function CustomerDialog({
  initial,
  canManageAccounts = false,
}: {
  initial?: CustomerFormValues;
  /** Admin: thêm / sửa khách hàng kèm tài khoản đăng nhập (tên đăng nhập + mật khẩu). */
  canManageAccounts?: boolean;
}) {
  const { t } = useI18n();
  const c = t.customers;
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const { pending, run } = useActionSubmit();
  const form = useForm<CustomerFormValues>({ defaultValues: initial ?? EMPTY });
  const errors = form.formState.errors;
  const isActive = useWatch({ control: form.control, name: "isActive" });
  const name = useWatch({ control: form.control, name: "name" });
  const isCreate = !initial;
  const hasAccount = !!initial?.accountId;
  // Khách đã có tài khoản → đổi tên đăng nhập / mật khẩu ở nút chìa khóa, không ở đây.
  const withAccount = canManageAccounts && !hasAccount;
  // Gợi ý tên đăng nhập chỉ khi thêm mới (sửa khách chưa có tài khoản: để trống = chưa tạo tài khoản).
  const suggestion = useUsernameSuggestion(name ?? "", open && withAccount && isCreate, (u) => form.setValue("username", u, { shouldValidate: false }));
  const required = { validate: (v: unknown) => String(v ?? "").trim() !== "" || t.errors.required };
  const usernameRules = {
    validate: (v: string) => !isCreate || v.trim() !== "" || t.errors.required,
  };
  const passwordRules = {
    validate: (v: string, all: CustomerFormValues) => {
      // Sửa khách chưa có tài khoản: mật khẩu chỉ bắt buộc khi nhập tên đăng nhập (= tạo tài khoản).
      if (!isCreate && !all.username.trim() && !v.trim()) return true;
      return passwordFieldError(v, t) ?? true;
    },
  };

  async function onSubmit(v: CustomerFormValues) {
    const { username, password, ...customer } = v; // accountId thừa → zod bỏ qua
    const account = withAccount ? { username: username.trim() || null, password: password.trim() || null } : { username: null, password: null };
    const res = await run(() => saveCustomerAction({ ...customer, ...account }), { success: c.saved, setError: form.setError });
    if (!res.ok) return;
    if (res.data.account) setCreated(res.data.account);
    else setOpen(false);
  }

  const text = (field: Exclude<keyof CustomerFormValues, "isActive" | "id" | "password">, label: string, req = false, hint?: string) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-foreground/80">
        {label}
        {req && <span className="text-destructive">*</span>}
      </span>
      <Input aria-invalid={!!errors[field] || undefined} {...form.register(field, req ? required : {})} />
      {errors[field] ? <span className="text-xs text-destructive">{errors[field]?.message}</span> : hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          form.reset(initial ?? EMPTY);
          setCreated(null);
          suggestion.reset();
        }
      }}
    >
      {initial ? (
        <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.common.edit} title={t.common.edit} />}>
          <PencilIcon className="text-muted-foreground" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <PlusIcon /> {t.common.create}
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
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
              <DialogTitle>{initial ? c.editTitle : c.createTitle}</DialogTitle>
            </DialogHeader>
            <form id="customer-form" onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">{text("name", c.name, true)}</div>
              {text("contactPerson", c.contactPerson)}
              {text("phone", c.phone)}
              <div className="sm:col-span-2">{text("email", c.email, false, c.emailHint)}</div>
              <div className="sm:col-span-2">{text("address", c.address)}</div>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span className="text-foreground/80">{t.common.notes}</span>
                <Textarea rows={3} {...form.register("notes")} />
              </label>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={isActive} onCheckedChange={(v) => form.setValue("isActive", v === true)} />
                  {t.common.active}
                </label>
                {canManageAccounts && <span className="text-xs text-muted-foreground">{c.inactiveHint}</span>}
              </div>

              {withAccount && (
                <fieldset className="grid gap-3 border-t pt-3 sm:col-span-2 sm:grid-cols-2">
                  <legend className="sr-only">{c.accountSection}</legend>
                  <h3 className="text-sm font-medium sm:col-span-2">{c.accountSection}</h3>
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="text-foreground/80">
                      {t.users.username}
                      {isCreate && <span className="text-destructive">*</span>}
                    </span>
                    <Input
                      autoComplete="off"
                      autoCapitalize="none"
                      className="font-mono"
                      aria-invalid={!!errors.username || undefined}
                      {...form.register("username", { ...usernameRules, onChange: suggestion.markTouched })}
                    />
                    {errors.username ? (
                      <span className="text-xs text-destructive">{errors.username.message}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{isCreate ? c.usernameHint : c.accountOptionalHint}</span>
                    )}
                  </label>
                  <Controller
                    control={form.control}
                    name="password"
                    rules={passwordRules}
                    render={({ field, fieldState }) => (
                      <PasswordField
                        value={field.value}
                        onChange={field.onChange}
                        error={fieldState.error?.message}
                        required={isCreate}
                      />
                    )}
                  />
                </fieldset>
              )}
            </form>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" form="customer-form" disabled={pending}>
                {pending ? t.common.saving : t.common.save}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
