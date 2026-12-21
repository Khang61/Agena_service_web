"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";

/** Kiểm tra phía trình duyệt, khớp accountPassword ở server: bắt buộc, ≥ 8 ký tự. */
export function passwordFieldError(value: string, t: { errors: { required: string; passwordMin: string } }): string | null {
  const v = value.trim();
  if (!v) return t.errors.required;
  return v.length < 8 ? t.errors.passwordMin : null;
}

/** Ô mật khẩu Admin tự nhập cho tài khoản. Hiện chữ rõ (không che) vì Admin cần ghi lại để gửi khách. */
export function PasswordField({
  value,
  onChange,
  error,
  hint,
  required = true,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  /** Thay dòng gợi ý mặc định ("Tối thiểu 8 ký tự"). */
  hint?: string;
  required?: boolean;
}) {
  const { t } = useI18n();
  const u = t.users;
  const id = useId();
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id} className="text-foreground/80">
        {u.password}
        {required && <span className="text-destructive">*</span>}
      </label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={128}
        aria-invalid={!!error || undefined}
        className="font-mono"
      />
      {error ? <span className="text-xs text-destructive">{error}</span> : <span className="text-xs text-muted-foreground">{hint ?? u.passwordHint}</span>}
    </div>
  );
}
