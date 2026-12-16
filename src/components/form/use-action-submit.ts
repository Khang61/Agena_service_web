"use client";

import { useTransition } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/errors/action-result";

/**
 * Gọi server action từ client: hiện toast, đổ lỗi từng field (fieldErrors) vào form RHF.
 * Trả về nguyên ActionResult để nơi gọi kiểm tra `res.ok`.
 */
export function useActionSubmit() {
  const [pending, startTransition] = useTransition();

  function run<T, F extends FieldValues = FieldValues>(
    action: () => Promise<ActionResult<T>>,
    opts: { success?: string; setError?: UseFormSetError<F> } = {},
  ): Promise<ActionResult<T>> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await action();
        if (res.ok) {
          if (opts.success) toast.success(opts.success);
          resolve(res);
          return;
        }
        if (res.fieldErrors && opts.setError) {
          for (const [field, message] of Object.entries(res.fieldErrors)) {
            opts.setError(field as Path<F>, { message });
          }
        }
        toast.error(res.error);
        resolve(res);
      });
    });
  }

  return { pending, run };
}
