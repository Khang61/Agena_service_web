"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TicketState, TicketType } from "@/db/enums";
import { useI18n } from "@/i18n/client";
import { formatDate } from "@/lib/format";
import { STATE_COLORS, STATE_TEXT } from "../ticket-constants";

export type TicketTableRow = {
  id: number;
  customerName: string;
  creatorName: string;
  deviceName: string;
  hasHandpiece: boolean;
  serialNumber: string;
  type: TicketType;
  createdAt: string;
  state: TicketState;
  waiting: string;
  assigneeName: string | null;
  deliveryDate: string | null;
  errorDescription: string;
};

/** Bảng ticket: mỗi dòng tô màu theo trạng thái như cổng dịch vụ gốc; bấm vào dòng để mở chi tiết. */
export function TicketTable({ rows, staff }: { rows: TicketTableRow[]; staff: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const c = t.list.col;
  const headers = [c.ticket, ...(staff ? [c.customer] : []), c.custTech, c.deviceName, c.serial, c.hp, c.requestDate, c.state, c.waitingSince, c.agenaTech, c.deliveryDate, c.errorDescription];

  return (
    <div className="valo-table overflow-hidden">
      <div className="max-h-[70vh] overflow-auto">
        {/* Mô tả lỗi xuống dòng (tối đa 2 dòng) để bảng vừa màn hình ~1150px; nhân viên có thêm cột Khách hàng nên rộng hơn. */}
        <table className={`valo-table w-full ${staff ? "min-w-[1100px]" : "min-w-[900px]"} border-collapse border-0 text-base`}>
          <thead className="sticky top-0 z-10">
            <tr>
              {headers.map((h) => (
                <th key={h} scope="col" className="leading-tight whitespace-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={headers.length} className="h-48 bg-[#fafafa] text-center text-muted-foreground">
                  {t.list.empty}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={r.id}
                onClick={() => router.push(`/tickets/${r.id}`)}
                className="cursor-pointer transition-[filter] hover:brightness-95"
                style={{ backgroundColor: STATE_COLORS[r.state], color: STATE_TEXT[r.state] }}
              >
                <td className="whitespace-nowrap">
                  <Link href={`/tickets/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-medium underline-offset-2 hover:underline">
                    {r.id}
                  </Link>
                </td>
                {staff && <td className="max-w-56 truncate">{r.customerName}</td>}
                <td className="min-w-24">{r.creatorName}</td>
                <td>{r.deviceName}</td>
                <td className="whitespace-nowrap">{r.serialNumber}</td>
                <td className="whitespace-nowrap">{r.hasHandpiece ? (r.type === "handpiece" ? t.common.yes : t.common.no) : ""}</td>
                <td className="whitespace-nowrap">{formatDate(r.createdAt)}</td>
                <td className="whitespace-nowrap">{t.states[r.state]}</td>
                <td className="font-mono text-sm whitespace-nowrap">{r.waiting}</td>
                <td className="whitespace-nowrap">{r.assigneeName ?? ""}</td>
                <td className="whitespace-nowrap">{formatDate(r.deliveryDate)}</td>
                <td title={r.errorDescription}>
                  <div className="line-clamp-2 min-w-32 break-words">{r.errorDescription}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
