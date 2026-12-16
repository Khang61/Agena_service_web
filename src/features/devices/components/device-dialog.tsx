"use client";

import { PencilIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/client";
import { saveDeviceAction } from "../device-actions";

export type DeviceFormValues = {
  id: number | null;
  customerId: string;
  serialNumber: string;
  modelId: string;
  deliveryDate: string;
  softwareVersion: string;
  notes: string;
  isActive: boolean;
  handpieces: { serialNumber: string; name: string }[];
};

const EMPTY: DeviceFormValues = {
  id: null,
  customerId: "",
  serialNumber: "",
  modelId: "",
  deliveryDate: "",
  softwareVersion: "",
  notes: "",
  isActive: true,
  handpieces: [],
};

type ModelOption = {
  id: number;
  name: string;
  hasHandpiece: boolean;
  hasSoftwareVersion: boolean;
  isActive: boolean;
};

export function DeviceDialog({
  initial,
  customers,
  models,
  defaultCustomerId,
}: {
  initial?: DeviceFormValues;
  customers: { id: number; name: string; isActive: boolean }[];
  models: ModelOption[];
  defaultCustomerId?: number | null;
}) {
  const { t } = useI18n();
  const c = t.devices;
  const [open, setOpen] = useState(false);
  const { pending, run } = useActionSubmit();
  const blank = {
    ...EMPTY,
    customerId: defaultCustomerId ? String(defaultCustomerId) : "",
  };
  const form = useForm<DeviceFormValues>({ defaultValues: initial ?? blank });
  const hps = useFieldArray({ control: form.control, name: "handpieces" });
  const errors = form.formState.errors;
  const isActive = useWatch({ control: form.control, name: "isActive" });
  const modelId = useWatch({ control: form.control, name: "modelId" });
  const model = models.find((m) => String(m.id) === modelId);
  const required = {
    validate: (v: unknown) =>
      String(v ?? "").trim() !== "" || t.errors.required,
  };

  async function onSubmit(v: DeviceFormValues) {
    const res = await run(
      () =>
        saveDeviceAction({
          ...v,
          customerId: Number(v.customerId),
          modelId: Number(v.modelId),
          handpieces: model?.hasHandpiece
            ? v.handpieces.map((h) => ({
                serialNumber: h.serialNumber,
                name: h.name,
              }))
            : [],
        }),
      { success: c.saved, setError: form.setError },
    );
    if (res.ok) setOpen(false);
  }

  const err = (name: keyof DeviceFormValues) =>
    errors[name]?.message ? (
      <span className="text-xs text-destructive">
        {String(errors[name]?.message)}
      </span>
    ) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) form.reset(initial ?? blank);
      }}
    >
      {initial ? (
        <DialogTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={t.common.edit} />
          }
        >
          <PencilIcon className="text-muted-foreground" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <PlusIcon /> {t.common.create}
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? c.editTitle : c.createTitle}</DialogTitle>
        </DialogHeader>
        <form
          id="device-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-3 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-foreground/80">
              {c.customer}
              <span className="text-destructive">*</span>
            </span>
            <NativeSelect
              aria-invalid={!!errors.customerId || undefined}
              {...form.register("customerId", required)}
            >
              <option value="">{c.customerPlaceholder}</option>
              {customers
                .filter(
                  (x) => x.isActive || String(x.id) === initial?.customerId,
                )
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </NativeSelect>
            {err("customerId")}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-foreground/80">
              {c.serial}
              <span className="text-destructive">*</span>
            </span>
            <Input
              autoComplete="off"
              aria-invalid={!!errors.serialNumber || undefined}
              {...form.register("serialNumber", required)}
            />
            {err("serialNumber")}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-foreground/80">
              {c.deviceName}
              <span className="text-destructive">*</span>
            </span>
            <NativeSelect
              aria-invalid={!!errors.modelId || undefined}
              {...form.register("modelId", required)}
            >
              <option value="">{c.modelPlaceholder}</option>
              {models
                .filter((m) => m.isActive || String(m.id) === initial?.modelId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </NativeSelect>
            {err("modelId")}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-foreground/80">{c.deliveryDate}</span>
            <Input
              type="date"
              aria-invalid={!!errors.deliveryDate || undefined}
              {...form.register("deliveryDate")}
            />
            {err("deliveryDate")}
          </label>
          {model?.hasSoftwareVersion !== false && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-foreground/80">{c.softwareVersion}</span>
              <Input {...form.register("softwareVersion")} />
            </label>
          )}

          {model?.hasHandpiece && (
            <fieldset className="flex flex-col gap-2 rounded-md border p-3 sm:col-span-2">
              <legend className="px-1 text-sm text-foreground/80">
                {c.handpieces}
              </legend>
              {hps.fields.map((f, i) => (
                <div key={f.id} className="flex items-center gap-2">
                  <Input
                    placeholder={c.handpieceSerial}
                    aria-label={c.handpieceSerial}
                    {...form.register(`handpieces.${i}.serialNumber`)}
                  />
                  <Input
                    placeholder={c.handpieceName}
                    aria-label={c.handpieceName}
                    {...form.register(`handpieces.${i}.name`)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.common.cancel}
                    onClick={() => hps.remove(i)}
                  >
                    <XIcon />
                  </Button>
                </div>
              ))}
              {errors.handpieces?.message && (
                <span className="text-xs text-destructive">
                  {errors.handpieces.message}
                </span>
              )}
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => hps.append({ serialNumber: "", name: "" })}
                >
                  <PlusIcon /> {c.addHandpiece}
                </Button>
              </div>
            </fieldset>
          )}

          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-foreground/80">{t.common.notes}</span>
            <Textarea rows={2} {...form.register("notes")} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={isActive}
              onCheckedChange={(v) => form.setValue("isActive", v === true)}
            />
            {t.common.active}
          </label>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="device-form" disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
