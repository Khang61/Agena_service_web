"use client";

import { useRef, useState } from "react";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/client";
import { addMessageAction } from "../ticket-actions";

/**
 * Như cổng dịch vụ gốc: nút "Tin nhắn mới" → hiện ngay bên dưới khung trao đổi
 * ô "Soạn tin nhắn mới" cùng nút Hủy / Lưu (không mở popup).
 */
export function NewMessageComposer({ ticketId }: { ticketId: number }) {
  const { t } = useI18n();
  const { pending, run } = useActionSubmit();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);

  function cancel() {
    setOpen(false);
    setBody("");
    setError(null);
  }

  async function save() {
    if (!body.trim()) {
      setError(t.errors.required);
      ref.current?.focus();
      return;
    }
    const res = await run(() => addMessageAction({ ticketId, body }), { success: t.ticket.sent });
    if (res.ok) cancel();
    else if (res.fieldErrors?.body) setError(res.fieldErrors.body);
  }

  if (!open) {
    return (
      <Button variant="outline" size="lg" className="px-5" onClick={() => setOpen(true)}>
        {t.ticket.newMessage}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="new-message" className="text-base text-foreground">
        {t.ticket.editNewMessage}
      </label>
      <Textarea
        id="new-message"
        ref={ref}
        autoFocus
        rows={3}
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          if (error) setError(null);
        }}
        aria-invalid={!!error || undefined}
        className="min-h-20"
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div>
          <Button variant="outline" size="lg" className="px-5" onClick={cancel} disabled={pending}>
            {t.common.cancel}
          </Button>
        </div>
        <div>
          <Button variant="outline" size="lg" className="px-5" onClick={save} disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </Button>
        </div>
      </div>
    </div>
  );
}
