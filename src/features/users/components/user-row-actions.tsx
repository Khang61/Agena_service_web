"use client";

import { LockIcon, LockOpenIcon, Trash2Icon } from "lucide-react";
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
import { deleteUserAction, setUserActiveAction } from "../user-actions";

/** Xóa hẳn tài khoản – chỉ hiện với tài khoản chưa có phiếu / tin nhắn / file (server kiểm tra lại). */
export function DeleteUserButton({ id, name, username }: { id: string; name: string; username: string }) {
  const { t } = useI18n();
  const u = t.users;
  const { pending, run } = useActionSubmit();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={u.delete} title={u.delete} disabled={pending} />}>
        <Trash2Icon className="text-destructive" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{u.delete}</AlertDialogTitle>
          <AlertDialogDescription>{fmt(u.deleteQuestion, { name, username })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.common.no}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => run(() => deleteUserAction({ id }), { success: u.deleted })}>
            {u.delete}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function UserRowActions({ id, name, username, isActive, canDelete }: { id: string; name: string; username: string; isActive: boolean; canDelete: boolean }) {
  const { t } = useI18n();
  const u = t.users;
  const { pending, run } = useActionSubmit();
  return (
    <>
      {isActive ? (
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={u.lock} title={u.lock} disabled={pending} />}>
            <LockIcon className="text-muted-foreground" />
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{u.lock}</AlertDialogTitle>
              <AlertDialogDescription>{fmt(u.lockQuestion, { name })}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.common.no}</AlertDialogCancel>
              <AlertDialogAction onClick={() => run(() => setUserActiveAction({ id, active: false }), { success: u.locked })}>{t.common.yes}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={u.unlock}
          title={u.unlock}
          disabled={pending}
          onClick={() => run(() => setUserActiveAction({ id, active: true }), { success: u.unlocked })}
        >
          <LockOpenIcon className="text-muted-foreground" />
        </Button>
      )}
      {canDelete && <DeleteUserButton id={id} name={name} username={username} />}
    </>
  );
}
