"use client";

import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Không truyền baseURL: dùng origin hiện tại (localhost hoặc IP LAN đều chạy).
export const authClient = createAuthClient({ plugins: [usernameClient()] });
