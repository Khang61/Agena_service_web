import type { Metadata } from "next";
import { getDict } from "@/i18n/server";
import { requirePagePermission } from "@/lib/auth/get-session";
import { isStaff } from "@/lib/rbac/role-permissions";
import { listCustomerOptions } from "@/features/customers/customer-service";
import { NewTicketForm } from "@/features/tickets/components/new-ticket-form";
import { listSelectableDevices } from "@/features/tickets/ticket-queries";
import { listDeviceModels } from "@/features/device-models/model-service";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).newTicket.panel };
}

export default async function NewTicketPage({ searchParams }: PageProps<"/tickets/new">) {
  const user = await requirePagePermission("ticket.create");
  const staff = isStaff(user.role);
  const { serial } = await searchParams;
  const [devices, customers, models] = await Promise.all([
    listSelectableDevices(user),
    // Nhân viên nhập serial chưa đăng ký thì phải chọn khách hàng sở hữu máy.
    staff ? listCustomerOptions().then((list) => list.filter((c) => c.isActive)) : Promise.resolve(null),
    // Máy mới chỉ được gán dòng máy đang dùng.
    listDeviceModels().then((list) => list.filter((m) => m.isActive)),
  ]);
  return <NewTicketForm devices={devices} customers={customers} models={models} initialSerial={typeof serial === "string" ? serial : undefined} />;
}
