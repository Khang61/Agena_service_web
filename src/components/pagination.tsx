import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { type Dict, fmt } from "@/i18n";
import { cn } from "@/lib/utils";

/** Phân trang giữ nguyên các tham số lọc khác trên URL. */
export function Pagination({
  page,
  pages,
  total,
  params,
  basePath,
  t,
}: {
  page: number;
  pages: number;
  total: number;
  params: Record<string, string | undefined>;
  basePath: string;
  t: Dict;
}) {
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };
  const btn = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{fmt(t.common.totalRows, { count: total })}</span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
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
      )}
    </div>
  );
}
