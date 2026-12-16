"use client";

import { ChevronDownIcon } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Ô nhập kiểu combo box của Valo: gõ tay tự do hoặc chọn từ <datalist> (truyền id qua `list`).
 * Nút mũi tên bên phải mở danh sách gợi ý.
 */
export function ComboInput({
  ref,
  className,
  ...props
}: React.ComponentProps<"input"> & { list: string }) {
  const inner = useRef<HTMLInputElement | null>(null);

  function setRef(el: HTMLInputElement | null) {
    inner.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  }

  function openList() {
    const el = inner.current;
    if (!el || el.disabled) return;
    el.focus();
    try {
      el.showPicker();
    } catch {
      // Trình duyệt chưa hỗ trợ showPicker cho datalist → vẫn có gợi ý khi gõ.
    }
  }

  return (
    <div className={cn("relative w-full", className)}>
      <input
        ref={setRef}
        data-slot="input"
        className="valo-field combo-input h-[37px] w-full min-w-0 pr-12 pl-[9px] text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
        {...props}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={openList}
        className="absolute inset-y-px right-px flex w-9 cursor-pointer items-center justify-center rounded-r-[3px] border-l border-[#c5c5c5] bg-[linear-gradient(to_bottom,#fafafa_2%,#efefef_98%)]"
      >
        <ChevronDownIcon className="size-4 text-[#7d7d7d]" strokeWidth={2.5} />
      </button>
    </div>
  );
}
