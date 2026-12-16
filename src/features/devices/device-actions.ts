"use server";

import { revalidatePath } from "next/cache";
import { protectedAction } from "@/lib/actions/protected-action";
import { deviceSchema } from "./device-schemas";
import { saveDevice } from "./device-service";

export const saveDeviceAction = protectedAction("device.manage", deviceSchema, async (data) => {
  const id = await saveDevice(data);
  revalidatePath("/admin/devices");
  return { id };
});
