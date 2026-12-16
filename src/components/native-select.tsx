import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Ô chọn kiểu combobox của Valo: ô trắng + nút mũi tên xám bên phải.
 * Dùng select HTML gốc nên trên điện thoại hiện bộ chọn của hệ điều hành.
 */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select className="valo-field h-[37px] w-full appearance-none pr-12 pl-[9px] text-base disabled:cursor-not-allowed disabled:opacity-60" {...props}>
        {children}
      </select>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-px right-px flex w-9 items-center justify-center rounded-r-[3px] border-l border-[#c5c5c5] bg-[linear-gradient(to_bottom,#fafafa_2%,#efefef_98%)]"
      >
        <ChevronDownIcon className="size-4 text-[#7d7d7d]" strokeWidth={2.5} />
      </span>
    </div>
  );
}
