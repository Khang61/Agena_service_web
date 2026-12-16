"use client";

import { useState } from "react";
import { FormRow } from "@/components/form/form-row";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { TicketState } from "@/db/enums";
import { useI18n } from "@/i18n/client";
import { updateTicketAction } from "../ticket-actions";
import { TICKET_STATES } from "../ticket-constants";

/** Nhân viên Agena: đổi trạng thái, phân công, đánh dấu đã khắc phục. */
export function StaffControls({
  ticketId,
  state,
  assignedToId,
  issueFixed,
  staff,
}: {
  ticketId: number;
  state: TicketState;
  assignedToId: string | null;
  issueFixed: boolean;
  staff: { id: string; name: string }[];
}) {
  const { t } = useI18n();
  const { pending, run } = useActionSubmit();
  const [v, setV] = useState({ state, assignedToId: assignedToId ?? "", issueFixed });
  const dirty = v.state !== state || v.assignedToId !== (assignedToId ?? "") || v.issueFixed !== issueFixed;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateTicketAction({ ticketId, state: v.state, assignedToId: v.assignedToId || null, issueFixed: v.issueFixed }), {
          success: t.ticket.updated,
        });
      }}
    >
      <FormRow label={t.ticket.changeState} htmlFor="staff-state">
        <NativeSelect id="staff-state" className="sm:max-w-[232px]" value={v.state} onChange={(e) => setV({ ...v, state: e.target.value as TicketState })}>
          {TICKET_STATES.map((s) => (
            <option key={s} value={s}>
              {t.states[s]}
            </option>
          ))}
        </NativeSelect>
      </FormRow>
      <FormRow label={t.ticket.assign} htmlFor="staff-assign">
        <NativeSelect id="staff-assign" className="sm:max-w-[232px]" value={v.assignedToId} onChange={(e) => setV({ ...v, assignedToId: e.target.value })}>
          <option value="">{t.ticket.unassigned}</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </FormRow>
      <FormRow label="">
        <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
          <Checkbox checked={v.issueFixed} onCheckedChange={(c) => setV({ ...v, issueFixed: c === true })} />
          {t.ticket.issueFixed}
        </label>
      </FormRow>
      <FormRow label="">
        <Button type="submit" size="lg" className="px-5" disabled={pending || !dirty}>
          {pending ? t.common.saving : t.common.save}
        </Button>
      </FormRow>
    </form>
  );
}
