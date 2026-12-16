"use client";

import { LockIcon, LockOpenIcon } from "lucide-react";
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
import { setUserActiveAction } from "../user-actions";

export function UserRowActions({ id, name, isActive }: { id: string; name: string; isActive: boolean }) {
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
    </>
  );
}
