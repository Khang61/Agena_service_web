# Agena Service Portal – image chạy production (build ngay trên NAS bằng Container Manager).
FROM node:22-alpine AS base
RUN npm install -g pnpm@10.34.9 --no-fund --no-audit
WORKDIR /app

# 1) Cài thư viện
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 2) Build Next.js + đóng gói script khởi tạo CSDL
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Tên miền thật (để chấp nhận form gửi qua Cloudflare). Lấy từ .env qua docker-compose.
ARG TRUSTED_ORIGINS=""
ENV TRUSTED_ORIGINS=$TRUSTED_ORIGINS \
    NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL=postgres://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-time-placeholder-not-used-at-runtime-000000
RUN mkdir -p public && pnpm build
RUN pnpm exec esbuild src/db/deploy.ts --bundle --platform=node --target=node22 --format=esm \
      --banner:js="import{createRequire}from'module';const require=createRequire(import.meta.url);" \
      --outfile=dist/deploy.mjs --log-level=warning

# 3) Image chạy thật – chỉ chứa bản đã build
FROM node:22-alpine AS runner
RUN apk add --no-cache su-exec tzdata
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    UPLOAD_DIR=/data/uploads \
    MIGRATIONS_DIR=/app/migrations
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/src/db/migrations ./migrations
COPY --from=build --chown=node:node /app/dist/deploy.mjs ./deploy.mjs
COPY deploy/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && chmod +x /usr/local/bin/docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
