import "server-only";
import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import { customers, deviceModels, devices, handpieces } from "@/db/schema";
import { AppError, notFound } from "@/lib/errors/app-error";
import { getDeviceModel } from "@/features/device-models/model-service";
import type { z } from "@/lib/zod";
import type { deviceSchema } from "./device-schemas";

export async function saveDevice(input: z.output<typeof deviceSchema>): Promise<number> {
  const { id, handpieces: inputHps, ...rest } = input;
  const model = await getDeviceModel(rest.modelId);
  if (!model) throw new AppError("VALIDATION", "notFound", { modelId: "notFound" });
  // Dòng máy ngừng dùng: chỉ giữ được cho máy đã gán sẵn, không chọn cho máy mới / đổi sang.
  if (!model.isActive) {
    const [current] = id ? await db.select({ modelId: devices.modelId }).from(devices).where(eq(devices.id, id)) : [];
    if (current?.modelId !== model.id) throw new AppError("VALIDATION", "modelInactive", { modelId: "modelInactive" });
  }
  // Dòng máy không có tay cầm / phần mềm → không lưu các thông tin đó.
  const hps = model.hasHandpiece ? inputHps : [];
  const values = { ...rest, softwareVersion: model.hasSoftwareVersion ? rest.softwareVersion : null };
  const serialNumber = values.serialNumber;
  return db.transaction(async (tx) => {
    let deviceId: number;
    if (!id) {
      const [row] = await tx.insert(devices).values({ ...values, serialNumber }).returning({ id: devices.id });
      deviceId = row.id;
    } else {
      const [row] = await tx
        .update(devices)
        .set({ ...values, serialNumber, updatedAt: new Date() })
        .where(eq(devices.id, id))
        .returning({ id: devices.id });
      if (!row) throw notFound();
      deviceId = row.id;
      // Tay cầm chỉ là danh mục gợi ý; ticket lưu số serial dạng chữ → thay cả danh sách là an toàn.
      await tx.delete(handpieces).where(eq(handpieces.deviceId, deviceId));
    }
    if (hps.length) await tx.insert(handpieces).values(hps.map((h) => ({ deviceId, serialNumber: h.serialNumber, name: h.name })));
    return deviceId;
  });
}

export async function listDevices(opts: { q: string; customerId: number | null }) {
  const term = opts.q.trim();
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select({
      id: devices.id,
      customerId: devices.customerId,
      customerName: customers.name,
      serialNumber: devices.serialNumber,
      modelId: devices.modelId,
      modelName: deviceModels.name,
      deliveryDate: devices.deliveryDate,
      softwareVersion: devices.softwareVersion,
      notes: devices.notes,
      isActive: devices.isActive,
    })
    .from(devices)
    .innerJoin(customers, eq(customers.id, devices.customerId))
    .innerJoin(deviceModels, eq(deviceModels.id, devices.modelId))
    .where(
      and(
        opts.customerId ? eq(devices.customerId, opts.customerId) : undefined,
        term ? or(ilike(devices.serialNumber, like), ilike(deviceModels.name, like), ilike(customers.name, like)) : undefined,
      ),
    )
    .orderBy(asc(customers.name), asc(devices.serialNumber));
  const hps = rows.length
    ? await db
        .select({ deviceId: handpieces.deviceId, serialNumber: handpieces.serialNumber, name: handpieces.name })
        .from(handpieces)
        .where(inArray(handpieces.deviceId, rows.map((r) => r.id)))
        .orderBy(asc(handpieces.id))
    : [];
  return rows.map((r) => ({
    ...r,
    handpieces: hps.filter((h) => h.deviceId === r.id).map(({ serialNumber, name }) => ({ serialNumber, name })),
  }));
}

export type DeviceRow = Awaited<ReturnType<typeof listDevices>>[number];
