import "server-only";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, ne, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { customers, deviceModels, devices, handpieces, spareParts, ticketDocuments, ticketEntries, ticketReads, tickets, users, type TicketState, type TicketType } from "@/db/schema";
import type { Dict } from "@/i18n";
import type { SessionUser } from "@/lib/auth/session-user";
import { notFound } from "@/lib/errors/app-error";
import { isStaff } from "@/lib/rbac/role-permissions";
import { type FilterCategory, PAGE_SIZE, type StateFilter, TICKET_STATES, waitingDuration } from "./ticket-constants";
import { assertTicketAccess } from "./ticket-service";

const creator = alias(users, "creator");
const assignee = alias(users, "assignee");

/** Ticket khách hàng được thấy: nhân viên → mọi ticket; khách hàng → ticket của khách hàng mình. */
function scopeFor(user: SessionUser): SQL | undefined {
  if (isStaff(user.role)) return undefined;
  return eq(tickets.customerId, user.customerId ?? -1);
}

function stateCond(f: StateFilter): SQL | undefined {
  if (f === "all") return undefined;
  if (f === "open") return ne(tickets.state, "closed");
  return eq(tickets.state, f);
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const vnDate = (col: SQL | unknown) => sql`to_char(${col} at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY')`;

/**
 * "Thời gian chờ" (giây): từ lúc gửi ticket đến khi Agena đề nghị đóng / đóng ticket;
 * ticket còn đang xử lý thì tính đến hiện tại. Khớp với waitingDuration() phía hiển thị.
 */
const waitSeconds = sql`extract(epoch from (case when ${tickets.state} in ('can_be_closed', 'closed') then ${tickets.stateChangedAt} else now() end) - ${tickets.createdAt})`;
const waitText = sql`lpad(floor(${waitSeconds} / 86400)::text, 2, '0') || 'd' || lpad(floor(mod(${waitSeconds}, 86400) / 3600)::text, 2, '0') || 'h' || lpad(floor(mod(${waitSeconds}, 3600) / 60)::text, 2, '0') || 'm'`;

function textCond(category: FilterCategory, q: string, dict: Dict): SQL | undefined {
  const term = q.trim();
  if (!term) return undefined;
  const like = `%${escapeLike(term)}%`;
  switch (category) {
    case "ticket":
      return ilike(sql`cast(${tickets.id} as text)`, like);
    case "customer":
      return ilike(customers.name, like);
    case "custTech":
      return ilike(creator.name, like);
    case "deviceName":
      return ilike(deviceModels.name, like);
    case "serial":
      return ilike(devices.serialNumber, like);
    case "hp": {
      // Cột HP hiển thị Có/Không (ticket cho tay cầm hay không) → lọc theo chữ đó hoặc theo số serial tay cầm.
      const needle = term.toLocaleLowerCase();
      const conds: SQL[] = [ilike(tickets.handpieceSerial, like)];
      if (dict.common.yes.toLocaleLowerCase().startsWith(needle)) conds.push(eq(tickets.type, "handpiece"));
      if (dict.common.no.toLocaleLowerCase().startsWith(needle)) conds.push(eq(tickets.type, "machine"));
      return or(...conds);
    }
    case "requestDate":
      return ilike(vnDate(tickets.createdAt), like);
    case "waitingSince":
      return ilike(waitText, like);
    case "agenaTech":
      return ilike(assignee.name, like);
    case "deliveryDate":
      return ilike(sql`to_char(${devices.deliveryDate}, 'DD/MM/YYYY')`, like);
    case "errorDescription":
      return ilike(tickets.errorDescription, like);
    case "state": {
      // Lọc theo tên trạng thái hiển thị (theo ngôn ngữ đang dùng).
      const needle = term.toLocaleLowerCase();
      const matched = TICKET_STATES.filter((s) => dict.states[s].toLocaleLowerCase().includes(needle));
      return matched.length ? inArray(tickets.state, matched) : sql`false`;
    }
  }
}

export type TicketListRow = {
  id: number;
  customerName: string;
  creatorName: string;
  deviceName: string;
  hasHandpiece: boolean;
  serialNumber: string;
  type: TicketType;
  handpieceSerial: string | null;
  createdAt: Date;
  state: TicketState;
  waiting: string;
  assigneeName: string | null;
  deliveryDate: string | null;
  errorDescription: string;
  personInjured: boolean;
};

export async function listTickets(
  user: SessionUser,
  opts: { category: FilterCategory; q: string; state: StateFilter; page: number },
  dict: Dict,
): Promise<{ rows: TicketListRow[]; total: number; page: number; pages: number }> {
  const where = and(scopeFor(user), stateCond(opts.state), textCond(opts.category, opts.q, dict));
  const base = () =>
    db
      .select()
      .from(tickets)
      .innerJoin(devices, eq(devices.id, tickets.deviceId))
      .innerJoin(deviceModels, eq(deviceModels.id, devices.modelId))
      .innerJoin(customers, eq(customers.id, tickets.customerId))
      .innerJoin(creator, eq(creator.id, tickets.createdById))
      .leftJoin(assignee, eq(assignee.id, tickets.assignedToId));

  const [{ total }] = await db
    .select({ total: count() })
    .from(tickets)
    .innerJoin(devices, eq(devices.id, tickets.deviceId))
    .innerJoin(deviceModels, eq(deviceModels.id, devices.modelId))
    .innerJoin(customers, eq(customers.id, tickets.customerId))
    .innerJoin(creator, eq(creator.id, tickets.createdById))
    .leftJoin(assignee, eq(assignee.id, tickets.assignedToId))
    .where(where);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, opts.page), pages);

  const rows = await base()
    .where(where)
    .orderBy(desc(tickets.id))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  return {
    total,
    page,
    pages,
    rows: rows.map((r) => ({
      id: r.tickets.id,
      customerName: r.customers.name,
      creatorName: r.creator.name,
      deviceName: r.device_models.name,
      hasHandpiece: r.device_models.hasHandpiece,
      serialNumber: r.devices.serialNumber,
      type: r.tickets.type,
      handpieceSerial: r.tickets.handpieceSerial,
      createdAt: r.tickets.createdAt,
      state: r.tickets.state,
      waiting: waitingDuration(r.tickets),
      assigneeName: r.assignee?.name ?? null,
      deliveryDate: r.devices.deliveryDate,
      errorDescription: r.tickets.errorDescription,
      personInjured: r.tickets.personInjured,
    })),
  };
}

export async function getTicketDetail(user: SessionUser, ticketId: number) {
  const [r] = await db
    .select()
    .from(tickets)
    .innerJoin(devices, eq(devices.id, tickets.deviceId))
    .innerJoin(deviceModels, eq(deviceModels.id, devices.modelId))
    .innerJoin(customers, eq(customers.id, tickets.customerId))
    .innerJoin(creator, eq(creator.id, tickets.createdById))
    .leftJoin(assignee, eq(assignee.id, tickets.assignedToId))
    .where(eq(tickets.id, ticketId));
  if (!r) throw notFound();
  assertTicketAccess(user, r.tickets);

  const entries = await db
    .select({
      id: ticketEntries.id,
      kind: ticketEntries.kind,
      body: ticketEntries.body,
      fromState: ticketEntries.fromState,
      toState: ticketEntries.toState,
      fromSupport: ticketEntries.fromSupport,
      createdAt: ticketEntries.createdAt,
      authorId: ticketEntries.authorId,
      authorName: users.name,
    })
    .from(ticketEntries)
    .innerJoin(users, eq(users.id, ticketEntries.authorId))
    .where(eq(ticketEntries.ticketId, ticketId))
    .orderBy(asc(ticketEntries.createdAt), asc(ticketEntries.id));

  const [documents, parts] = await Promise.all([
    db
      .select({
        id: ticketDocuments.id,
        fileName: ticketDocuments.fileName,
        category: ticketDocuments.category,
        mime: ticketDocuments.mime,
        size: ticketDocuments.size,
        createdAt: ticketDocuments.createdAt,
        uploadedById: ticketDocuments.uploadedById,
        uploaderName: users.name,
      })
      .from(ticketDocuments)
      .innerJoin(users, eq(users.id, ticketDocuments.uploadedById))
      .where(eq(ticketDocuments.ticketId, ticketId))
      .orderBy(asc(ticketDocuments.createdAt), asc(ticketDocuments.id)),
    db.select().from(spareParts).where(eq(spareParts.ticketId, ticketId)).orderBy(asc(spareParts.id)),
  ]);

  return {
    ticket: r.tickets,
    documents,
    spareParts: parts,
    device: r.devices,
    model: r.device_models,
    customer: r.customers,
    creatorName: r.creator.name,
    creatorFromSupport: isStaff(r.creator.role),
    assignee: r.assignee ? { id: r.assignee.id, name: r.assignee.name } : null,
    entries,
  };
}

export type TicketDetail = Awaited<ReturnType<typeof getTicketDetail>>;

/** Nhân viên Agena đang hoạt động – để chọn phân công. */
export async function listAssignableStaff() {
  return db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.isActive, true), inArray(users.role, ["admin", "technician"])))
    .orderBy(asc(users.name));
}

/** Máy chọn được khi tạo ticket (kèm danh sách tay cầm & phiên bản phần mềm để gợi ý). */
export async function listSelectableDevices(user: SessionUser) {
  const staff = isStaff(user.role);
  const rows = await db
    .select({
      id: devices.id,
      serialNumber: devices.serialNumber,
      deviceName: deviceModels.name,
      hasHandpiece: deviceModels.hasHandpiece,
      hasLaserCounter: deviceModels.hasLaserCounter,
      hasSoftwareVersion: deviceModels.hasSoftwareVersion,
      softwareVersion: devices.softwareVersion,
      customerName: customers.name,
    })
    .from(devices)
    .innerJoin(customers, eq(customers.id, devices.customerId))
    .innerJoin(deviceModels, eq(deviceModels.id, devices.modelId))
    .where(
      and(
        eq(devices.isActive, true),
        eq(customers.isActive, true),
        staff ? undefined : eq(devices.customerId, user.customerId ?? -1),
      ),
    )
    .orderBy(asc(devices.serialNumber));
  const hps = rows.length
    ? await db
        .select({ deviceId: handpieces.deviceId, serialNumber: handpieces.serialNumber, name: handpieces.name })
        .from(handpieces)
        .where(inArray(handpieces.deviceId, rows.map((r) => r.id)))
        .orderBy(asc(handpieces.serialNumber))
    : [];
  return rows.map((r) => ({
    ...r,
    customerName: staff ? r.customerName : null,
    handpieces: hps.filter((h) => h.deviceId === r.id).map((h) => ({ serialNumber: h.serialNumber, name: h.name })),
  }));
}

export type SelectableDevice = Awaited<ReturnType<typeof listSelectableDevices>>[number];

async function countTickets(where: SQL | undefined) {
  const [{ n }] = await db.select({ n: count() }).from(tickets).where(where);
  return n;
}

/**
 * Ticket có phản hồi mới (từ phía còn lại) kể từ lần đăng nhập trước
 * và người dùng chưa mở ticket đó ra xem sau khi phản hồi được gửi.
 */
async function newInputsSince(user: SessionUser, fromSupport: boolean) {
  const since = user.previousLoginAt ?? new Date(0);
  const conds = [
    eq(ticketEntries.fromSupport, fromSupport),
    gt(ticketEntries.createdAt, since),
    or(isNull(ticketReads.readAt), gt(ticketEntries.createdAt, ticketReads.readAt)),
    scopeFor(user),
  ];
  // Nhân viên chỉ cần biết tin nhắn của khách; khách thấy cả tin nhắn lẫn đổi trạng thái của Agena.
  if (!fromSupport) conds.push(eq(ticketEntries.kind, "message"));
  const rows = await db
    .select({ ticketId: tickets.id, deviceName: deviceModels.name, n: count() })
    .from(ticketEntries)
    .innerJoin(tickets, eq(tickets.id, ticketEntries.ticketId))
    .innerJoin(devices, eq(devices.id, tickets.deviceId))
    .innerJoin(deviceModels, eq(deviceModels.id, devices.modelId))
    .leftJoin(ticketReads, and(eq(ticketReads.ticketId, tickets.id), eq(ticketReads.userId, user.id)))
    .where(and(...conds))
    .groupBy(tickets.id, deviceModels.name)
    .orderBy(desc(tickets.id))
    .limit(30);
  return { total: rows.reduce((s, r) => s + r.n, 0), tickets: rows };
}

export async function getHomeStats(user: SessionUser) {
  const scope = scopeFor(user);
  if (!isStaff(user.role)) {
    const [open, waiting, inputs] = await Promise.all([
      countTickets(and(scope, ne(tickets.state, "closed"))),
      countTickets(and(scope, eq(tickets.state, "waiting"))),
      newInputsSince(user, true),
    ]);
    return { kind: "customer" as const, open, waiting, inputs };
  }
  const [open, requested, mine, waiting, inputs] = await Promise.all([
    countTickets(ne(tickets.state, "closed")),
    countTickets(eq(tickets.state, "requested")),
    countTickets(and(ne(tickets.state, "closed"), eq(tickets.assignedToId, user.id))),
    countTickets(eq(tickets.state, "waiting")),
    newInputsSince(user, false),
  ]);
  return { kind: "staff" as const, open, requested, mine, waiting, inputs };
}
