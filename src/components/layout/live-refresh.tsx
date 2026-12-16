"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const INTERVAL_MS = 3000;

/**
 * Tự cập nhật trang khi có thay đổi mới (ticket mới, tin nhắn, đổi trạng thái…) mà không cần tải lại.
 * Cứ vài giây hỏi /api/live; phiên bản dữ liệu đổi → router.refresh() lấy lại dữ liệu từ máy chủ,
 * giữ nguyên nội dung đang gõ dở trên trang. Tab đang ẩn thì tạm dừng, quay lại thì kiểm tra ngay.
 */
export function LiveRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const ticketId = /^\/tickets\/(\d+)$/.exec(pathname)?.[1] ?? null;

  useEffect(() => {
    let baseline: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let inFlight = false;
    const url = ticketId ? `/api/live?ticket=${ticketId}` : "/api/live";

    async function check() {
      if (stopped || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const { v } = (await res.json()) as { v: string };
          if (baseline !== null && v !== baseline) router.refresh();
          baseline = v;
        }
      } catch {
        // Mất mạng tạm thời → thử lại ở lần sau.
      } finally {
        inFlight = false;
      }
    }

    function loop() {
      timer = setTimeout(async () => {
        await check();
        if (!stopped) loop();
      }, INTERVAL_MS);
    }

    const onVisible = () => {
      if (!document.hidden) void check();
    };

    void check();
    loop();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router, ticketId]);

  return null;
}
