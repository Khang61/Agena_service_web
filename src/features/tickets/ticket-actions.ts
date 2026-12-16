"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { protectedAction } from "@/lib/actions/protected-action";
import { z } from "@/lib/zod";
import { deleteDocument, uploadDocuments } from "./document-service";
import { notifyNewMessage } from "./ticket-notify";
import {
  addMessageSchema,
  createTicketSchema,
  documentCategorySchema,
  sparePartSchema,
  ticketIdSchema,
  updateShippingSchema,
  updateTicketSchema,
} from "./ticket-schemas";
import {
  addMessage,
  createTicket,
  customerCloseTicket,
  deleteSparePart,
  markTicketRead,
  saveSparePart,
  updateShipping,
  updateTicket,
} from "./ticket-service";

const refresh = (ticketId: number) => revalidatePath(`/tickets/${ticketId}`);

export const createTicketAction = protectedAction("ticket.create", createTicketSchema, async (data, user) => {
  const id = await createTicket(data, user);
  revalidatePath("/tickets");
  return { id };
});

export const addMessageAction = protectedAction(null, addMessageSchema, async (data, user) => {
  await addMessage(data, user);
  refresh(data.ticketId);
  // Gửi email sau khi đã trả kết quả → người gửi tin không phải chờ máy chủ email.
  after(() => notifyNewMessage(data.ticketId, user));
});

export const updateTicketAction = protectedAction("ticket.manage", updateTicketSchema, async (data, user) => {
  await updateTicket(data, user);
  refresh(data.ticketId);
});

export const closeTicketAction = protectedAction(null, ticketIdSchema, async (data, user) => {
  await customerCloseTicket(data.ticketId, user);
  refresh(data.ticketId);
});

/** Gọi khi người dùng đang xem ticket → tin nhắn mới của ticket này không còn hiện ở trang chủ. */
export const markTicketReadAction = protectedAction(null, ticketIdSchema, async (data, user) => {
  await markTicketRead(data.ticketId, user);
  // Bỏ bản trang chủ đã lưu trên trình duyệt (kể cả khi bấm nút Quay lại).
  revalidatePath("/");
});

export const updateShippingAction = protectedAction(null, updateShippingSchema, async (data, user) => {
  await updateShipping(data, user);
  refresh(data.ticketId);
});

export const saveSparePartAction = protectedAction(null, sparePartSchema, async (data, user) => {
  await saveSparePart(data, user);
  refresh(data.ticketId);
});

export const deleteSparePartAction = protectedAction(
  "ticket.manage",
  z.object({ ticketId: z.number().int().positive(), id: z.number().int().positive() }),
  async (data, user) => {
    await deleteSparePart(data, user);
    refresh(data.ticketId);
  },
);

const uploadSchema = z.instanceof(FormData).transform((fd) => ({
  ticketId: Number(fd.get("ticketId")),
  category: documentCategorySchema.catch("other").parse(fd.get("category")),
  files: fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0),
}));

export const uploadDocumentsAction = protectedAction(null, uploadSchema, async ({ ticketId, category, files }, user) => {
  if (!Number.isInteger(ticketId) || ticketId <= 0 || files.length === 0) return;
  const loaded = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
  await uploadDocuments(ticketId, loaded, category, user);
  refresh(ticketId);
});

export const deleteDocumentAction = protectedAction(
  null,
  z.object({ ticketId: z.number().int().positive(), id: z.number().int().positive() }),
  async (data, user) => {
    await deleteDocument(data, user);
    refresh(data.ticketId);
  },
);
