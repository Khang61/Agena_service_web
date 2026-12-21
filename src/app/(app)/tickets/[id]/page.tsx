import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FormRow } from "@/components/form/form-row";
import { Panel } from "@/components/panel";
import { fmt } from "@/i18n";
import { getDict } from "@/i18n/server";
import { getSessionUser, requireUser } from "@/lib/auth/get-session";
import type { SessionUser } from "@/lib/auth/session-user";
import { AppError } from "@/lib/errors/app-error";
import { formatDate } from "@/lib/format";
import { isStaff } from "@/lib/rbac/role-permissions";
import { CustomerCloseButton } from "@/features/tickets/components/customer-close-button";
import { DocumentsTable } from "@/features/tickets/components/documents-table";
import { MessageThread } from "@/features/tickets/components/message-thread";
import { MarkTicketRead } from "@/features/tickets/components/mark-ticket-read";
import { NewMessageComposer } from "@/features/tickets/components/new-message-composer";
import { ReadCheck, ReadField } from "@/features/tickets/components/read-field";
import { ShippingForm } from "@/features/tickets/components/shipping-form";
import { SparePartsTable } from "@/features/tickets/components/spare-parts-table";
import { StaffControls } from "@/features/tickets/components/staff-controls";
import { UploadDocumentsButton } from "@/features/tickets/components/upload-documents-button";
import { getTicketDetail, listAssignableStaff } from "@/features/tickets/ticket-queries";

/** Đọc chi tiết 1 lần cho cả tiêu đề tab lẫn nội dung trang (cùng 1 request). null = không có / không được xem. */
const findDetail = cache(async (user: SessionUser, id: number) => {
  if (!Number.isInteger(id) || id <= 0) return null;
  try {
    return await getTicketDetail(user, id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") return null;
    throw err;
  }
});

export async function generateMetadata({ params }: PageProps<"/tickets/[id]">): Promise<Metadata> {
  const [{ id }, t, user] = await Promise.all([params, getDict(), getSessionUser()]);
  const found = user ? await findDetail(user, Number(id)) : null;
  // Ticket không tồn tại / của khách khác → cùng tiêu đề với trang 404.
  return { title: found ? fmt(t.ticket.panel, { id }) : t.notFound.title };
}

async function loadDetail(user: SessionUser, id: number) {
  const d = await findDetail(user, id);
  if (!d) notFound();
  return d;
}

export default async function TicketDetailPage({ params }: PageProps<"/tickets/[id]">) {
  const [user, t, { id: rawId }] = await Promise.all([requireUser(), getDict(), params]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const staff = isStaff(user.role);
  const [d, assignable] = await Promise.all([loadDetail(user, id), staff ? listAssignableStaff() : Promise.resolve([])]);
  const { ticket, device, model, customer } = d;
  const tk = t.ticket;

  return (
    <div className="flex flex-col gap-5">
      <MarkTicketRead ticketId={ticket.id} entryCount={d.entries.length} />
      {!staff && ticket.state === "can_be_closed" && <CustomerCloseButton ticketId={ticket.id} />}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        {/* Cột trái: thông tin ticket */}
        <div className="flex flex-col gap-5">
          {/* Giữ đúng các ô như trang "Ticket Details" của cổng dịch vụ gốc. */}
          <Panel title={tk.infoPanel}>
            <div className="flex flex-col gap-3.5">
              <FormRow label={tk.ticketId}>
                <ReadField>{ticket.id}</ReadField>
              </FormRow>
              <FormRow label={tk.requestDate}>
                <ReadField>{formatDate(ticket.createdAt)}</ReadField>
              </FormRow>
              {/* Nhân viên: biết ngay ticket của ai, gọi cho ai (khách tự biết nên không hiện). */}
              {staff && (
                <>
                  <FormRow label={tk.customer}>
                    <ReadField>{customer.name}</ReadField>
                  </FormRow>
                  <FormRow label={t.customers.contactPerson}>
                    <ReadField>{customer.contactPerson ?? ""}</ReadField>
                  </FormRow>
                  <FormRow label={t.customers.phone}>
                    <ReadField>
                      {customer.phone ? (
                        <a className="text-primary hover:underline" href={`tel:${customer.phone.replace(/\s/g, "")}`}>
                          {customer.phone}
                        </a>
                      ) : (
                        ""
                      )}
                    </ReadField>
                  </FormRow>
                  <FormRow label={tk.createdBy}>
                    <ReadField>{d.creatorName}</ReadField>
                  </FormRow>
                </>
              )}
              <FormRow label={tk.deviceName}>
                <ReadField>{model.name}</ReadField>
              </FormRow>
              <FormRow label={tk.deviceSerial}>
                <ReadField>{device.serialNumber}</ReadField>
              </FormRow>
              {/* Dòng máy không có tay cầm (vd Dermalux) → bỏ 2 ô HP. */}
              {model.hasHandpiece && (
                <>
                  <FormRow label="">
                    <ReadCheck checked={ticket.type === "handpiece"} label={tk.hp} />
                  </FormRow>
                  <FormRow label={tk.hpSerial}>
                    <ReadField>{ticket.handpieceSerial ?? ""}</ReadField>
                  </FormRow>
                </>
              )}
              {/* Ô nhập lúc tạo ticket, tùy dòng máy. */}
              {(model.hasLaserCounter || ticket.laserCounter) && (
                <FormRow label={tk.laserCounter}>
                  <ReadField>{ticket.laserCounter ?? ""}</ReadField>
                </FormRow>
              )}
              {(model.hasSoftwareVersion || ticket.installedSoftware) && (
                <FormRow label={tk.installedSoftware}>
                  <ReadField>{ticket.installedSoftware ?? ""}</ReadField>
                </FormRow>
              )}
              <FormRow label={tk.stateOfTicket}>
                <ReadField>{t.states[ticket.state]}</ReadField>
              </FormRow>
              <FormRow label={tk.deliveryDate}>
                <ReadField>{formatDate(device.deliveryDate)}</ReadField>
              </FormRow>
              <FormRow label="">
                <div className="flex flex-col gap-3">
                  {/* Nhân viên đã có ô sửa được ở khung "Xử lý" → không lặp lại ở đây. */}
                  {!staff && <ReadCheck checked={ticket.issueFixed} label={tk.issueFixed} />}
                  <ReadCheck checked={ticket.personInjured} label={tk.injuredWarning} />
                </div>
              </FormRow>
            </div>
          </Panel>

          {staff && (
            <Panel title={tk.staffPanel} className="border-primary/30">
              <StaffControls
                key={`${ticket.state}-${ticket.assignedToId}-${ticket.issueFixed}`}
                ticketId={ticket.id}
                state={ticket.state}
                assignedToId={ticket.assignedToId}
                issueFixed={ticket.issueFixed}
                staff={assignable}
              />
            </Panel>
          )}
        </div>

        {/* Cột phải: mô tả lỗi + trao đổi */}
        <div className="flex flex-col gap-5">
          <Panel title={t.newTicket.errorDescription} bodyClassName="p-0">
            <div className="max-h-56 overflow-y-auto px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words md:px-5">{ticket.errorDescription}</div>
          </Panel>
          <Panel title={tk.dialogPanel}>
            <MessageThread entries={d.entries} t={t} />
            <div className="mt-3">
              <NewMessageComposer ticketId={ticket.id} />
            </div>
          </Panel>
        </div>
      </div>

      <Panel title={tk.documentsPanel} actions={<UploadDocumentsButton ticketId={ticket.id} size="sm" />}>
        <DocumentsTable
          ticketId={ticket.id}
          currentUserId={user.id}
          staff={staff}
          docs={d.documents.map((x) => ({ ...x, createdAt: x.createdAt.toISOString() }))}
        />
      </Panel>

      <Panel title={tk.sparePanel}>
        <SparePartsTable ticketId={ticket.id} staff={staff} parts={d.spareParts} />
      </Panel>

      <div className="max-w-md">
        <ShippingForm
          key={`${ticket.shippingCompany}-${ticket.trackingNumber}`}
          ticketId={ticket.id}
          shippingCompany={ticket.shippingCompany}
          trackingNumber={ticket.trackingNumber}
        />
      </div>
    </div>
  );
}
