import "server-only";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  customers,
  devices,
  emailNotifications,
  tickets,
  users,
} from "@/db/schema";
import { DEFAULT_LANG, fmt, getDictFor, isLang, type Lang } from "@/i18n";
import { realEmail } from "@/lib/auth/username";
import type { SessionUser } from "@/lib/auth/session-user";
import { sendMails, type MailMessage } from "@/lib/mail/mailer";
import { isStaff } from "@/lib/rbac/role-permissions";

type Recipient = { email: string; lang: Lang; staff: boolean };

const toRecipients = (
  rows: { email: string | null; language: string | null }[],
  staff: boolean,
): Recipient[] =>
  rows.flatMap((r) => {
    const email = realEmail(r.email)?.trim();
    return email
      ? [{ email, lang: isLang(r.language) ? r.language : DEFAULT_LANG, staff }]
      : [];
  });

/**
 * Người nhận email khi có tin nhắn mới:
 * - Agena nhắn → các tài khoản khách hàng (còn hoạt động, có email) của khách hàng sở hữu ticket;
 *   không tài khoản nào có email → email liên hệ của khách hàng (ngôn ngữ mặc định).
 * - Khách hàng nhắn → KTV phụ trách; chưa phân công / KTV chưa có email → toàn bộ Quản trị + KTV có email.
 * Không gửi cho chính người viết tin.
 */
async function recipientsFor(
  ticket: {
    customerId: number;
    customerEmail: string | null;
    assignedToId: string | null;
  },
  author: SessionUser,
) {
  const base = and(eq(users.isActive, true), ne(users.id, author.id));
  const cols = { email: users.email, language: users.language };
  let list: Recipient[];
  if (isStaff(author.role)) {
    list = toRecipients(
      await db
        .select(cols)
        .from(users)
        .where(
          and(
            base,
            eq(users.role, "customer"),
            eq(users.customerId, ticket.customerId),
          ),
        ),
      false,
    );
    if (!list.length)
      list = toRecipients(
        [{ email: ticket.customerEmail, language: null }],
        false,
      );
  } else {
    list = ticket.assignedToId
      ? toRecipients(
          await db
            .select(cols)
            .from(users)
            .where(and(base, eq(users.id, ticket.assignedToId))),
          true,
        )
      : [];
    if (!list.length)
      list = toRecipients(
        await db
          .select(cols)
          .from(users)
          .where(and(base, inArray(users.role, ["admin", "technician"]))),
        true,
      );
  }
  const unique = new Map<string, Recipient>();
  for (const r of list)
    if (!unique.has(r.email.toLowerCase()))
      unique.set(r.email.toLowerCase(), r);
  return [...unique.values()];
}

/** Email dạng chữ thường, theo mẫu thông báo "Pending feedback" và ngôn ngữ người nhận dùng trên web. */
function buildMessage(
  to: Recipient,
  ticket: { id: number; serialNumber: string },
): MailMessage {
  const e = getDictFor(to.lang).email;
  const text = [
    e.greeting,
    "",
    `${e.body} ${to.staff ? e.fixedHintStaff : e.fixedHintCustomer}`,
    "",
    e.regards,
    "",
    e.signature,
  ].join("\n");
  return {
    to: to.email,
    subject: fmt(e.subject, { id: ticket.id, serial: ticket.serialNumber }),
    text,
  };
}

/** Mỗi người nhận tối đa 1 email cho cùng một ticket trong khoảng này (gom email, tránh spam & tiết kiệm hạn mức Gmail). */
const THROTTLE_MINUTES = 15;

/**
 * Giữ "quyền gửi" cho (ticket, email): được nếu chưa gửi lần nào hoặc lần gửi trước đã quá THROTTLE_MINUTES.
 * Một câu lệnh duy nhất → 2 tin nhắn đến cùng lúc cũng không gửi trùng.
 */
async function claimSlot(ticketId: number, email: string): Promise<boolean> {
  const rows = await db
    .insert(emailNotifications)
    .values({ ticketId, email })
    .onConflictDoUpdate({
      target: [emailNotifications.ticketId, emailNotifications.email],
      set: { sentAt: sql`now()` },
      setWhere: sql`${emailNotifications.sentAt} <= now() - make_interval(mins => ${THROTTLE_MINUTES})`,
    })
    .returning({ email: emailNotifications.email });
  return rows.length > 0;
}

/** Gửi thất bại → trả lại quyền gửi để tin nhắn sau còn được báo. */
async function releaseSlot(ticketId: number, email: string) {
  await db
    .delete(emailNotifications)
    .where(
      and(
        eq(emailNotifications.ticketId, ticketId),
        eq(emailNotifications.email, email),
      ),
    );
}

/** Báo qua email có hành động cần thực hiện. Chạy sau khi phản hồi đã trả cho người dùng. */
export async function notifyNewMessage(
  ticketId: number,
  author: SessionUser,
): Promise<void> {
  try {
    const [ticket] = await db
      .select({
        id: tickets.id,
        customerId: tickets.customerId,
        assignedToId: tickets.assignedToId,
        customerEmail: customers.email,
        serialNumber: devices.serialNumber,
      })
      .from(tickets)
      .innerJoin(customers, eq(customers.id, tickets.customerId))
      .innerJoin(devices, eq(devices.id, tickets.deviceId))
      .where(eq(tickets.id, ticketId));
    if (!ticket) return;

    const recipients = await recipientsFor(ticket, author);
    // Bỏ qua người đã được báo về ticket này trong THROTTLE_MINUTES phút gần đây.
    const to: Recipient[] = [];
    for (const r of recipients)
      if (await claimSlot(ticket.id, r.email.toLowerCase())) to.push(r);
    if (!to.length) return;
    const sent = await sendMails(to.map((r) => buildMessage(r, ticket)));
    await Promise.all(
      to.map((r, i) =>
        sent[i] ? null : releaseSlot(ticket.id, r.email.toLowerCase()),
      ),
    );
  } catch (err) {
    // Thông báo email không được làm hỏng thao tác gửi tin nhắn.
    console.error(
      `[mail] Không gửi được thông báo cho ticket #${ticketId}:`,
      err,
    );
  }
}
