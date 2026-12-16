"use server";

import { revalidatePath } from "next/cache";
import { protectedAction } from "@/lib/actions/protected-action";
import { deviceModelSchema } from "./model-schemas";
import { saveDeviceModel } from "./model-service";

export const saveDeviceModelAction = protectedAction("model.manage", deviceModelSchema, async (data) => {
  const id = await saveDeviceModel(data);
  revalidatePath("/admin/devices");
  revalidatePath("/tickets/new");
  return { id };
});
