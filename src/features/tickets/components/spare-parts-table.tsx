"use client";

import { PackageCheckIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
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
 * Linh kiện thay thế – mỗi bên một hộp riêng:
 * - Nhân viên Agena: thêm/sửa/xóa phần gửi (mã, mô tả, số lượng, phí, S/N gửi, yêu cầu gửi trả, ghi chú).
 * - Khách hàng: nút "Xác nhận đã nhận" trên từng dòng → Đã nhận, S/N đã nhận, Ngày nhận.
 * Bảng vẫn hiện đủ cột để hai bên cùng đối chiếu.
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

  function openPart(p: SparePartRow) {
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
  }

  // Bỏ cột Mã SAP (Agena không dùng); dữ liệu cũ nếu có vẫn giữ trong database.
  const headers = [c.partNumber, c.description, c.quantity, c.charged, c.price, c.snShipped, c.requestBack, c.received, c.snReceived, c.dateReceived, c.comment, ""];

  const field = (k: keyof Form, label: string, opts: { type?: string; textarea?: boolean } = {}) => {
    const value = (form?.[k] ?? "") as string;
    return (
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-foreground/80">{label}</span>
        {opts.textarea ? (
          <Textarea rows={2} value={value} onChange={(e) => set(k, e.target.value as never)} />
        ) : (
          <Input type={opts.type ?? "text"} value={value} aria-invalid={!!errors[k] || undefined} onChange={(e) => set(k, e.target.value as never)} />
        )}
        {errors[k] && <span className="text-xs text-destructive">{errors[k]}</span>}
      </label>
    );
  };
  const check = (k: "charged" | "requestBack" | "received", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={!!form?.[k]} onCheckedChange={(v) => set(k, v === true)} />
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
        <table className="valo-table w-full min-w-[1100px] border-collapse border-0 text-base">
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
                  {staff ? (
                    <Button variant="ghost" size="icon-sm" aria-label={t.ticket.editPart} title={t.ticket.editPart} onClick={() => openPart(p)}>
                      <PencilIcon className="text-muted-foreground" />
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => openPart(p)}>
                      <PackageCheckIcon /> {t.ticket.confirmReceipt}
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
            <DialogTitle>{staff ? (form?.id ? t.ticket.editPart : t.ticket.addPart) : t.ticket.confirmReceipt}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {staff ? (
              <>
                <div className="sm:col-span-2">{field("partNumber", c.partNumber)}</div>
                <div className="sm:col-span-2">{field("description", c.description)}</div>
                {field("quantity", c.quantity, { type: "number" })}
                {field("price", c.price)}
                {field("snShipped", c.snShipped)}
                <div className="flex flex-col justify-end gap-2 pb-1">
                  {check("charged", c.charged)}
                  {check("requestBack", c.requestBack)}
                </div>
                <div className="sm:col-span-2">{field("comment", c.comment, { textarea: true })}</div>
              </>
            ) : (
              <>
                {/* Khách đối chiếu với linh kiện Agena đã gửi. */}
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  {[form?.partNumber, form?.description].filter(Boolean).join(" – ")}
                  {form?.snShipped ? ` · ${c.snShipped}: ${form.snShipped}` : ""}
                </p>
                <div className="sm:col-span-2">{check("received", c.received)}</div>
                {field("snReceived", c.snReceived)}
                {field("dateReceived", c.dateReceived, { type: "date" })}
              </>
            )}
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
