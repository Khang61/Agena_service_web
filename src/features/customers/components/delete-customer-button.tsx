"use client";

import { Trash2Icon } from "lucide-react";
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
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { deleteCustomerAction } from "../customer-actions";

/** Xóa hẳn khách hàng chưa có phiếu – kèm tài khoản đăng nhập và máy (server kiểm tra lại). */
export function DeleteCustomerButton({ id, name, devices }: { id: number; name: string; devices: number }) {
  const { t } = useI18n();
  const c = t.customers;
  const { pending, run } = useActionSubmit();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={c.delete} title={c.delete} disabled={pending} />}>
        <Trash2Icon className="text-destructive" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{c.delete}</AlertDialogTitle>
          <AlertDialogDescription>{fmt(devices > 0 ? c.deleteQuestionDevices : c.deleteQuestion, { name, devices })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.common.no}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => run(() => deleteCustomerAction({ id }), { success: c.deleted })}>
            {c.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
