"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";
import { saveDeviceModelAction } from "../model-actions";

export type ModelFormValues = {
  id: number | null;
  name: string;
  hasHandpiece: boolean;
  hasLaserCounter: boolean;
  hasSoftwareVersion: boolean;
  isActive: boolean;
};

const EMPTY: ModelFormValues = { id: null, name: "", hasHandpiece: false, hasLaserCounter: false, hasSoftwareVersion: true, isActive: true };

const FLAGS = ["hasHandpiece", "hasLaserCounter", "hasSoftwareVersion"] as const;

export function ModelDialog({ initial }: { initial?: ModelFormValues }) {
  const { t } = useI18n();
  const m = t.models;
  const [open, setOpen] = useState(false);
  const { pending, run } = useActionSubmit();
  const form = useForm<ModelFormValues>({ defaultValues: initial ?? EMPTY });
  const errors = form.formState.errors;

  async function onSubmit(v: ModelFormValues) {
    const res = await run(() => saveDeviceModelAction(v), { success: m.saved, setError: form.setError });
    if (res.ok) setOpen(false);
  }

  const check = (name: (typeof FLAGS)[number] | "isActive", label: string) => (
    <Controller
      key={name}
      control={form.control}
      name={name}
      render={({ field }) => (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} />
          {label}
        </label>
      )}
    />
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) form.reset(initial ?? EMPTY);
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? m.editTitle : m.createTitle}</DialogTitle>
        </DialogHeader>
        <form id="model-form" onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-foreground/80">
              {m.name}
              <span className="text-destructive">*</span>
            </span>
            <Input
              aria-invalid={!!errors.name || undefined}
              {...form.register("name", { validate: (v) => v.trim() !== "" || t.errors.required })}
            />
            {errors.name?.message && <span className="text-xs text-destructive">{errors.name.message}</span>}
          </label>
          {FLAGS.map((f) => check(f, m[f]))}
          <div className="flex flex-col gap-1">
            {check("isActive", t.common.active)}
            <span className="text-xs text-muted-foreground">{m.inactiveHint}</span>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="model-form" disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
