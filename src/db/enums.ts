// Danh sách giá trị enum thuần (không phụ thuộc drizzle) → dùng được cả ở component phía trình duyệt.
export const USER_ROLES = ["admin", "technician", "customer"] as const;
export const TICKET_STATE_VALUES = ["requested", "opened", "in_progress", "waiting", "can_be_closed", "closed"] as const;
export const TICKET_TYPE_VALUES = ["machine", "handpiece"] as const;
export const TICKET_ENTRY_KINDS = ["message", "state_change", "assignment"] as const;
export const DOCUMENT_CATEGORIES = ["photo", "service_report", "invoice", "other"] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type TicketState = (typeof TICKET_STATE_VALUES)[number];
export type TicketType = (typeof TICKET_TYPE_VALUES)[number];
export type TicketEntryKind = (typeof TICKET_ENTRY_KINDS)[number];
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
