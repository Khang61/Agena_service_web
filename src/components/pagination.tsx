import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { type Dict, fmt } from "@/i18n";
import { cn } from "@/lib/utils";

/** Phân trang (Trước / Trang x/y / Sau) giữ nguyên các tham số lọc khác trên URL. Chỉ 1 trang → không hiện. */
export function Pagination({
  page,
  pages,
  params,
  basePath,
  t,
  pageParam = "page",
}: {
  page: number;
  pages: number;
  params: Record<string, string | undefined>;
  basePath: string;
  t: Dict;
  /** Tên tham số trang trên URL (2 bảng cùng 1 trang dùng 2 tên khác nhau). */
  pageParam?: string;
}) {
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set(pageParam, String(p));
    return `${basePath}?${sp.toString()}`;
  };
  if (pages <= 1) return null;
  const btn = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
      {page > 1 ? (
        <Link href={href(page - 1)} className={btn}>
          {t.common.prev}
        </Link>
      ) : (
        <span className={cn(btn, "pointer-events-none opacity-50")}>{t.common.prev}</span>
      )}
      <span>{fmt(t.common.page, { page, pages })}</span>
      {page < pages ? (
        <Link href={href(page + 1)} className={btn}>
          {t.common.next}
        </Link>
      ) : (
        <span className={cn(btn, "pointer-events-none opacity-50")}>{t.common.next}</span>
      )}
    </div>
  );
}
