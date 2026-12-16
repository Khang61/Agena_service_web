import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

export type MailMessage = { to: string; subject: string; text: string; html?: string };

const globalForMail = globalThis as unknown as { mailTransport?: { key: string; transport: Transporter | null } };

/** Cấu hình SMTP lấy từ biến môi trường; thiếu SMTP_HOST → không gửi (chỉ ghi log). */
function getTransport(): Transporter | null {
  // Tạo lại khi cấu hình đổi (pnpm dev tự nạp lại .env mà không khởi động lại tiến trình).
  const key = ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS"].map((k) => process.env[k] ?? "").join("\n");
  if (globalForMail.mailTransport?.key === key) return globalForMail.mailTransport.transport;
  const host = process.env.SMTP_HOST?.trim();
  let transport: Transporter | null = null;
  if (host) {
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER?.trim();
    transport = nodemailer.createTransport({
      host,
      port,
      // 465 = SMTPS (TLS ngay từ đầu); 587/25 = STARTTLS nếu máy chủ hỗ trợ.
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
      auth: user ? { user, pass: process.env.SMTP_PASS ?? "" } : undefined,
    });
  }
  globalForMail.mailTransport?.transport?.close();
  globalForMail.mailTransport = { key, transport };
  return transport;
}

export function mailFrom(): string {
  return process.env.MAIL_FROM?.trim() || process.env.SMTP_USER?.trim() || "no-reply@localhost";
}

/**
 * Gửi từng email riêng (người nhận không thấy địa chỉ của nhau). Lỗi gửi chỉ ghi log, không ném ra ngoài.
 * Trả về true/false theo từng email: đã gửi thành công hay chưa.
 */
export async function sendMails(messages: MailMessage[]): Promise<boolean[]> {
  if (!messages.length) return [];
  const transport = getTransport();
  if (!transport) {
    for (const m of messages) console.info(`[mail] SMTP chưa cấu hình, bỏ qua email tới ${m.to}: ${m.subject}`);
    return messages.map(() => false);
  }
  const from = mailFrom();
  const results = await Promise.allSettled(messages.map((m) => transport.sendMail({ from, ...m })));
  return results.map((r, i) => {
    if (r.status === "rejected") console.error(`[mail] Gửi email tới ${messages[i].to} thất bại:`, r.reason);
    return r.status === "fulfilled";
  });
}
