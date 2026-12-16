#!/bin/sh
set -e
# Thư mục lưu tài liệu tải lên (gắn ra ổ NAS) phải ghi được bởi user "node".
mkdir -p "$UPLOAD_DIR"
chown -R node:node "$UPLOAD_DIR"
# Migration + tạo admin đầu tiên (nếu CSDL trống), rồi chạy web. Không chạy bằng root.
exec su-exec node sh -c "node deploy.mjs && exec node server.js"
