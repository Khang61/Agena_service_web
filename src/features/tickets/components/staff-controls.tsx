"use client";

import { useState } from "react";
import { FormRow } from "@/components/form/form-row";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import type { TicketState } from "@/db/enums";
import { useI18n } from "@/i18n/client";
import { updateTicketAction } from "../ticket-actions";
import { STATES_NEED_TECH, staffTransitionError, TICKET_STATES } from "../ticket-constants";

/**
 * Nhân viên Agena: đổi trạng thái, phân công, đánh dấu đã khắc phục.
 * Quy tắc (staffTransitionError): từ "Đang xử lý" trở đi phải có KTV; đóng mà chưa khắc phục / mở lại → ghi lý do.
 */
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
  const tk = t.ticket;
  const { pending, run } = useActionSubmit();
  const [v, setV] = useState({ state, assignedToId: assignedToId ?? "", issueFixed, reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = v.state !== state || v.assignedToId !== (assignedToId ?? "") || v.issueFixed !== issueFixed;
  const changing = v.state !== state;
  const reopening = changing && state === "closed";
  const showReason = reopening || (changing && v.state === "closed" && !v.issueFixed);

  function update(patch: Partial<typeof v>) {
    setV({ ...v, ...patch });
    setErrors({});
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const input = {
          ticketId,
          state: v.state,
          assignedToId: v.assignedToId || null,
          issueFixed: v.issueFixed,
          reason: showReason ? v.reason.trim() || null : null,
        };
        // "Mới gửi" + chọn KTV → server tự chuyển "Đã tiếp nhận" (không cần KTV), nên kiểm tra theo trạng thái đã chọn là đủ.
        const err = staffTransitionError({ from: state, to: input.state, assignee: input.assignedToId, prevAssignee: assignedToId, issueFixed: input.issueFixed, reason: input.reason });
        if (err) return setErrors({ [err.field]: t.errors[err.key] });
        const res = await run(() => updateTicketAction(input), { success: tk.updated });
        if (!res.ok) setErrors(res.fieldErrors ?? {});
      }}
    >
      <FormRow label={tk.changeState} htmlFor="staff-state">
        <NativeSelect id="staff-state" className="sm:max-w-[232px]" value={v.state} onChange={(e) => update({ state: e.target.value as TicketState })}>
          {TICKET_STATES.map((s) => (
            <option key={s} value={s}>
              {t.states[s]}
            </option>
          ))}
        </NativeSelect>
      </FormRow>
      <FormRow
        label={tk.assign}
        htmlFor="staff-assign"
        error={errors.assignedToId}
        hint={!v.assignedToId && STATES_NEED_TECH.includes(v.state) ? tk.needsTechHint : undefined}
      >
        <NativeSelect
          id="staff-assign"
          className="sm:max-w-[232px]"
          value={v.assignedToId}
          aria-invalid={!!errors.assignedToId || undefined}
          onChange={(e) => update({ assignedToId: e.target.value })}
        >
          <option value="">{tk.unassigned}</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </FormRow>
      <FormRow label="">
        <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
          <Checkbox checked={v.issueFixed} onCheckedChange={(c) => update({ issueFixed: c === true })} />
          {tk.issueFixed}
        </label>
      </FormRow>
      {showReason && (
        <FormRow label={reopening ? tk.reopenReason : tk.closeReason} htmlFor="staff-reason" required error={errors.reason} hint={tk.reasonHint}>
          <Textarea
            id="staff-reason"
            rows={3}
            value={v.reason}
            aria-invalid={!!errors.reason || undefined}
            onChange={(e) => update({ reason: e.target.value })}
          />
        </FormRow>
      )}
      <FormRow label="">
        <Button type="submit" size="lg" className="px-5" disabled={pending || !dirty}>
          {pending ? t.common.saving : t.common.save}
        </Button>
      </FormRow>
    </form>
  );
}
