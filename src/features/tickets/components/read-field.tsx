import { cn } from "@/lib/utils";

/** Ô hiển thị giá trị chỉ đọc (giống ô nhập bị khóa ở trang chi tiết gốc). */
export function ReadField({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("valo-field-readonly flex min-h-[37px] items-center px-[9px] py-1 text-base break-words sm:max-w-[232px]", className)}>
      {children}
    </div>
  );
}

/** Ô tích chỉ đọc kèm nhãn. */
export function ReadCheck({ checked, label }: { checked: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2.5 text-base">
      <span
        aria-hidden
        className={cn(
          "flex size-[19px] shrink-0 items-center justify-center rounded-[4px] border border-[#c5c5c5] bg-[linear-gradient(to_bottom,#fafafa_2%,#efefef_98%)] text-primary shadow-[inset_0_1px_0_#fff,0_2px_3px_rgba(0,0,0,0.05)]",
        )}
      >
        {checked && (
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M2.5 6.5l2.2 2.2 4.8-5" />
          </svg>
        )}
      </span>
      <span role="checkbox" aria-checked={checked} aria-readonly>
        {label}
      </span>
    </div>
  );
}
