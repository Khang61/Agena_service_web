"use client";

import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { FormRow } from "@/components/form/form-row";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";
import { changeOwnPasswordAction } from "../user-actions";

type Values = { currentPassword: string; newPassword: string; confirmPassword: string };

export function ChangePasswordForm() {
  const router = useRouter();
  const { t } = useI18n();
  const form = useForm<Values>({ defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" } });
  const { pending, run } = useActionSubmit();
  const v = useWatch({ control: form.control });
  const errors = form.formState.errors;

  async function onSubmit(values: Values) {
    if (values.newPassword !== values.confirmPassword) {
      form.setError("confirmPassword", { message: t.errors.passwordMismatch });
      return;
    }
    const res = await run(() => changeOwnPasswordAction(values), { success: t.password.changed, setError: form.setError });
    if (res.ok) {
      form.reset();
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="flex max-w-xl flex-col gap-4">
      <FormRow label={t.password.current} htmlFor="currentPassword" error={errors.currentPassword?.message}>
        <Input id="currentPassword" type="password" autoComplete="current-password" className="sm:max-w-[232px]" {...form.register("currentPassword")} />
      </FormRow>
      <FormRow label={t.password.new} htmlFor="newPassword" hint={t.password.hint} error={errors.newPassword?.message}>
        <Input id="newPassword" type="password" autoComplete="new-password" className="sm:max-w-[232px]" {...form.register("newPassword")} />
      </FormRow>
      <FormRow label={t.password.confirm} htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
        <Input id="confirmPassword" type="password" autoComplete="new-password" className="sm:max-w-[232px]" {...form.register("confirmPassword")} />
      </FormRow>
      <FormRow label="">
        {/* Như bản gốc: nút chỉ bật khi đã nhập đủ 3 ô. */}
        <Button type="submit" variant="outline" size="lg" className="px-5" disabled={pending || !v.currentPassword || !v.newPassword || !v.confirmPassword}>
          {pending ? t.common.saving : t.password.submit}
        </Button>
      </FormRow>
    </form>
  );
}
