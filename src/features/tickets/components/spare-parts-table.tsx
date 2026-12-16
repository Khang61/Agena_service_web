"use client";

import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/client";
import { formatDate } from "@/lib/format";
import { deleteSparePartAction, saveSparePartAction } from "../ticket-actions";

export type SparePartRow = {
  id: number;
  sapPart: string | null;
  partNumber: string | null;
  description: string | null;
  quantity: number;
  charged: boolean;
  price: string | null;
  snShipped: string | null;
  requestBack: boolean;
  received: boolean;
  snReceived: string | null;
  dateReceived: string | null;
  comment: string | null;
};

type Form = Omit<SparePartRow, "id" | "quantity"> & { id: number | null; quantity: string };

const EMPTY: Form = {
  id: null,
  sapPart: "",
  partNumber: "",
  description: "",
  quantity: "1",
  charged: false,
  price: "",
  snShipped: "",
  requestBack: false,
  received: false,
  snReceived: "",
  dateReceived: "",
  comment: "",
};

/**
 * Linh kiện thay thế. Nhân viên Agena thêm/sửa/xóa; khách hàng chỉ xác nhận đã nhận
 * (Đã nhận, S/N nhận được, Ngày nhận).
 */
export function SparePartsTable({ ticketId, parts, staff }: { ticketId: number; parts: SparePartRow[]; staff: boolean }) {
  const { t } = useI18n();
  const c = t.ticket.partCol;
  const { pending, run } = useActionSubmit();
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const yesNo = (b: boolean) => (b ? t.common.yes : t.common.no);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  async function save() {
    if (!form) return;
    const res = await run(
      () =>
        saveSparePartAction({
          ...form,
          ticketId,
          quantity: Number(form.quantity),
        }),
      { success: t.ticket.partSaved },
    );
    if (res.ok) setForm(null);
    else setErrors(res.fieldErrors ?? {});
  }

  const headers = [c.sapPart, c.partNumber, c.description, c.quantity, c.charged, c.price, c.snShipped, c.requestBack, c.received, c.snReceived, c.dateReceived, c.comment, ""];
  const canEditRow = staff || parts.length > 0;

  const field = (k: keyof Form, label: string, opts: { staffOnly?: boolean; type?: string; textarea?: boolean } = {}) => {
    const disabled = opts.staffOnly && !staff;
    const value = (form?.[k] ?? "") as string;
    return (
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-foreground/80">{label}</span>
        {opts.textarea ? (
          <Textarea rows={2} value={value} disabled={disabled} onChange={(e) => set(k, e.target.value as never)} />
        ) : (
          <Input type={opts.type ?? "text"} value={value} disabled={disabled} aria-invalid={!!errors[k] || undefined} onChange={(e) => set(k, e.target.value as never)} />
        )}
        {errors[k] && <span className="text-xs text-destructive">{errors[k]}</span>}
      </label>
    );
  };
  const check = (k: "charged" | "requestBack" | "received", label: string, staffOnly = false) => (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={!!form?.[k]} disabled={staffOnly && !staff} onCheckedChange={(v) => set(k, v === true)} />
      {label}
    </label>
  );

  return (
    <>
      {staff && (
        <div className="mb-3">
          <Button variant="outline" size="sm" onClick={() => (setErrors({}), setForm({ ...EMPTY }))}>
            <PlusIcon /> {t.ticket.addPart}
          </Button>
        </div>
      )}
      <div className="valo-table max-h-80 min-h-56 overflow-auto">
        <table className="valo-table w-full min-w-[1200px] border-collapse border-0 text-base">
          <thead className="sticky top-0">
            <tr>
              {headers.map((h, i) => (
                <th key={i} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {parts.length === 0 && (
              <tr>
                <td colSpan={headers.length} className="h-28 text-center text-muted-foreground">
                  {t.ticket.noParts}
                </td>
              </tr>
            )}
            {parts.map((p) => (
              <tr key={p.id}>
                <td>{p.sapPart}</td>
                <td>{p.partNumber}</td>
                <td className="max-w-64 break-words">{p.description}</td>
                <td className="tabular-nums">{p.quantity}</td>
                <td>{yesNo(p.charged)}</td>
                <td className="tabular-nums">{p.price ? Number(p.price).toLocaleString("vi-VN") : ""}</td>
                <td>{p.snShipped}</td>
                <td>{yesNo(p.requestBack)}</td>
                <td>{yesNo(p.received)}</td>
                <td>{p.snReceived}</td>
                <td className="whitespace-nowrap">{formatDate(p.dateReceived)}</td>
                <td className="max-w-64 break-words">{p.comment}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {canEditRow && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={staff ? t.ticket.editPart : t.ticket.confirmReceipt}
                      onClick={() => {
                        setErrors({});
                        setForm({
                          ...p,
                          quantity: String(p.quantity),
                          sapPart: p.sapPart ?? "",
                          partNumber: p.partNumber ?? "",
                          description: p.description ?? "",
                          price: p.price ?? "",
                          snShipped: p.snShipped ?? "",
                          snReceived: p.snReceived ?? "",
                          dateReceived: p.dateReceived ?? "",
                          comment: p.comment ?? "",
                        });
                      }}
                    >
                      <PencilIcon className="text-muted-foreground" />
                    </Button>
                  )}
                  {staff && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t.ticket.deletePart}
                      disabled={pending}
                      onClick={() => {
                        if (window.confirm(t.ticket.deletePartQuestion)) run(() => deleteSparePartAction({ ticketId, id: p.id }));
                      }}
                    >
                      <Trash2Icon className="text-muted-foreground" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{form?.id ? (staff ? t.ticket.editPart : t.ticket.confirmReceipt) : t.ticket.addPart}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("sapPart", c.sapPart, { staffOnly: true })}
            {field("partNumber", c.partNumber, { staffOnly: true })}
            <div className="sm:col-span-2">{field("description", c.description, { staffOnly: true })}</div>
            {field("quantity", c.quantity, { staffOnly: true, type: "number" })}
            {field("price", c.price, { staffOnly: true })}
            {field("snShipped", c.snShipped, { staffOnly: true })}
            <div className="flex flex-col justify-end gap-2 pb-1">
              {check("charged", c.charged, true)}
              {check("requestBack", c.requestBack, true)}
            </div>
            <div className="border-t pt-3 sm:col-span-2">{check("received", c.received)}</div>
            {field("snReceived", c.snReceived)}
            {field("dateReceived", c.dateReceived, { type: "date" })}
            <div className="sm:col-span-2">{field("comment", c.comment, { staffOnly: true, textarea: true })}</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              {t.common.cancel}
            </Button>
            <Button onClick={save} disabled={pending}>
              {pending ? t.common.saving : t.common.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
