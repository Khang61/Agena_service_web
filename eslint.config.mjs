import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Công cụ AI/agent, không phải mã nguồn ứng dụng
    ".claude/**",
    // Gói đóng sẵn để upload lên NAS (bản sao mã nguồn)
    "UP_NAS/**",
    "UP_NAS_cu_*/**",
    "_backup*/**",
    ".opencode/**",
    "plans/**",
  ]),
]);

export default eslintConfig;
