"use client";

import { useState } from "react";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";
import { updateShippingAction } from "../ticket-actions";

/** Đơn vị vận chuyển & mã vận đơn (vd khách gửi trả linh kiện cho Agena). */
export function ShippingForm({ ticketId, shippingCompany, trackingNumber }: { ticketId: number; shippingCompany: string | null; trackingNumber: string | null }) {
  const { t } = useI18n();
  const { pending, run } = useActionSubmit();
  const [v, setV] = useState({ shippingCompany: shippingCompany ?? "", trackingNumber: trackingNumber ?? "" });
  const dirty = v.shippingCompany !== (shippingCompany ?? "") || v.trackingNumber !== (trackingNumber ?? "");

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateShippingAction({ ticketId, ...v }), { success: t.ticket.shippingSaved });
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-base text-foreground">{t.ticket.shippingCompany}</span>
        <Input value={v.shippingCompany} onChange={(e) => setV({ ...v, shippingCompany: e.target.value })} className="sm:max-w-[232px]" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-base text-foreground">{t.ticket.trackingNumber}</span>
        <Input value={v.trackingNumber} onChange={(e) => setV({ ...v, trackingNumber: e.target.value })} className="sm:max-w-[232px]" />
      </label>
      <div>
        <Button type="submit" variant="outline" size="lg" className="px-5" disabled={pending || !dirty}>
          {pending ? t.common.saving : t.common.save}
        </Button>
      </div>
    </form>
  );
}
