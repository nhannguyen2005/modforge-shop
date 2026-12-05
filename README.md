# ModForge — Nền tảng Bán Tool MMO, Mod Game & Admin Dashboard (Production)

Ứng dụng thương mại điện tử phần mềm xây dựng bằng **React + Vite + TypeScript + Tailwind CSS v4 + Supabase** theo phong cách **Aurora SaaS Boutique**, tích hợp đầy đủ **Supabase Auth, PostgreSQL RLS/RPC, Private Storage Releases, VietQR, Security Headers (`vercel.json`)** và **Bot Telegram hỗ trợ/duyệt nạp Realtime**.

## Tính năng chính

### 1. Trang bán hàng (Storefront)
- **Danh mục & Bộ lọc đồng bộ URL**: Lọc theo nhóm (`Tool MMO`, `Mod Game`, `Auto Script`, `Tiện ích`), trạng thái (`Undetected`, `Updating`, `Maintenance`), tìm kiếm và sắp xếp.
- **Bán file tải trực tiếp theo phiên bản**: Mua 1 lần bằng số dư ví để mở khóa trọn đời trong **Kho Tool đã mua** (`/kho-tool`), cấp **Signed URL ngắn hạn (60s)** từ Supabase Storage bucket riêng tư `releases` kèm **Changelog** và mã kiểm định **SHA-256**.
- **Ví cá nhân & Nạp tiền VietQR** (`/vi`): Tạo mã VietQR động theo tài khoản ngân hàng cấu hình trong Admin, gửi yêu cầu xác nhận duyệt nạp kèm **Sổ cái biến động số dư** và **Mã liên kết Telegram dùng 1 lần** (hết hạn sau 10 phút).
- **Giỏ hàng & Mã giảm giá (Coupon)**: Kiểm tra điều kiện đơn tối thiểu, giới hạn lượt dùng, hạn sử dụng, giảm theo `%` hoặc `VNĐ`, thanh toán nguyên tử qua PostgreSQL RPC `purchase_products_with_wallet`.
- **Bảng trạng thái Tool công khai** (`/trang-thai`): Đồng bộ trực tiếp từ bảng điều khiển Admin & Bot Telegram.

### 2. Bảng quản trị (Admin Dashboard — `/admin`)
- **Tổng quan & Biểu đồ doanh thu**: KPI doanh thu, dòng tiền nạp VietQR, biểu đồ 7 ngày và cơ cấu doanh thu theo danh mục.
- **Quản lý Sản phẩm & Phát hành phiên bản**: CRUD sản phẩm, tải trực tiếp tệp cài đặt (`.zip`, `.exe`, `.7z`, …) lên Supabase Storage bucket `releases` kèm tự động tính mã kiểm định **SHA-256** bằng Web Crypto API.
- **Điều khiển Trạng thái Tool**: Cập nhật `Undetected` / `Updating` / `Maintenance` kèm ghi chú kỹ thuật.
- **Đơn hàng, Duyệt nạp VietQR & Sổ cái**: Duyệt/từ chối lệnh nạp (cộng số dư nguyên tử), hoàn tiền đơn hàng về ví khách, theo dõi toàn bộ sổ cái.
- **Quản lý Khách hàng & Coupon**: Xem lịch sử mua/giao dịch, cộng/trừ số dư có lý do, khóa/mở tài khoản, phân quyền `Admin` / `User`, quản lý mã giảm giá.
- **Cài đặt VietQR & Thương hiệu**: Cập nhật ngân hàng nhận tiền, tên thương hiệu, link hỗ trợ Telegram/Discord và xem trước mã VietQR.

## Triển khai đưa vào sử dụng (Production)

### Bước 1: Khởi tạo Supabase
1. Tạo project mới tại [Supabase](https://supabase.com).
2. Mở **SQL Editor** và chạy toàn bộ tệp [`supabase/schema.sql`](supabase/schema.sql) (tạo đầy đủ bảng, RLS policies, atomic RPCs, Storage bucket `releases` và bật Realtime).
3. Đăng ký tài khoản đầu tiên trên trang `/dang-nhap`, sau đó cấp quyền Admin bằng lệnh SQL:
   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'email_admin_cua_ban@domain.vn';
   ```

### Bước 2: Chạy Local hoặc Deploy lên Vercel
- **Chạy local**:
  ```bash
  cp .env.example .env   # Điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY
  npm install
  npm run dev
  ```
- **Deploy Vercel**:
  1. Import repo `https://github.com/nhannguyen2005/Shop.git` vào [Vercel](https://vercel.com).
  2. Thêm 2 biến môi trường `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong **Project Settings → Environment Variables**.
  3. Vercel tự động dùng [`vercel.json`](vercel.json) (SPA fallback rewrite + HTTP Security Headers).

### Bước 3: Chạy Bot Telegram Production (`telegram-bot/`)
Dịch vụ Bot Telegram độc lập (`TypeScript + grammY + Supabase Service Role`) nhận cảnh báo **Supabase Realtime** khi có lệnh nạp VietQR/đơn hàng mới, hỗ trợ duyệt nạp 1 chạm, liên kết tài khoản bằng mã 1 lần và tự trả lời FAQ 24/7:

```bash
cd telegram-bot
cp .env.example .env   # Điền TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_IDS, SHOP_PUBLIC_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
npm install
npm run build
npm run start:prod
```
