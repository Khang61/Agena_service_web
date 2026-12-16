"use client";

import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type BaseProps<F extends FieldValues> = {
  form: UseFormReturn<F>;
  name: Path<F>;
  label: string;
  hint?: string;
  required?: boolean;
};

function FieldShell<F extends FieldValues>({
  form,
  name,
  label,
  hint,
  required,
  children,
}: BaseProps<F> & { children: React.ReactNode }) {
  const error = form.formState.errors[name]?.message as string | undefined;
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={name}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </FieldLabel>
      {children}
      {hint && !error && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

/** Ô nhập text gắn với React Hook Form. */
export function TextField<F extends FieldValues>(
  props: BaseProps<F> & { type?: string; autoComplete?: string; placeholder?: string },
) {
  const { form, name, type = "text", autoComplete, placeholder } = props;
  const invalid = !!form.formState.errors[name];
  return (
    <FieldShell {...props}>
      <Input
        id={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        {...form.register(name, type === "number" ? { valueAsNumber: true } : undefined)}
      />
    </FieldShell>
  );
}

export function TextareaField<F extends FieldValues>(props: BaseProps<F>) {
  const { form, name } = props;
  return (
    <FieldShell {...props}>
      <Textarea id={name} rows={3} aria-invalid={!!form.formState.errors[name] || undefined} {...form.register(name)} />
    </FieldShell>
  );
}

/** Select HTML gốc: gọn, chạy tốt trên điện thoại (bộ chọn native của hệ điều hành). */
export function NativeSelectField<F extends FieldValues>(
  props: BaseProps<F> & { options: { value: string; label: string }[]; emptyLabel?: string; numeric?: boolean },
) {
  const { form, name, options, emptyLabel, numeric } = props;
  return (
    <FieldShell {...props}>
      <select
        id={name}
        className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8 md:text-sm"
        {...form.register(name, {
          // Ô trống (""), hoặc giá trị mặc định null/undefined → null (Number(null) = 0 là sai).
          setValueAs: numeric ? (v: unknown) => (v === "" || v == null ? null : Number(v)) : undefined,
        })}
      >
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export { FieldShell };
