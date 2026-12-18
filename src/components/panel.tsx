import { cn } from "@/lib/utils";

/** Khung có thanh tiêu đề – kiểu "panel" Valo của cổng dịch vụ gốc. */
export function Panel({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("valo-panel min-w-0 overflow-hidden", className)}>
      {/* select-none: bấm đúp nút ngay phía trên (vd Lưu tin nhắn) không bôi đen tiêu đề khung bên dưới. */}
      <header className="valo-panel-caption flex flex-wrap items-center justify-between gap-2 select-none">
        <h2>{title}</h2>
        {actions && <div className="flex flex-wrap items-center gap-2 py-1">{actions}</div>}
      </header>
      <div className={cn("p-4 md:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}
