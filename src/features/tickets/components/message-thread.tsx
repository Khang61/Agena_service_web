import { type Dict, fmt } from "@/i18n";
import { formatDateTimeSec } from "@/lib/format";
import type { TicketDetail } from "../ticket-queries";
import { ScrollBox } from "./scroll-box";

/**
 * Khung "Dialog": tin nhắn của Agena màu xanh dương, của khách hàng màu xanh lá (như bản gốc),
 * xen kẽ các dòng ghi chú đổi trạng thái / phân công.
 */
export function MessageThread({ entries, t }: { entries: TicketDetail["entries"]; t: Dict }) {
  if (entries.length === 0) return <p className="py-6 text-[15px] text-muted-foreground">{t.ticket.noMessages}</p>;
  return (
    <ScrollBox deps={entries.length} className="max-h-[26rem] rounded-md border bg-card p-3 sm:p-4">
      <ol className="flex flex-col gap-4">
        {entries.map((e) => {
          if (e.kind !== "message") {
            const text =
              e.kind === "state_change"
                ? fmt(t.ticket.entryState, { author: e.authorName, from: e.fromState ? t.states[e.fromState] : "", to: e.toState ? t.states[e.toState] : "" })
                : e.body
                  ? fmt(t.ticket.entryAssign, { author: e.authorName, to: e.body })
                  : fmt(t.ticket.entryUnassign, { author: e.authorName });
            return (
              <li key={e.id} className="text-xs text-muted-foreground">
                <span className="tabular-nums">{formatDateTimeSec(e.createdAt)}</span> · {text}
              </li>
            );
          }
          return (
            <li key={e.id} className={e.fromSupport ? "text-blue-700" : "text-green-700"}>
              <div className="text-[15px] font-medium tabular-nums">
                {e.authorName}-{formatDateTimeSec(e.createdAt)}
              </div>
              <div className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{e.body}</div>
            </li>
          );
        })}
      </ol>
    </ScrollBox>
  );
}
