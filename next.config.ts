import type { NextConfig } from "next";

// Mọi trang cần đăng nhập → render động.
const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pg"],
  // Không in tham số server action ra terminal (có thể chứa mật khẩu).
  logging: { serverFunctions: false },
  // Chế độ dev: cho phép mở web qua IP LAN (vd thử trên điện thoại). Không ảnh hưởng bản chạy thật (pnpm start).
  allowedDevOrigins: (process.env.DEV_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  experimental: {
    serverActions: {
      // Tải nhiều tài liệu một lần (mỗi file tối đa 20MB).
      bodySizeLimit: "60mb",
      // Chạy sau Cloudflare Tunnel / reverse proxy: cho phép tên miền thật gửi form (đọc lúc build).
      allowedOrigins: (process.env.TRUSTED_ORIGINS ?? "")
        .split(",")
        .map((s) => s.trim().replace(/^https?:\/\//, "").replace(/\/+$/, ""))
        .filter(Boolean),
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
