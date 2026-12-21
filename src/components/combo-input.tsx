"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type ComboOption = {
  /** Giá trị điền vào ô khi chọn (vd số serial). */
  value: string;
  /** Dòng phụ bên dưới (vd dòng máy · khách hàng). */
  detail?: React.ReactNode;
  /** Chữ dùng để lọc thêm ngoài `value` (vd tên dòng máy, tên khách hàng). */
  keywords?: string;
};

/** So khớp không phân biệt hoa/thường và dấu tiếng Việt ("hieu dep" khớp "HIỆU ĐẸP"). */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

const POPUP_MIN_WIDTH = 360;

/**
 * Ô nhập kiểu combo box: gõ tay tự do, hoặc chọn trong danh sách gợi ý tự vẽ
 * (không dùng <datalist> vì mỗi trình duyệt hiện một kiểu, không chỉnh được giao diện).
 * Gõ → lọc theo giá trị lẫn `keywords`; nút mũi tên → mở toàn bộ danh sách.
 * Dùng được với react-hook-form `register` (ô vẫn là input không kiểm soát).
 */
export function ComboInput({
  ref,
  className,
  options,
  onChange,
  onBlur,
  onKeyDown,
  ...props
}: React.ComponentProps<"input"> & { options: ComboOption[] }) {
  const inner = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  /** null = hiện tất cả (mở bằng nút mũi tên); chuỗi = đang lọc theo nội dung gõ. */
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight: number; above: boolean } | null>(null);
  const [currentValue, setCurrentValue] = useState("");

  const q = query?.trim() ? norm(query.trim()) : null;
  const filtered = q ? options.filter((o) => norm(`${o.value} ${o.keywords ?? ""}`).includes(q)) : options;
  const show = open && filtered.length > 0;

  function setRef(el: HTMLInputElement | null) {
    inner.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  }

  function openAll() {
    setQuery(null);
    setCurrentValue(inner.current?.value ?? "");
    const i = options.findIndex((o) => o.value === inner.current?.value);
    setActive(i);
    setOpen(true);
  }

  function choose(o: ComboOption) {
    const el = inner.current;
    if (!el) return;
    el.value = o.value;
    // Báo cho react-hook-form như một lần gõ bình thường (RHF đọc target.name / target.value).
    onChange?.({ target: el, currentTarget: el, type: "change" } as unknown as React.ChangeEvent<HTMLInputElement>);
    setOpen(false);
    setQuery(null);
    el.focus();
  }

  // Vị trí khung gợi ý: bám theo ô nhập (fixed + portal để không bị khung Panel cắt mất).
  useLayoutEffect(() => {
    if (!show) return;
    function place() {
      const el = inner.current?.parentElement;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(vw - 16, Math.max(r.width, POPUP_MIN_WIDTH));
      const left = Math.max(8, Math.min(r.left, vw - width - 8));
      const below = vh - r.bottom - 12;
      const aboveSpace = r.top - 12;
      const above = below < 220 && aboveSpace > below;
      const maxHeight = Math.min(340, above ? aboveSpace : below);
      setPos({ left, top: above ? r.top - 4 : r.bottom + 4, width, maxHeight, above });
    }
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [show]);

  // Giữ dòng đang chọn (phím mũi tên) trong tầm nhìn.
  useEffect(() => {
    if (!show || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, show]);

  return (
    <div className={cn("relative w-full", className)}>
      <input
        ref={setRef}
        data-slot="input"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={show ? listId : undefined}
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        className="valo-field h-[37px] w-full min-w-0 pr-12 pl-[9px] text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
        {...props}
        onChange={(e) => {
          onChange?.(e);
          setQuery(e.target.value);
          setCurrentValue(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onBlur={(e) => {
          setOpen(false);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!show) return openAll();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) => (i + step + filtered.length) % filtered.length);
          } else if (e.key === "Enter" && show && active >= 0) {
            e.preventDefault();
            choose(filtered[active]);
          } else if (e.key === "Escape" && show) {
            e.preventDefault();
            setOpen(false);
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        disabled={props.disabled}
        // Giữ con trỏ trong ô nhập (không làm ô mất focus → khung gợi ý không bị đóng).
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          inner.current?.focus();
          if (show) setOpen(false);
          else openAll();
        }}
        className="absolute inset-y-px right-px flex w-9 cursor-pointer items-center justify-center rounded-r-[3px] border-l border-[#c5c5c5] bg-[linear-gradient(to_bottom,#fafafa_2%,#efefef_98%)]"
      >
        <ChevronDownIcon className={cn("size-4 text-[#7d7d7d] transition-transform", show && "rotate-180")} strokeWidth={2.5} />
      </button>

      {show &&
        pos &&
        createPortal(
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: "fixed",
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              ...(pos.above ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
            }}
            className="z-50 overflow-y-auto overscroll-contain rounded-md border border-[#c5c5c5] bg-white py-1 shadow-[0_6px_20px_rgba(0,0,0,0.14)]"
          >
            {filtered.map((o, i) => {
              const selected = o.value === currentValue;
              return (
                <div
                  key={o.value}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(o)}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 border-l-[3px] border-transparent px-3 py-2",
                    i === active && "border-l-primary bg-primary/8",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[15px] leading-tight font-semibold tracking-wide text-foreground">{o.value}</div>
                    {o.detail && <div className="mt-0.5 truncate text-[13px] leading-snug text-muted-foreground">{o.detail}</div>}
                  </div>
                  {selected && <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2.5} />}
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
