"use client";

import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ComboInput } from "@/components/combo-input";
import { FormRow } from "@/components/form/form-row";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { NativeSelect } from "@/components/native-select";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TicketType } from "@/db/enums";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { createTicketAction } from "../ticket-actions";
import type { SelectableDevice } from "../ticket-queries";

type Values = {
  serialNumber: string;
  modelId: string;
  customerId: string;
  type: TicketType;
  handpieceSerial: string;
  laserCounter: string;
  personInjured: boolean;
  installedSoftware: string;
  errorDescription: string;
};

type CustomerOption = { id: number; name: string };
type ModelOption = {
  id: number;
  name: string;
  hasHandpiece: boolean;
  hasLaserCounter: boolean;
  hasSoftwareVersion: boolean;
};

const findDevice = (devices: SelectableDevice[], serial: string) => {
  const key = serial.trim().toLowerCase();
  return key
    ? devices.find((d) => d.serialNumber.toLowerCase() === key)
    : undefined;
};

/**
 * customers: chỉ có với nhân viên (để chọn chủ máy khi nhập serial chưa đăng ký).
 * models: dòng máy đang dùng – chọn khi đăng ký máy mới.
 */
export function NewTicketForm({
  devices,
  customers,
  models,
  initialSerial,
}: {
  devices: SelectableDevice[];
  customers: CustomerOption[] | null;
  models: ModelOption[];
  /** Serial điền sẵn (mở từ tem QR trên máy). */
  initialSerial?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, run } = useActionSubmit();
  const preset = (initialSerial && findDevice(devices, initialSerial)) || (devices.length === 1 ? devices[0] : undefined);
  const form = useForm<Values>({
    defaultValues: {
      serialNumber: preset?.serialNumber ?? "",
      modelId: "",
      customerId: "",
      type: "machine",
      handpieceSerial: "",
      laserCounter: "",
      personInjured: false,
      installedSoftware: preset?.softwareVersion ?? "",
      errorDescription: "",
    },
  });
  const errors = form.formState.errors;
  // Gợi ý ô serial: số serial (dòng chính) + dòng máy · khách hàng (khách hàng chỉ nhân viên thấy); gõ tên khách cũng lọc được.
  const deviceOptions = devices.map((d) => ({
    value: d.serialNumber,
    keywords: `${d.deviceName} ${d.customerName ?? ""}`,
    detail: (
      <>
        {d.deviceName}
        {d.customerName && (
          <>
            <span className="px-1.5 text-muted-foreground/50">·</span>
            <span className="font-medium text-foreground/75">{d.customerName}</span>
          </>
        )}
      </>
    ),
  }));
  const type = useWatch({ control: form.control, name: "type" });
  const serialNumber = useWatch({
    control: form.control,
    name: "serialNumber",
  });
  const device = findDevice(devices, serialNumber);
  const isNewDevice = serialNumber.trim() !== "" && !device;
  // Nhân viên gõ nhầm tên khách hàng vào ô serial → nhắc (không thì chuỗi đó bị coi là serial mới).
  const typedKey = serialNumber.trim().toLocaleLowerCase("vi");
  const customerLike =
    isNewDevice && customers && typedKey.length >= 3 ? customers.find((c) => c.name.toLocaleLowerCase("vi").includes(typedKey)) : undefined;
  const serialHint = device ? (
    <span className="text-foreground">
      {fmt(device.customerName ? t.newTicket.deviceMatchStaff : t.newTicket.deviceMatch, {
        model: device.deviceName,
        customer: device.customerName ?? "",
      })}
    </span>
  ) : customerLike ? (
    <span className="text-amber-700">{fmt(t.newTicket.looksLikeCustomer, { name: customerLike.name })}</span>
  ) : isNewDevice ? (
    <span className="text-amber-700">{customers ? t.newTicket.newDevice : t.newTicket.newDeviceCustomer}</span>
  ) : (
    t.newTicket.serialHint
  );
  const modelId = useWatch({ control: form.control, name: "modelId" });
  // Ô nào hiện tùy dòng máy: máy đã có → dòng máy của máy đó; máy mới → dòng máy vừa chọn.
  const spec =
    device ??
    (isNewDevice ? models.find((m) => String(m.id) === modelId) : undefined);
  const hasHandpiece = !!spec?.hasHandpiece;
  const showLaser = !!spec?.hasLaserCounter;
  const showSoftware = !!spec?.hasSoftwareVersion;
  const req = {
    required: t.errors.required,
    validate: (v: string) => v.trim() !== "" || t.errors.required,
  };

  async function onSubmit(v: Values) {
    const res = await run(
      () =>
        createTicketAction({
          serialNumber: device ? device.serialNumber : v.serialNumber,
          modelId: !device && v.modelId ? Number(v.modelId) : null,
          customerId: !device && v.customerId ? Number(v.customerId) : null,
          type: hasHandpiece ? v.type : "machine",
          handpieceSerial:
            hasHandpiece && v.type === "handpiece" ? v.handpieceSerial : null,
          laserCounter: showLaser ? v.laserCounter : null,
          personInjured: v.personInjured,
          installedSoftware: showSoftware ? v.installedSoftware : null,
          errorDescription: v.errorDescription,
        }),
      { setError: form.setError },
    );
    if (res.ok) {
      router.push(`/tickets/${res.data.id}`);
      toast.success(fmt(t.newTicket.created, { id: res.data.id }));
    }
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
    >
      <Panel title={t.newTicket.panel}>
        <div className="flex flex-col gap-5">
          <FormRow
            label={t.newTicket.serial}
            htmlFor="serialNumber"
            required
            hint={serialHint}
            error={errors.serialNumber?.message}
          >
            <ComboInput
              id="serialNumber"
              options={deviceOptions}
              autoComplete="off"
              className="sm:max-w-[232px]"
              aria-invalid={!!errors.serialNumber || undefined}
              {...form.register("serialNumber", {
                ...req,
                onChange: (e) => {
                  const d = findDevice(devices, e.target.value);
                  if (
                    d?.softwareVersion &&
                    !form.getValues("installedSoftware")
                  )
                    form.setValue("installedSoftware", d.softwareVersion);
                },
              })}
            />
          </FormRow>

          {isNewDevice && (
            <FormRow
              label={t.newTicket.deviceName}
              htmlFor="modelId"
              required
              error={errors.modelId?.message}
            >
              <NativeSelect
                id="modelId"
                className="sm:max-w-[300px]"
                aria-invalid={!!errors.modelId || undefined}
                {...form.register(
                  "modelId",
                  isNewDevice ? { required: t.errors.required } : undefined,
                )}
              >
                <option value="">{t.newTicket.modelPlaceholder}</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </NativeSelect>
            </FormRow>
          )}

          {isNewDevice && customers && (
            <FormRow
              label={t.newTicket.customer}
              htmlFor="customerId"
              required
              error={errors.customerId?.message}
            >
              <NativeSelect
                id="customerId"
                className="sm:max-w-[232px]"
                aria-invalid={!!errors.customerId || undefined}
                {...form.register(
                  "customerId",
                  isNewDevice ? { required: t.errors.required } : undefined,
                )}
              >
                <option value="">{t.newTicket.customerPlaceholder}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </FormRow>
          )}

          {/* Loại Máy / Tay cầm chỉ có ở dòng máy có tay cầm (Dermablate Laser). */}
          {hasHandpiece && (
            <FormRow label={t.newTicket.type}>
              <div role="radiogroup" className="flex flex-col gap-2.5 pt-1.5">
                {(["machine", "handpiece"] as const).map((v) => (
                  <label
                    key={v}
                    className="flex cursor-pointer items-center gap-2.5 text-[15px]"
                  >
                    <input
                      type="radio"
                      value={v}
                      className="size-4 accent-primary"
                      {...form.register("type")}
                    />
                    {t.types[v]}
                  </label>
                ))}
              </div>
            </FormRow>
          )}

          {hasHandpiece && type === "handpiece" && (
            <FormRow
              label={t.newTicket.handpieceSerial}
              htmlFor="handpieceSerial"
              required
              hint={
                device?.handpieces.length
                  ? t.newTicket.handpieceHint
                  : undefined
              }
              error={errors.handpieceSerial?.message}
            >
              <ComboInput
                id="handpieceSerial"
                options={(device?.handpieces ?? []).map((h) => ({ value: h.serialNumber, detail: h.name, keywords: h.name ?? "" }))}
                autoComplete="off"
                className="sm:max-w-[232px]"
                aria-invalid={!!errors.handpieceSerial || undefined}
                {...form.register(
                  "handpieceSerial",
                  hasHandpiece && type === "handpiece" ? req : undefined,
                )}
              />
            </FormRow>
          )}

          {showLaser && (
            <FormRow
              label={t.newTicket.laserCounter}
              htmlFor="laserCounter"
              required
              error={errors.laserCounter?.message}
            >
              <Input
                id="laserCounter"
                inputMode="numeric"
                className="sm:max-w-[232px]"
                aria-invalid={!!errors.laserCounter || undefined}
                {...form.register("laserCounter", showLaser ? req : undefined)}
              />
            </FormRow>
          )}

          <FormRow label="">
            <Controller
              control={form.control}
              name="personInjured"
              render={({ field }) => (
                <label className="flex cursor-pointer items-start gap-2.5 text-[15px]">
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(v) => field.onChange(v === true)}
                    className="mt-0.5"
                  />
                  {t.newTicket.personInjured}
                </label>
              )}
            />
          </FormRow>

          {showSoftware && (
            <FormRow
              label={t.newTicket.installedSoftware}
              htmlFor="installedSoftware"
              required
              error={errors.installedSoftware?.message}
            >
              <Input
                id="installedSoftware"
                className="sm:max-w-[232px]"
                aria-invalid={!!errors.installedSoftware || undefined}
                {...form.register(
                  "installedSoftware",
                  showSoftware ? req : undefined,
                )}
              />
            </FormRow>
          )}
        </div>
      </Panel>

      <Panel title={t.newTicket.descPanel}>
        <div className="flex flex-col gap-2">
          <label
            htmlFor="errorDescription"
            className="text-base text-foreground"
          >
            {t.newTicket.errorDescription}
            <span className="ml-0.5 text-destructive">*</span>
          </label>
          <Textarea
            id="errorDescription"
            rows={9}
            placeholder={t.newTicket.errorPlaceholder}
            className="min-h-44"
            aria-invalid={!!errors.errorDescription || undefined}
            {...form.register("errorDescription", req)}
          />
          {errors.errorDescription && (
            <p role="alert" className="text-sm text-destructive">
              {errors.errorDescription.message}
            </p>
          )}
          <div className="mt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-5"
              onClick={() => router.push("/tickets")}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" size="lg" className="px-5" disabled={pending}>
              {pending ? t.common.saving : t.common.save}
            </Button>
          </div>
        </div>
      </Panel>
    </form>
  );
}
