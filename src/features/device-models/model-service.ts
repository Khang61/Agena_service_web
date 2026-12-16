import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { deviceModels, devices } from "@/db/schema";
import { AppError, notFound } from "@/lib/errors/app-error";
import type { z } from "@/lib/zod";
import type { deviceModelSchema } from "./model-schemas";

const modelCols = {
  id: deviceModels.id,
  name: deviceModels.name,
  hasHandpiece: deviceModels.hasHandpiece,
  hasLaserCounter: deviceModels.hasLaserCounter,
  hasSoftwareVersion: deviceModels.hasSoftwareVersion,
  isActive: deviceModels.isActive,
};

/** Toàn bộ dòng máy (kể cả ngừng dùng) – cho ô chọn và trang quản lý. */
export async function listDeviceModels() {
  return db.select(modelCols).from(deviceModels).orderBy(asc(deviceModels.name));
}

export type DeviceModelOption = Awaited<ReturnType<typeof listDeviceModels>>[number];

/** Danh sách cho trang quản lý: kèm số máy đang thuộc từng dòng. */
export async function listDeviceModelsWithUsage() {
  return db
    .select({ ...modelCols, devices: count(devices.id) })
    .from(deviceModels)
    .leftJoin(devices, eq(devices.modelId, deviceModels.id))
    .groupBy(deviceModels.id)
    .orderBy(asc(deviceModels.name));
}

export async function getDeviceModel(id: number) {
  const [m] = await db.select(modelCols).from(deviceModels).where(eq(deviceModels.id, id));
  return m ?? null;
}

/** Dòng máy dùng cho máy mới: phải tồn tại và đang dùng. */
export async function requireActiveModel(id: number, field = "modelId") {
  const m = await getDeviceModel(id);
  if (!m) throw new AppError("VALIDATION", "notFound", { [field]: "notFound" });
  if (!m.isActive) throw new AppError("VALIDATION", "modelInactive", { [field]: "modelInactive" });
  return m;
}

export async function saveDeviceModel(input: z.output<typeof deviceModelSchema>): Promise<number> {
  const { id, ...values } = input;
  if (!id) {
    const [row] = await db.insert(deviceModels).values(values).returning({ id: deviceModels.id });
    return row.id;
  }
  const [row] = await db
    .update(deviceModels)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(deviceModels.id, id))
    .returning({ id: deviceModels.id });
  if (!row) throw notFound();
  return row.id;
}
