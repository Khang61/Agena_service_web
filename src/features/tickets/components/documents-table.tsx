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
import type { DocumentCategory } from "@/db/enums";
import { fmt } from "@/i18n";
import { useI18n } from "@/i18n/client";
import { fileExt } from "@/lib/files/file-types";
import { formatDate } from "@/lib/format";
import { deleteDocumentAction } from "../ticket-actions";

export type DocumentRow = {
  id: number;
  fileName: string;
  category: DocumentCategory;
  createdAt: string;
  uploadedById: string;
  uploaderName: string;
};

export function DocumentsTable({ ticketId, docs, currentUserId, staff }: { ticketId: number; docs: DocumentRow[]; currentUserId: string; staff: boolean }) {
  const { t } = useI18n();
  const { pending, run } = useActionSubmit();
  const c = t.ticket.docCol;

  return (
    <div className="valo-table max-h-80 overflow-auto">
      <table className="valo-table w-full min-w-[720px] border-collapse border-0 text-base">
        <thead className="sticky top-0">
          <tr>
            {[c.fileName, c.category, c.documentDate, c.technician, c.fileType, ""].map((h, i) => (
              <th key={i} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {docs.length === 0 && (
            <tr>
              <td colSpan={6} className="h-24 text-center text-muted-foreground">
                {t.ticket.noDocuments}
              </td>
            </tr>
          )}
          {docs.map((d) => (
            <tr key={d.id}>
              <td className="max-w-[28rem]">
                <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="break-all text-primary underline-offset-2 hover:underline">
                  {d.fileName}
                </a>
              </td>
              <td className="whitespace-nowrap">{t.docCategories[d.category]}</td>
              <td className="whitespace-nowrap">{formatDate(d.createdAt)}</td>
              <td className="whitespace-nowrap">{d.uploaderName}</td>
              <td className="whitespace-nowrap">
                <a href={`/api/documents/${d.id}?download`} className="text-primary underline-offset-2 hover:underline">
                  {fileExt(d.fileName) || "file"}
                </a>
              </td>
              <td className="w-10 px-2 py-2 text-right">
                {(staff || d.uploadedById === currentUserId) && (
                  <AlertDialog>
                    <AlertDialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.ticket.deleteDoc} disabled={pending} />}>
                      <Trash2Icon className="text-muted-foreground" />
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t.ticket.deleteDoc}</AlertDialogTitle>
                        <AlertDialogDescription>{fmt(t.ticket.deleteDocQuestion, { name: d.fileName })}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t.common.no}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => run(() => deleteDocumentAction({ ticketId, id: d.id }))}>{t.common.yes}</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
