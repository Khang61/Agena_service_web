import type { TicketState } from "@/db/enums";
import { STATE_COLORS, STATE_TEXT } from "../ticket-constants";

export function StateBadge({ state, label }: { state: TicketState; label: string }) {
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap"
      style={{ backgroundColor: STATE_COLORS[state], color: STATE_TEXT[state] }}
    >
      {label}
    </span>
  );
}
