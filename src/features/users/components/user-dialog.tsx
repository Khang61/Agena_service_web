"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { STAFF_ROLES } from "../user-schemas";
import { useI18n } from "@/i18n/client";
import { createUserAction, updateUserAction } from "../user-actions";
import { PasswordField, passwordFieldError } from "./password-field";
import { CredentialBox } from "./user-password-dialog";

export type UserFormValues = { id: string | null; username: string; password: string; name: string; role: (typeof STAFF_ROLES)[number]; phone: string; email: string };

const EMPTY: UserFormValues = { id: null, username: "", password: "", name: "", role: "technician", phone: "", email: "" };

/** Thêm / sửa tài khoản nhân viên Agena (Quản trị, Kỹ thuật viên). */
export function UserDialog({ initial }: { initial?: UserFormValues }) {
  const { t } = useI18n();
  const u = t.users;
  const [open, setOpen] = useState(false);
  /** Vừa tạo xong → hiện tên đăng nhập + mật khẩu để ghi lại. */
  const [created, setCreated] = useState<{ id: string; username: string; password: string } | null>(null);
  const { pending, run } = useActionSubmit();
  const form = useForm<UserFormValues>({ defaultValues: initial ?? EMPTY });
  const errors = form.formState.errors;
  const required = { validate: (v: unknown) => String(v ?? "").trim() !== "" || t.errors.required };

  async function onSubmit(v: UserFormValues) {
    const profile = { name: v.name, role: v.role, phone: v.phone, email: v.email };
    if (initial?.id) {
      const res = await run(() => updateUserAction({ id: initial.id!, ...profile }), { success: u.saved, setError: form.setError });
      if (res.ok) setOpen(false);
      return;
    }
    const res = await run(() => createUserAction({ username: v.username, password: v.password, ...profile }), { success: u.saved, setError: form.setError });
    if (res.ok) setCreated(res.data);
  }

  const err = (name: keyof UserFormValues) => (errors[name]?.message ? <span className="text-xs text-destructive">{errors[name]?.message}</span> : null);
  const label = (text: string, req = false) => (
    <span className="text-foreground/80">
      {text}
      {req && <span className="text-destructive">*</span>}
    </span>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          form.reset(initial ?? EMPTY);
          setCreated(null);
        }
      }}
    >
      {initial ? (
        <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.common.edit} />}>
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
              <DialogTitle>{u.createdTitle}</DialogTitle>
              <DialogDescription>{u.createdHint}</DialogDescription>
            </DialogHeader>
            <CredentialBox username={created.username} password={created.password} />
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>{t.common.close}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
        <DialogHeader>
          <DialogTitle>{initial ? u.editTitle : u.createStaffTitle}</DialogTitle>
        </DialogHeader>
        <form id="user-form" onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            {label(u.username, !initial)}
            {initial ? (
              // Đổi tên đăng nhập / mật khẩu ở nút chìa khóa trên dòng tài khoản.
              <Input value={initial.username} disabled readOnly className="font-mono" />
            ) : (
              <Input autoComplete="off" autoCapitalize="none" aria-invalid={!!errors.username || undefined} {...form.register("username", required)} />
            )}
            {err("username") ?? <span className="text-xs text-muted-foreground">{initial ? u.usernameEditHint : u.usernameHint}</span>}
          </label>
          {!initial && (
            <Controller
              control={form.control}
              name="password"
              rules={{ validate: (v) => passwordFieldError(v, t) ?? true }}
              render={({ field, fieldState }) => <PasswordField value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
            />
          )}
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            {label(u.name, true)}
            <Input aria-invalid={!!errors.name || undefined} {...form.register("name", required)} />
            {err("name")}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {label(u.role, true)}
            <NativeSelect {...form.register("role")}>
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t.roles[r]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {label(u.phone)}
            <Input {...form.register("phone")} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            {label(u.email)}
            <Input type="email" autoComplete="off" aria-invalid={!!errors.email || undefined} {...form.register("email")} />
            {err("email") ?? <span className="text-xs text-muted-foreground">{u.emailHint}</span>}
          </label>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="user-form" disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </Button>
        </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
