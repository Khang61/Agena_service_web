import "server-only";
import { and, between, eq, inArray, max, sql } from "drizzle-orm";
import { db, type DbOrTx, type Tx } from "@/db/client";
import {
  customers,
  devices,
  spareParts,
  ticketEntries,
  ticketReads,
  tickets,
  users,
  type TicketState,
} from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session-user";
import { AppError, forbidden, notFound } from "@/lib/errors/app-error";
import { VN_TIMEZONE } from "@/lib/format";
import { staffTransitionError } from "./ticket-constants";
import { isStaff } from "@/lib/rbac/role-permissions";
import {
  type DeviceModelOption,
  getDeviceModel,
  requireActiveModel,
} from "@/features/device-models/model-service";
import type { z } from "@/lib/zod";
import type {
  addMessageSchema,
  createTicketSchema,
  sparePartSchema,
  updateShippingSchema,
  updateTicketSchema,
} from "./ticket-schemas";

type TicketRow = typeof tickets.$inferSelect;

/** Khách hàng chỉ được đụng tới ticket của khách hàng mình; nhân viên Agena thấy tất cả. */
export function assertTicketAccess(
  user: SessionUser,
  ticket: Pick<TicketRow, "customerId">,
) {
  if (isStaff(user.role)) return;
  if (!user.customerId || ticket.customerId !== user.customerId)
    throw notFound();
}

/**
 * Đánh dấu ticket vừa thay đổi (tài liệu, linh kiện…) → trang đang mở của người khác
 * nhận ra có cập nhật và tự làm mới (xem live-version.ts).
 */
export async function touchTicket(ex: DbOrTx, ticketId: number) {
  await ex.update(tickets).set({ updatedAt: new Date() }).where(eq(tickets.id, ticketId));
}

/** Ghi nhận người dùng vừa xem ticket (các tin nhắn tới thời điểm này coi như đã đọc). */
export async function markTicketRead(ticketId: number, user: SessionUser) {
  const [t] = await db.select({ customerId: tickets.customerId }).from(tickets).where(eq(tickets.id, ticketId));
  if (!t) throw notFound();
  assertTicketAccess(user, t);
  await db
    .insert(ticketReads)
    .values({ userId: user.id, ticketId })
    .onConflictDoUpdate({ target: [ticketReads.userId, ticketReads.ticketId], set: { readAt: sql`now()` } });
}

/** Khóa dòng ticket trong transaction để 2 thao tác đồng thời không ghi đè trạng thái của nhau. */
async function lockTicket(
  tx: Tx,
  ticketId: number,
  user: SessionUser,
): Promise<TicketRow> {
  const [t] = await tx
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .for("update");
  if (!t) throw notFound();
  assertTicketAccess(user, t);
  return t;
}

/** Đổi trạng thái + ghi dòng lịch sử. Không làm gì nếu trạng thái không đổi. */
async function applyState(
  tx: Tx,
  ticket: TicketRow,
  to: TicketState,
  user: SessionUser,
) {
  if (ticket.state === to) return;
  const now = new Date();
  await tx
    .update(tickets)
    .set({
      state: to,
      stateChangedAt: now,
      closedAt: to === "closed" ? now : null,
      updatedAt: now,
    })
    .where(eq(tickets.id, ticket.id));
  await tx.insert(ticketEntries).values({
    ticketId: ticket.id,
    authorId: user.id,
    fromSupport: isStaff(user.role),
    kind: "state_change",
    fromState: ticket.state,
    toState: to,
  });
  ticket.state = to;
}

/** Ném lỗi nếu nhân viên đổi trạng thái / phân công sai quy tắc (xem staffTransitionError). */
function assertTransition(p: Parameters<typeof staffTransitionError>[0]) {
  const err = staffTransitionError(p);
  if (err) throw new AppError("VALIDATION", err.key, { [err.field]: err.key });
}

/** Hai số cuối của năm hiện tại theo giờ Việt Nam. */
function currentYY(now = new Date()): number {
  const y = Number(
    new Intl.DateTimeFormat("en", {
      timeZone: VN_TIMEZONE,
      year: "numeric",
    }).format(now),
  );
  return y % 100;
}

/** Cấp số ticket kế tiếp của năm: YY0001, YY0002… (khóa tư vấn để 2 người tạo cùng lúc không trùng số). */
async function nextTicketId(tx: Tx): Promise<number> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('agena_ticket_no'))`,
  );
  const base = currentYY() * 10000;
  const [{ last }] = await tx
    .select({ last: max(tickets.id) })
    .from(tickets)
    .where(between(tickets.id, base + 1, base + 9999));
  const next = (last ?? base) + 1;
  if (next > base + 9999) throw new AppError("INTERNAL", "generic");
  return next;
}

export async function createTicket(
  input: z.output<typeof createTicketSchema>,
  user: SessionUser,
): Promise<number> {
  const staff = isStaff(user.role);
  // Số serial không phân biệt hoa/thường, để khách gõ tay vẫn khớp đúng máy đã đăng ký.
  const [device] = await db
    .select({
      id: devices.id,
      customerId: devices.customerId,
      isActive: devices.isActive,
      customerActive: customers.isActive,
      modelId: devices.modelId,
    })
    .from(devices)
    .innerJoin(customers, eq(customers.id, devices.customerId))
    .where(sql`lower(${devices.serialNumber}) = lower(${input.serialNumber})`)
    .limit(1);

  // Máy đã có → dùng luôn; chưa có → tạo mới (theo dòng máy) trong cùng transaction với ticket.
  let target:
    | { customerId: number; deviceId: number }
    | { customerId: number; modelId: number };
  let model: DeviceModelOption;
  if (device) {
    if (!staff && device.customerId !== user.customerId) {
      throw new AppError("FORBIDDEN", "deviceNotAllowed", {
        serialNumber: "deviceNotAllowed",
      });
    }
    if (!device.isActive)
      throw new AppError("VALIDATION", "deviceInactive", {
        serialNumber: "deviceInactive",
      });
    if (!device.customerActive)
      throw new AppError("VALIDATION", "customerInactive", {
        serialNumber: "customerInactive",
      });
    target = { customerId: device.customerId, deviceId: device.id };
    const m = await getDeviceModel(device.modelId);
    if (!m) throw notFound();
    model = m;
  } else {
    // Serial chưa có trong hệ thống → đăng ký máy mới cho khách hàng.
    if (!input.modelId)
      throw new AppError("VALIDATION", "required", { modelId: "required" });
    model = await requireActiveModel(input.modelId);
    const customerId = staff ? input.customerId : user.customerId;
    if (!customerId) {
      if (staff)
        throw new AppError("VALIDATION", "required", {
          customerId: "required",
        });
      throw forbidden();
    }
    const [customer] = await db
      .select({ isActive: customers.isActive })
      .from(customers)
      .where(eq(customers.id, customerId));
    if (!customer)
      throw new AppError("VALIDATION", "notFound", { customerId: "notFound" });
    if (!customer.isActive)
      throw new AppError("VALIDATION", "customerInactive", {
        customerId: "customerInactive",
      });
    target = { customerId, modelId: model.id };
  }

  // Các ô phụ thuộc dòng máy: có thì bắt buộc, không có thì bỏ qua.
  const type = model.hasHandpiece ? input.type : "machine";
  if (model.hasLaserCounter && !input.laserCounter)
    throw new AppError("VALIDATION", "required", { laserCounter: "required" });
  if (model.hasSoftwareVersion && !input.installedSoftware)
    throw new AppError("VALIDATION", "required", {
      installedSoftware: "required",
    });
  const laserCounter = model.hasLaserCounter ? input.laserCounter : null;
  const installedSoftware = model.hasSoftwareVersion
    ? input.installedSoftware
    : null;

  return db.transaction(async (tx) => {
    const { customerId } = target;
    let deviceId: number;
    if ("deviceId" in target) deviceId = target.deviceId;
    else {
      const [row] = await tx
        .insert(devices)
        .values({
          customerId,
          serialNumber: input.serialNumber,
          modelId: target.modelId,
          softwareVersion: installedSoftware,
        })
        .returning({ id: devices.id });
      deviceId = row.id;
    }
    const id = await nextTicketId(tx);
    await tx.insert(tickets).values({
      id,
      customerId,
      deviceId,
      type,
      handpieceSerial: type === "handpiece" ? input.handpieceSerial : null,
      laserCounter,
      personInjured: input.personInjured,
      installedSoftware,
      errorDescription: input.errorDescription,
      createdById: user.id,
    });
    return id;
  });
}

/**
 * Gửi tin nhắn trên ticket.
 * - Nhân viên: có thể đổi trạng thái cùng lúc; ticket "Mới gửi" được trả lời → tự chuyển "Đã tiếp nhận".
 * - Khách hàng: trả lời ticket đang chờ / đề nghị đóng → "Đang xử lý"; nhắn vào ticket đã đóng → mở lại.
 */
export async function addMessage(
  input: z.output<typeof addMessageSchema>,
  user: SessionUser,
) {
  const staff = isStaff(user.role);
  await db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, input.ticketId, user);
    // Nhân viên đổi trạng thái kèm tin nhắn: nội dung tin nhắn chính là lý do đóng / mở lại.
    if (staff && input.newState)
      assertTransition({
        from: ticket.state,
        to: input.newState,
        assignee: ticket.assignedToId,
        prevAssignee: ticket.assignedToId,
        issueFixed: ticket.issueFixed,
        reason: input.body,
      });
    await tx
      .insert(ticketEntries)
      .values({
        ticketId: ticket.id,
        authorId: user.id,
        fromSupport: staff,
        kind: "message",
        body: input.body,
      });

    let next: TicketState | null = null;
    if (staff)
      next = input.newState ?? (ticket.state === "requested" ? "opened" : null);
    else if (ticket.state === "waiting" || ticket.state === "can_be_closed")
      next = "in_progress";
    else if (ticket.state === "closed") next = "opened";

    if (next) await applyState(tx, ticket, next, user);
    else
      await tx
        .update(tickets)
        .set({ updatedAt: new Date() })
        .where(eq(tickets.id, ticket.id));
  });
}

/** Nhân viên đổi trạng thái, phân công kỹ thuật viên, đánh dấu đã khắc phục. */
export async function updateTicket(
  input: z.output<typeof updateTicketSchema>,
  user: SessionUser,
) {
  if (!isStaff(user.role)) throw forbidden();
  await db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, input.ticketId, user);
    // Phân công một ticket "Mới gửi" mà không chọn trạng thái khác → coi như đã tiếp nhận.
    const target =
      input.state === "requested" &&
      input.assignedToId &&
      ticket.state === "requested"
        ? "opened"
        : input.state;
    assertTransition({
      from: ticket.state,
      to: target,
      assignee: input.assignedToId,
      prevAssignee: ticket.assignedToId,
      issueFixed: input.issueFixed,
      reason: input.reason,
    });

    if (input.assignedToId !== ticket.assignedToId) {
      let assigneeName: string | null = null;
      if (input.assignedToId) {
        const [a] = await tx
          .select({ name: users.name })
          .from(users)
          .where(
            and(
              eq(users.id, input.assignedToId),
              eq(users.isActive, true),
              inArray(users.role, ["admin", "technician"]),
            ),
          );
        if (!a)
          throw new AppError("VALIDATION", "notFound", {
            assignedToId: "notFound",
          });
        assigneeName = a.name;
      }
      await tx
        .update(tickets)
        .set({ assignedToId: input.assignedToId, updatedAt: new Date() })
        .where(eq(tickets.id, ticket.id));
      await tx
        .insert(ticketEntries)
        .values({
          ticketId: ticket.id,
          authorId: user.id,
          fromSupport: true,
          kind: "assignment",
          body: assigneeName,
        });
    }

    if (input.issueFixed !== ticket.issueFixed) {
      await tx
        .update(tickets)
        .set({ issueFixed: input.issueFixed, updatedAt: new Date() })
        .where(eq(tickets.id, ticket.id));
    }

    // Lý do đóng / mở lại → ghi thành tin nhắn (khách cũng thấy) ngay trước dòng đổi trạng thái.
    if (input.reason && target !== ticket.state)
      await tx.insert(ticketEntries).values({
        ticketId: ticket.id,
        authorId: user.id,
        fromSupport: true,
        kind: "message",
        body: input.reason,
      });
    await applyState(tx, ticket, target, user);
  });
}

/**
 * Khách hàng xác nhận đóng ticket (sự cố đã được khắc phục) khi Agena đã đề nghị đóng.
 * Nhân viên đóng ticket ở khung "Xử lý" (có kiểm tra KTV / lý do), không qua đây.
 */
export async function customerCloseTicket(ticketId: number, user: SessionUser) {
  if (isStaff(user.role)) throw forbidden();
  await db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, ticketId, user);
    if (ticket.state === "closed")
      throw new AppError("VALIDATION", "ticketClosed");
    if (ticket.state !== "can_be_closed") throw forbidden();
    await tx
      .update(tickets)
      .set({ issueFixed: true, updatedAt: new Date() })
      .where(eq(tickets.id, ticket.id));
    await applyState(tx, ticket, "closed", user);
  });
}

/** Đơn vị vận chuyển / mã vận đơn (khách gửi trả linh kiện, hoặc Agena gửi hàng) – cả hai phía đều sửa được. */
export async function updateShipping(
  input: z.output<typeof updateShippingSchema>,
  user: SessionUser,
) {
  await db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, input.ticketId, user);
    await tx
      .update(tickets)
      .set({
        shippingCompany: input.shippingCompany,
        trackingNumber: input.trackingNumber,
        updatedAt: new Date(),
      })
      .where(eq(tickets.id, ticket.id));
  });
}

type SparePartInput = z.output<typeof sparePartSchema>;

/**
 * Lưu linh kiện thay thế.
 * - Nhân viên: thêm/sửa phần gửi (mã, mô tả, số lượng, phí, S/N gửi, yêu cầu gửi trả, ghi chú).
 * - Khách hàng: chỉ xác nhận đã nhận (Đã nhận, S/N đã nhận, Ngày nhận) trên dòng có sẵn.
 */
export async function saveSparePart(input: SparePartInput, user: SessionUser) {
  const staff = isStaff(user.role);
  // Nhân viên phải nhập Mã linh kiện hoặc Mô tả → không tạo dòng linh kiện rỗng.
  if (staff && !input.partNumber && !input.description)
    throw new AppError("VALIDATION", "partIdentRequired", { description: "partIdentRequired" });
  await db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, input.ticketId, user);
    const receipt = {
      received: input.received,
      snReceived: input.snReceived,
      dateReceived: input.dateReceived,
    };
    // Phần gửi: chỉ nhân viên Agena nhập. Phần nhận: chỉ khách hàng xác nhận (nhân viên không điền thay).
    const shipping = {
      sapPart: input.sapPart,
      partNumber: input.partNumber,
      description: input.description,
      quantity: input.quantity,
      charged: input.charged,
      price: input.price,
      snShipped: input.snShipped,
      requestBack: input.requestBack,
      comment: input.comment,
    };
    if (!input.id) {
      if (!staff) throw forbidden();
      await tx.insert(spareParts).values({ ticketId: ticket.id, ...shipping });
      await touchTicket(tx, ticket.id);
      return;
    }
    const [row] = await tx
      .update(spareParts)
      .set({ ...(staff ? shipping : receipt), updatedAt: new Date() })
      .where(
        and(eq(spareParts.id, input.id), eq(spareParts.ticketId, ticket.id)),
      )
      .returning({ id: spareParts.id });
    if (!row) throw notFound();
    await touchTicket(tx, ticket.id);
  });
}

export async function deleteSparePart(
  input: { ticketId: number; id: number },
  user: SessionUser,
) {
  if (!isStaff(user.role)) throw forbidden();
  await db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, input.ticketId, user);
    await tx
      .delete(spareParts)
      .where(
        and(eq(spareParts.id, input.id), eq(spareParts.ticketId, ticket.id)),
      );
    await touchTicket(tx, ticket.id);
  });
}
