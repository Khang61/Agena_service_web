import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { DOCUMENT_CATEGORIES, TICKET_ENTRY_KINDS, TICKET_STATE_VALUES, TICKET_TYPE_VALUES } from "../enums";
import { users } from "./auth";

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
};

/** Khách hàng của Agena (phòng khám, spa, bệnh viện…). Một khách hàng có nhiều tài khoản đăng nhập. */
export const customers = pgTable(
  "customers",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    contactPerson: text(),
    phone: text(),
    email: text(),
    address: text(),
    notes: text(),
    isActive: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [index("customers_name_idx").on(t.name)],
);

/**
 * Dòng máy (Dermablate Laser, Dermalux Flex MD…) do Admin quản lý.
 * Các cờ quyết định ô nào hiện khi tạo ticket / khai báo máy.
 */
export const deviceModels = pgTable("device_models", {
  id: serial().primaryKey(),
  name: text().notNull().unique(),
  /** Có tay cầm (handpiece): cho chọn loại ticket Máy/Tay cầm, khai báo serial tay cầm. */
  hasHandpiece: boolean().notNull().default(false),
  /** Có bộ đếm laser: ô "Bộ đếm laser" hiện và bắt buộc khi tạo ticket. */
  hasLaserCounter: boolean().notNull().default(false),
  /** Có phiên bản phần mềm: ô "Phiên bản phần mềm" hiện và bắt buộc khi tạo ticket. */
  hasSoftwareVersion: boolean().notNull().default(true),
  isActive: boolean().notNull().default(true),
  ...timestamps,
});

/** Máy đã giao cho khách hàng. */
export const devices = pgTable(
  "devices",
  {
    id: serial().primaryKey(),
    customerId: integer()
      .notNull()
      .references(() => customers.id),
    serialNumber: text().notNull(),
    modelId: integer()
      .notNull()
      .references(() => deviceModels.id),
    deliveryDate: date(),
    softwareVersion: text(),
    notes: text(),
    isActive: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("devices_serial_number_uq").on(t.serialNumber),
    index("devices_customer_idx").on(t.customerId),
    index("devices_model_idx").on(t.modelId),
  ],
);

/** Tay cầm (handpiece) đi kèm máy. */
export const handpieces = pgTable(
  "handpieces",
  {
    id: serial().primaryKey(),
    deviceId: integer()
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    serialNumber: text().notNull(),
    name: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("handpieces_device_serial_uq").on(t.deviceId, t.serialNumber)],
);

/**
 * requested – khách vừa gửi · opened – Agena đã tiếp nhận · in_progress – đang xử lý
 * waiting – chờ khách cung cấp thông tin/thao tác · can_be_closed – Agena đề nghị đóng · closed – đã đóng
 */
export const ticketState = pgEnum("ticket_state", TICKET_STATE_VALUES);

export const ticketType = pgEnum("ticket_type", TICKET_TYPE_VALUES);

export const tickets = pgTable(
  "tickets",
  {
    /** Số ticket = YY × 10000 + số thứ tự trong năm (vd 250163 = ticket thứ 163 của năm 2025). */
    id: integer().primaryKey(),
    customerId: integer()
      .notNull()
      .references(() => customers.id),
    deviceId: integer()
      .notNull()
      .references(() => devices.id),
    type: ticketType().notNull().default("machine"),
    handpieceSerial: text(),
    laserCounter: text(),
    personInjured: boolean().notNull().default(false),
    installedSoftware: text(),
    errorDescription: text().notNull(),
    state: ticketState().notNull().default("requested"),
    /** Thời điểm đổi sang trạng thái hiện tại → tính cột "Thời gian chờ". */
    stateChangedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    issueFixed: boolean().notNull().default(false),
    shippingCompany: text(),
    trackingNumber: text(),
    createdById: text()
      .notNull()
      .references(() => users.id),
    assignedToId: text().references((): AnyPgColumn => users.id),
    closedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("tickets_customer_idx").on(t.customerId),
    index("tickets_device_idx").on(t.deviceId),
    index("tickets_state_idx").on(t.state),
    index("tickets_assigned_idx").on(t.assignedToId),
  ],
);

export const ticketEntryKind = pgEnum("ticket_entry_kind", TICKET_ENTRY_KINDS);

/** Dòng thời gian của ticket: tin nhắn qua lại (Dialog) + lịch sử đổi trạng thái / phân công. */
export const ticketEntries = pgTable(
  "ticket_entries",
  {
    id: serial().primaryKey(),
    ticketId: integer()
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    authorId: text()
      .notNull()
      .references(() => users.id),
    /** true = do nhân viên Agena viết; false = do khách hàng viết. */
    fromSupport: boolean().notNull(),
    kind: ticketEntryKind().notNull().default("message"),
    body: text(),
    fromState: ticketState(),
    toState: ticketState(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ticket_entries_ticket_idx").on(t.ticketId, t.createdAt), index("ticket_entries_created_idx").on(t.createdAt)],
);

export const documentCategory = pgEnum("document_category", DOCUMENT_CATEGORIES);

/** Tài liệu đính kèm ticket (ảnh lỗi, biên bản, hóa đơn…). File lưu ngoài thư mục public. */
export const ticketDocuments = pgTable(
  "ticket_documents",
  {
    id: serial().primaryKey(),
    ticketId: integer()
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    fileName: text().notNull(),
    storedPath: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    category: documentCategory().notNull().default("other"),
    uploadedById: text()
      .notNull()
      .references(() => users.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ticket_documents_ticket_idx").on(t.ticketId)],
);

/** Linh kiện thay thế gửi cho ticket. */
export const spareParts = pgTable(
  "spare_parts",
  {
    id: serial().primaryKey(),
    ticketId: integer()
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    sapPart: text(),
    partNumber: text(),
    description: text(),
    quantity: integer().notNull().default(1),
    charged: boolean().notNull().default(false),
    price: numeric({ precision: 14, scale: 2 }),
    snShipped: text(),
    /** Agena yêu cầu khách gửi trả linh kiện cũ. */
    requestBack: boolean().notNull().default(false),
    /** Khách đã nhận được linh kiện. */
    received: boolean().notNull().default(false),
    snReceived: text(),
    dateReceived: date(),
    comment: text(),
    ...timestamps,
  },
  (t) => [index("spare_parts_ticket_idx").on(t.ticketId)],
);

/**
 * Lần gửi email thông báo gần nhất cho từng (ticket, địa chỉ email).
 * Dùng để gom email: mỗi người chỉ nhận tối đa 1 email / ticket trong một khoảng thời gian.
 */
export const emailNotifications = pgTable(
  "email_notifications",
  {
    ticketId: integer()
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    /** Địa chỉ email viết thường. */
    email: text().notNull(),
    sentAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ticketId, t.email] })],
);

/**
 * Lần gần nhất từng người dùng mở xem một ticket.
 * Tin nhắn mới trước thời điểm này coi như đã đọc → không còn hiện ở trang chủ.
 */
export const ticketReads = pgTable(
  "ticket_reads",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ticketId: integer()
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    readAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ticketId] })],
);

export type { DocumentCategory, TicketEntryKind, TicketState, TicketType } from "../enums";
