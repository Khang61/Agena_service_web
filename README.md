# Agena – Cổng dịch vụ kỹ thuật (Service Portal)

Cổng web để **khách hàng của Agena** (phòng khám, spa…) gửi yêu cầu bảo hành / sửa chữa máy và trao đổi với kỹ thuật viên; **nhân viên Agena** tiếp nhận, phân công, cập nhật trạng thái, gửi linh kiện. Chức năng và bố cục theo cổng dịch vụ của hãng (ảnh mẫu trong `docs/reference/`).

Giao diện song ngữ **Tiếng Việt / English** (nút VI · EN góc trên phải).

## Chức năng

| Màn hình | Ai dùng | Nội dung |
|---|---|---|
| Đăng nhập | Tất cả | Tài khoản do Agena cấp; điện thoại / máy tính nhớ đăng nhập 365 ngày (gia hạn mỗi lần dùng) |
| Trang chủ | Tất cả | Lời chào, số ticket đang mở / chờ phản hồi, phản hồi mới kể từ lần đăng nhập trước |
| Danh sách | Tất cả | Lọc theo cột (Ticket #, Người gửi, Tên máy, S/N, HP, Ngày gửi, Trạng thái, Thời gian chờ, KTV Agena, Ngày giao máy, Mô tả lỗi) + lọc trạng thái; dòng tô màu theo trạng thái |
| Tạo mới | Tất cả | Chọn hoặc nhập serial máy (serial chưa có → chọn dòng máy để đăng ký máy mới); Máy / Tay cầm, bộ đếm laser, phiên bản phần mềm hiện theo dòng máy; có người bị thương; mô tả lỗi |
| Chi tiết ticket | Tất cả | Thông tin ticket, mô tả lỗi, khung trao đổi (Dialog) + Tin nhắn mới, Tài liệu (tải lên/xem/tải về), Linh kiện thay thế, Đơn vị vận chuyển / Mã vận đơn |
| Xử lý (trong chi tiết) | Nhân viên Agena | Đổi trạng thái, phân công KTV, đánh dấu đã khắc phục |
| Khách hàng | Admin, KTV | Danh mục khách hàng (1 ô email dùng chung cho liên hệ + nhận thông báo). Admin thấy thêm: cột **Tài khoản** của khách (mỗi khách hàng 1 tài khoản; thêm khách hàng là tạo luôn tài khoản, tên đăng nhập tự gợi ý từ tên khách, vd `pk.anhduong`), xem mật khẩu, cấp mật khẩu mới; và phần **Tài khoản nhân viên Agena** (Quản trị / KTV). Sửa khách hàng → tài khoản tự đồng bộ họ tên (= người liên hệ), điện thoại, email; ngừng dùng → tài khoản bị khóa |
| Thiết bị | Admin, KTV | Máy (serial, dòng máy, ngày giao, phần mềm, tay cầm) |
| Dòng máy (trong trang Thiết bị) | Admin | Thêm/sửa/ngừng dùng dòng máy; đánh dấu dòng nào có tay cầm, bộ đếm laser, phiên bản phần mềm |
| Đổi mật khẩu / Đăng xuất | Tất cả | Đổi mật khẩu là tùy chọn (không bắt buộc); đăng xuất có hộp xác nhận |

**Vai trò:** `admin` (toàn quyền) · `technician` (xử lý ticket, quản lý khách hàng & thiết bị) · `customer` (chỉ thấy ticket của khách hàng mình).

**Trạng thái ticket:** Mới gửi → Đã tiếp nhận → Đang xử lý → Chờ thông tin/thao tác → Có thể đóng → Đã đóng.
- Agena trả lời ticket "Mới gửi" → tự chuyển "Đã tiếp nhận".
- Khách trả lời ticket "Chờ thông tin" / "Có thể đóng" → "Đang xử lý"; nhắn vào ticket "Đã đóng" → mở lại.
- Ticket "Có thể đóng": khách bấm **Xác nhận đóng ticket**.

**Email thông báo tin nhắn mới** (cần cấu hình SMTP, xem bên dưới):
- Agena nhắn → gửi tới các tài khoản của khách hàng sở hữu ticket có nhập email (không ai có email → email liên hệ trong danh mục Khách hàng).
- Khách hàng nhắn → gửi tới KTV phụ trách; ticket chưa phân công → toàn bộ Quản trị + KTV có email.
- Email dạng chữ thường theo mẫu "Pending feedback for ticket … | Machine S/N: …" (Dear all / yêu cầu đang mở cần phản hồi hoặc thực hiện / Your Agena service team), viết bằng ngôn ngữ tài khoản đó đang dùng trên web (lưu khi đăng nhập hoặc khi bấm VI/EN). Không gửi cho chính người viết tin.

**Tài khoản khách hàng** (trang *Khách hàng*, chỉ Quản trị):
- Thêm khách hàng kèm tài khoản (hoặc nhân viên, hoặc *Cấp mật khẩu mới*) → Quản trị **tự nhập mật khẩu** (bắt buộc, tối thiểu 8 ký tự) → ghi lại / sao chép để gửi khách.
- Điện thoại / máy tính nhớ đăng nhập 365 ngày: các lần sau vào thẳng trang chủ. Tạo ticket: khách có 1 máy → serial điền sẵn; nhiều máy → chọn trong danh sách.
- Mật khẩu lưu thêm 1 bản **mã hóa AES-256-GCM** (khóa suy từ `BETTER_AUTH_SECRET`) để Quản trị xem lại; đăng nhập vẫn kiểm bằng hash. **Không đổi `BETTER_AUTH_SECRET`** sau khi đã chạy thật (đổi thì các mật khẩu đã lưu không đọc lại được – phải cấp mật khẩu mới).
- Khách quên mật khẩu → *Cấp mật khẩu mới*: mật khẩu cũ hết tác dụng, tài khoản bị đăng xuất trên mọi thiết bị. Khách tự đổi mật khẩu → Quản trị thấy mật khẩu mới.

**Số ticket:** 2 số cuối của năm + số thứ tự trong năm (vd `260001` = ticket đầu tiên năm 2026).

**Thời gian chờ:** từ lúc gửi đến khi Agena đề nghị đóng / đóng ticket (ticket còn mở thì tính đến hiện tại), dạng `06d17h03m`.

## Công nghệ

Next.js 16 · React 19 · PostgreSQL 16 · Drizzle ORM · Better Auth · Tailwind CSS 4 · shadcn/ui (giống dự án Agena_QuanLy).

## Cài đặt lần đầu

Yêu cầu: Node.js 22+, pnpm 10+, PostgreSQL 16.

```bash
# 1. Tạo database riêng (chạy bằng tài khoản quản trị PostgreSQL, vd postgres)
psql -U postgres -c "CREATE ROLE agena_service LOGIN PASSWORD 'mat-khau-manh';"
psql -U postgres -c "CREATE DATABASE agena_service OWNER agena_service;"

# 2. Cấu hình
cp .env.example .env      # sửa DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, TRUSTED_ORIGINS

# 3. Cài thư viện, tạo bảng, tạo tài khoản Admin đầu tiên
pnpm install
pnpm db:migrate
pnpm db:seed:prod          # in ra mật khẩu tạm của tài khoản admin

# (tùy chọn – CHỈ trên database thử nghiệm) dữ liệu mẫu: demo.admin / ktv.an / anhduong / hoasen, mật khẩu demo1234
pnpm db:seed

# 4. Chạy thử
pnpm dev                   # http://localhost:3000
```

Tạo `BETTER_AUTH_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

## Triển khai lên máy chủ công ty

```bash
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm build
pnpm start                 # cổng 3000 (đổi bằng PORT=...)
```

- Chạy nền bằng PM2 hoặc dịch vụ Windows (NSSM): `pm2 start "pnpm start" --name agena-service`.
- Đặt reverse proxy (IIS / Nginx / Caddy) trỏ tên miền về cổng 3000, **bắt buộc HTTPS** vì cổng mở ra Internet cho khách hàng. Proxy cần chuyển header `X-Forwarded-For` để giới hạn số lần đăng nhập theo IP hoạt động đúng (tối đa 10 lần/phút/IP).
- `BETTER_AUTH_URL` = địa chỉ https của tên miền; thêm tên miền (và IP LAN nếu truy cập nội bộ) vào `TRUSTED_ORIGINS`.
- **Email thông báo:** điền `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` trong `.env` (Gmail / Google Workspace: `smtp.gmail.com`, cổng 587, dùng *App Password*). Bỏ trống `SMTP_HOST` thì không gửi email, chỉ ghi log. Nhớ nhập email cho từng khách hàng / nhân viên ở trang Khách hàng.
- **Sao lưu** định kỳ: database (`pg_dump agena_service`) **và** thư mục `UPLOAD_DIR` (tài liệu đính kèm).
- Cập nhật phiên bản mới: `git pull` → `pnpm install` → `pnpm db:migrate` → `pnpm build` → khởi động lại.

## Lệnh hữu ích

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Chạy chế độ phát triển |
| `pnpm typecheck` / `pnpm lint` / `pnpm test` | Kiểm tra kiểu, lint, test |
| `pnpm db:generate` | Sinh migration sau khi sửa `src/db/schema` |
| `pnpm db:migrate` | Áp dụng migration |

## Cấu trúc thư mục

```
src/
  app/                 Trang (App Router): (app)/ cần đăng nhập, login/, (account)/change-password
  features/
    tickets/           Ticket: service, truy vấn, action, component (danh sách, chi tiết, tạo mới…)
    customers/ devices/ users/   Trang quản trị
  components/          Khung trang (shell, nav), panel, bảng, ô chọn; ui/ = shadcn
  db/                  Schema Drizzle, migration, seed
  i18n/                Từ điển vi.ts / en.ts (2 file phải có cùng bộ khóa – có test kiểm tra)
  lib/                 Đăng nhập, phân quyền, lỗi, định dạng ngày, lưu file
docs/reference/        Bản lưu trang mẫu của cổng dịch vụ gốc
```
