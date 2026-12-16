import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { type DocumentCategory, ticketDocuments, tickets } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session-user";
import { AppError, forbidden, notFound } from "@/lib/errors/app-error";
import { detectFileType, MAX_UPLOAD_BYTES } from "@/lib/files/file-types";
import { removeFile, storeFile } from "@/lib/files/storage";
import { isStaff } from "@/lib/rbac/role-permissions";
import { assertTicketAccess, touchTicket } from "./ticket-service";

async function loadTicket(ticketId: number, user: SessionUser) {
  const [t] = await db.select({ id: tickets.id, customerId: tickets.customerId }).from(tickets).where(eq(tickets.id, ticketId));
  if (!t) throw notFound();
  assertTicketAccess(user, t);
  return t;
}

export async function uploadDocuments(
  ticketId: number,
  files: { name: string; bytes: Uint8Array }[],
  category: DocumentCategory,
  user: SessionUser,
) {
  await loadTicket(ticketId, user);
  // Kiểm tra hết trước khi ghi file nào → không lưu dở dang.
  const checked = files.map((f) => {
    if (f.bytes.length === 0) throw new AppError("VALIDATION", "fileEmpty");
    if (f.bytes.length > MAX_UPLOAD_BYTES) throw new AppError("VALIDATION", "fileTooLarge");
    const type = detectFileType(f.bytes, f.name);
    if (!type) throw new AppError("VALIDATION", "fileType");
    return { ...f, type };
  });
  for (const f of checked) {
    const storedPath = await storeFile(f.bytes, f.type.ext);
    try {
      await db.insert(ticketDocuments).values({
        ticketId,
        fileName: f.name.slice(0, 255) || `file.${f.type.ext}`,
        storedPath,
        mime: f.type.mime,
        size: f.bytes.length,
        category,
        uploadedById: user.id,
      });
    } catch (err) {
      await removeFile(storedPath); // không để file mồ côi
      throw err;
    }
  }
  await touchTicket(db, ticketId);
}

/** Người tải lên hoặc nhân viên Agena được xóa tài liệu. */
export async function deleteDocument(input: { ticketId: number; id: number }, user: SessionUser) {
  await loadTicket(input.ticketId, user);
  const [doc] = await db
    .select()
    .from(ticketDocuments)
    .where(and(eq(ticketDocuments.id, input.id), eq(ticketDocuments.ticketId, input.ticketId)));
  if (!doc) throw notFound();
  if (!isStaff(user.role) && doc.uploadedById !== user.id) throw forbidden();
  await db.delete(ticketDocuments).where(eq(ticketDocuments.id, doc.id));
  await touchTicket(db, input.ticketId);
  await removeFile(doc.storedPath);
}

/** Dùng cho route tải file: kiểm quyền rồi trả thông tin file. */
export async function getDocumentForDownload(id: number, user: SessionUser) {
  const [doc] = await db
    .select({ doc: ticketDocuments, customerId: tickets.customerId })
    .from(ticketDocuments)
    .innerJoin(tickets, eq(tickets.id, ticketDocuments.ticketId))
    .where(eq(ticketDocuments.id, id));
  if (!doc) throw notFound();
  assertTicketAccess(user, { customerId: doc.customerId });
  return doc.doc;
}
