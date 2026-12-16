"use client";

import { useRef, useState } from "react";
import { useActionSubmit } from "@/components/form/use-action-submit";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DOCUMENT_CATEGORIES, type DocumentCategory } from "@/db/enums";
import { useI18n } from "@/i18n/client";
import { MAX_UPLOAD_BYTES } from "@/lib/files/file-types";
import { formatBytes } from "@/lib/format";
import { uploadDocumentsAction } from "../ticket-actions";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,video/quicktime,.docx,.xlsx,.pptx,.zip";

export function UploadDocumentsButton({ ticketId, size = "lg" }: { ticketId: number; size?: "lg" | "sm" }) {
  const { t } = useI18n();
  const { pending, run } = useActionSubmit();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState<DocumentCategory>("other");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function pick(list: FileList | null) {
    const arr = Array.from(list ?? []);
    setError(arr.some((f) => f.size > MAX_UPLOAD_BYTES) ? t.errors.fileTooLarge : null);
    setFiles(arr);
  }

  async function upload() {
    if (!files.length || error) return;
    const fd = new FormData();
    fd.set("ticketId", String(ticketId));
    fd.set("category", category);
    for (const f of files) fd.append("files", f);
    const res = await run(() => uploadDocumentsAction(fd), { success: t.ticket.uploaded });
    if (res.ok) {
      setFiles([]);
      setOpen(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size={size} className={size === "lg" ? "px-5" : undefined} />}>{t.ticket.upload}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.ticket.uploadTitle}</DialogTitle>
          <DialogDescription>{t.ticket.uploadHint}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-foreground/80">{t.ticket.docCol.category}</span>
            <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.docCategories[c]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-foreground/80">{t.ticket.uploadFiles}</span>
            <input
              ref={input}
              type="file"
              multiple
              accept={ACCEPT}
              onChange={(e) => pick(e.target.files)}
              className="text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:py-1.5 file:text-sm file:shadow-xs hover:file:bg-muted"
            />
          </label>
          {files.length > 0 && (
            <ul className="max-h-40 overflow-auto rounded-md border bg-muted/30 p-2 text-sm">
              {files.map((f) => (
                <li key={f.name + f.size} className="flex justify-between gap-3">
                  <span className="truncate">{f.name}</span>
                  <span className="shrink-0 text-muted-foreground">{formatBytes(f.size)}</span>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button onClick={upload} disabled={pending || !files.length || !!error}>
            {pending ? t.ticket.uploading : t.ticket.upload}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
