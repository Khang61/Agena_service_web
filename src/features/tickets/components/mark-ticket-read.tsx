"use client";

import { useEffect } from "react";
import { markTicketReadAction } from "../ticket-actions";

/**
 * Đánh dấu "đã xem" khi mở ticket, và mỗi khi có tin mới hiện ra trong lúc đang xem
 * → dòng "tin nhắn mới" của ticket này biến mất khỏi trang chủ.
 */
export function MarkTicketRead({ ticketId, entryCount }: { ticketId: number; entryCount: number }) {
  useEffect(() => {
    void markTicketReadAction({ ticketId });
  }, [ticketId, entryCount]);
  return null;
}
