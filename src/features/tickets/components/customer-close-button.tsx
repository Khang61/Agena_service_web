"use client";

import { CheckCircle2Icon } from "lucide-react";
import { useActionSubmit } from "@/components/form/use-action-submit";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { closeTicketAction } from "../ticket-actions";

/**
 * Khách hàng: ticket ở "Có thể đóng" → xác nhận sự cố đã khắc phục và đóng ticket.
 * Chưa ổn thì khách gửi tin nhắn → ticket tự quay về "Đang xử lý".
 */
export function CustomerCloseButton({ ticketId }: { ticketId: number }) {
  const { t } = useI18n();
  const tk = t.ticket;
  const { pending, run } = useActionSubmit();
  return (
    <div className="flex flex-col gap-2 rounded border border-[#E6C274] bg-[#E6C274]/15 p-3">
      <p className="text-[15px]">{tk.canBeClosedNotice}</p>
      <AlertDialog>
        <AlertDialogTrigger render={<Button size="lg" className="self-start px-5" disabled={pending} />}>
          <CheckCircle2Icon /> {tk.confirmClose}
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tk.confirmClose}</AlertDialogTitle>
            <AlertDialogDescription>{tk.confirmCloseQuestion}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.no}</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => closeTicketAction({ ticketId }), { success: tk.closedByCustomer })}>{tk.confirmClose}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
