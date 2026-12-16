import type { Metadata } from "next";
import { ActiveBadge, DataTable, Td } from "@/components/data-table";
import { Panel } from "@/components/panel";
import { SearchBox } from "@/components/search-box";
import { getDict } from "@/i18n/server";
import { requirePagePermission } from "@/lib/auth/get-session";
import { formatDate } from "@/lib/format";
import { listCustomerOptions } from "@/features/customers/customer-service";
import { CustomerFilter } from "@/features/devices/components/customer-filter";
import { DeviceDialog } from "@/features/devices/components/device-dialog";
import { listDevices } from "@/features/devices/device-service";
import { ModelDialog } from "@/features/device-models/components/model-dialog";
import { listDeviceModelsWithUsage } from "@/features/device-models/model-service";
import { can } from "@/lib/rbac/role-permissions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).devices.panel };
}

export default async function DevicesPage({
  searchParams,
}: PageProps<"/admin/devices">) {
  const user = await requirePagePermission("device.manage");
  const manageModels = can(user.role, "model.manage");
  const [t, sp] = await Promise.all([getDict(), searchParams]);
  const q = typeof sp.q === "string" ? sp.q : "";
  const customerId =
    typeof sp.customer === "string" && /^\d+$/.test(sp.customer)
      ? Number(sp.customer)
      : null;
  const [rows, customers, models] = await Promise.all([
    listDevices({ q, customerId }),
    listCustomerOptions(),
    listDeviceModelsWithUsage(),
  ]);
  const c = t.devices;
  const m = t.models;
  const yesNo = (v: boolean) => (v ? t.common.yes : t.common.no);

  return (
    <div className="flex flex-col gap-5">
      <Panel
        title={c.panel}
        actions={
          <DeviceDialog
            customers={customers}
            models={models}
            defaultCustomerId={customerId}
          />
        }
      >
        <div className="mb-4 flex flex-wrap gap-3">
          <CustomerFilter
            value={customerId}
            customers={customers}
            allLabel={c.allCustomers}
          />
          <SearchBox placeholder={c.searchPlaceholder} initial={q} />
        </div>
        <DataTable
          headers={[
            c.serial,
            c.deviceName,
            c.customer,
            c.deliveryDate,
            c.softwareVersion,
            c.handpieces,
            t.common.status,
            "",
          ]}
          empty={rows.length === 0 ? t.common.noData : undefined}
          minWidth={1000}
        >
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-muted/40">
              <Td className="font-medium whitespace-nowrap">
                {r.serialNumber}
              </Td>
              <Td>{r.modelName}</Td>
              <Td>{r.customerName}</Td>
              <Td className="whitespace-nowrap">
                {formatDate(r.deliveryDate)}
              </Td>
              <Td>{r.softwareVersion}</Td>
              <Td className="text-xs">
                {r.handpieces.map((h) => (
                  <div key={h.serialNumber}>
                    {h.serialNumber}
                    {h.name ? (
                      <span className="text-muted-foreground"> – {h.name}</span>
                    ) : null}
                  </div>
                ))}
              </Td>
              <Td>
                <ActiveBadge active={r.isActive} labels={t.common} />
              </Td>
              <Td className="w-10">
                <DeviceDialog
                  customers={customers}
                  models={models}
                  initial={{
                    id: r.id,
                    customerId: String(r.customerId),
                    serialNumber: r.serialNumber,
                    modelId: String(r.modelId),
                    deliveryDate: r.deliveryDate ?? "",
                    softwareVersion: r.softwareVersion ?? "",
                    notes: r.notes ?? "",
                    isActive: r.isActive,
                    handpieces: r.handpieces.map((h) => ({
                      serialNumber: h.serialNumber,
                      name: h.name ?? "",
                    })),
                  }}
                />
              </Td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      {manageModels && (
        <Panel title={m.panel} actions={<ModelDialog />}>
          <DataTable
            headers={[
              m.name,
              m.hasHandpiece,
              m.hasLaserCounter,
              m.hasSoftwareVersion,
              m.devices,
              t.common.status,
              "",
            ]}
            empty={models.length === 0 ? t.common.noData : undefined}
            minWidth={800}
          >
            {models.map((r) => (
              <tr key={r.id} className="hover:bg-muted/40">
                <Td className="font-medium">{r.name}</Td>
                <Td>{yesNo(r.hasHandpiece)}</Td>
                <Td>{yesNo(r.hasLaserCounter)}</Td>
                <Td>{yesNo(r.hasSoftwareVersion)}</Td>
                <Td>{r.devices}</Td>
                <Td>
                  <ActiveBadge active={r.isActive} labels={t.common} />
                </Td>
                <Td className="w-10">
                  <ModelDialog
                    initial={{
                      id: r.id,
                      name: r.name,
                      hasHandpiece: r.hasHandpiece,
                      hasLaserCounter: r.hasLaserCounter,
                      hasSoftwareVersion: r.hasSoftwareVersion,
                      isActive: r.isActive,
                    }}
                  />
                </Td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      )}
    </div>
  );
}
