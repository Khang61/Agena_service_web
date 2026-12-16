"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Khung cuộn tự kéo xuống cuối (tin nhắn mới nhất) khi nội dung thay đổi. */
export function ScrollBox({ children, className, deps }: { children: React.ReactNode; className?: string; deps: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [deps]);
  return (
    <div ref={ref} className={cn("overflow-y-auto", className)}>
      {children}
    </div>
  );
}
