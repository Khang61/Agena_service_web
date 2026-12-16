#!/bin/sh
# Chạy 1 lần duy nhất khi PostgreSQL khởi tạo thư mục dữ liệu trống.
# Tạo user riêng "agena_app" cho web (không dùng tài khoản quản trị postgres).
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v app_pw="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE agena_app LOGIN PASSWORD :'app_pw';
ALTER DATABASE agena_service OWNER TO agena_app;
ALTER SCHEMA public OWNER TO agena_app;
REVOKE ALL ON DATABASE agena_service FROM PUBLIC;
GRANT CONNECT, TEMP ON DATABASE agena_service TO agena_app;
SQL
