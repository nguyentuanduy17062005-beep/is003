# IS003 – Hệ thống quản lý đoàn viên, CLB và hoạt động phong trào (bản VIP)

Web app 3 không gian làm việc tách biệt theo vai trò: **Sinh viên** (mobile-first) · **Admin CLB** (desktop dashboard) · **Cán bộ Đoàn – Hội**.

| Lớp | Công nghệ |
|---|---|
| Frontend | React + Vite + TailwindCSS v4, Lucide, Recharts, `qrcode.react`, `html5-qrcode`, Socket.io-client (Dark/Light mode) |
| Backend | Node.js + Express, JWT, middleware RBAC, Socket.io (realtime), ExcelJS, Multer |
| CSDL | PostgreSQL – 8 bảng chuẩn 3NF + `TaiKhoan` (+ `CaiDat` lưu học kỳ hiện hành) |

```
database/init.sql      # schema + seed (chạy lại = reset dữ liệu)
backend/               # REST API + Socket.io  (cổng 4000)
frontend/              # giao diện                (cổng 5173, proxy /api & /socket.io sang backend)
```

Dữ liệu mẫu: 4 lớp/3 khoa, 6 sinh viên (SV001–SV006), 2 CLB, 3 sự kiện (đang diễn ra / sắp diễn ra / đã kết thúc).
Thời gian sự kiện seed được tính theo thời điểm chạy `init.sql`; sự kiện #1 kéo dài 7 ngày — nếu để lâu, chạy lại `npm run initdb` hoặc sửa thời gian trong màn **Sự kiện**.

## 🚀 Bắt đầu nhanh

### Tài khoản đăng nhập (mật khẩu chung: `123456`)

| Username | Mật khẩu | Vai trò | Vào trang | Ghi chú |
|---|---|---|---|---|
| `student` | `123456` | Sinh viên | `/student` | SV001 – Nguyễn Văn An (đã có sẵn 20đ) |
| `adminclb` | `123456` | Admin CLB | `/club` | CLB Lập trình & Công nghệ (`CLBIT`) |
| `doantruong` | `123456` | Cán bộ Đoàn – Hội | `/union` | Quản trị toàn trường |

Mỗi tài khoản tự chuyển đến đúng không gian của mình; vào trang của vai trò khác sẽ bị chặn.

### Cách chạy dự án

Yêu cầu: **Node.js ≥ 20.12**, **PostgreSQL ≥ 13** đang chạy.

**Bước 1 – Tạo database và nạp dữ liệu mẫu**
```bash
createdb is003
cd backend
cp .env.example .env      # sửa DATABASE_URL nếu cần, vd: postgres://user:pass@localhost:5432/is003
npm install
npm run initdb            # chạy database/init.sql (hoặc: psql -d is003 -f ../database/init.sql)
```

**Bước 2 – Chạy backend** (giữ terminal này mở)
```bash
npm start                 # http://localhost:4000
```

**Bước 3 – Chạy frontend** (mở terminal mới)
```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

**Bước 4** – Mở http://localhost:5173 và đăng nhập bằng một trong các tài khoản ở trên.

> Reset toàn bộ dữ liệu: `cd backend && npm run initdb`.

## Test realtime bằng 2 cửa sổ cạnh nhau

Token đăng nhập lưu ở `sessionStorage` nên **mỗi cửa sổ/tab đăng nhập một tài khoản riêng** (có thể dùng cùng một trình duyệt).

**Cửa sổ trái – Admin CLB** (`adminclb`)
1. *Sự kiện* → “Workshop Lập trình Web với React” → **Trình chiếu QR**.
2. Bấm **Mở phiên check-in** → hiện **QR + mã 4 số**, hiệu lực **60 giây** kèm thanh đếm ngược. Hết hạn thì bấm **Reset** để đổi mã mới. Có nút **Toàn màn hình**.
3. Cột bên phải là **Live Attendance Feed** + bộ đếm `x/100`.

**Cửa sổ phải – Sinh viên** (`student`, thu hẹp cửa sổ cho giống điện thoại)
1. *Sự kiện* → **Đăng ký tham gia** → sang tab *Vé của tôi* thấy E-Ticket `Đã đăng ký`.
2. Tab *Check-in*: quét QR bằng camera, **hoặc** nhập **mã 4 số** (hiện dưới QR bên trái) vào ô nhập mã → Gửi.
3. Kết quả: tên nhảy sang Live Feed bên trái, bộ đếm tăng; vé đổi thành `Đã tham gia +5đ`; tab *Điểm RL* vòng tròn tăng từ 20 lên 25.

Thử thêm: đợi mã quá 60 giây (bị từ chối – hết hạn), bấm Reset rồi dùng mã cũ (bị từ chối), đóng phiên rồi check-in (bị từ chối), check-in lần 2 (bị chặn), **Điểm danh thủ công** bằng MSSV (SV002, SV003 đã đăng ký sẵn) kèm ghi chú.

## Thiết kế an toàn & toàn vẹn dữ liệu

- **RBAC**: JWT + middleware `requireRole` ở từng nhóm route (`/api/student`, `/api/club`, `/api/union`). Sinh viên gọi API của CLB/Đoàn nhận `403`. Admin CLB chỉ thao tác được sự kiện/thành viên của CLB mình (kiểm tra theo `maCLB` trong token). Socket.io cũng yêu cầu JWT và kiểm tra quyền khi join phòng sự kiện. UI có thêm route guard.
- **Mã check-in**: QR (`IS003.<maSK>.<nonce>.<HMAC-SHA256(maBiMat_sự_kiện, "maSK:nonce")>`) và mã 4 số dùng chung một phiên hiệu lực 60 giây. Admin bấm Reset ⇒ `nonce` tăng, mã cũ vô hiệu ngay. Mã 4 số chỉ khớp với sự kiện sinh viên đã đăng ký và đang mở phiên; sai quá 8 lần/phút sẽ bị khóa tạm.
- **Check-in + cộng điểm** (`backend/src/checkin.js`) trong **một transaction**: kiểm tra QR/phiên đang mở/sự kiện đang diễn ra → khóa dòng `DangKy` (`FOR UPDATE`) có trạng thái `Đã đăng ký` → kiểm tra chưa có `CheckIn` → `INSERT CheckIn` → đọc `SuKien.diemHoatDong` → `INSERT DiemRenLuyen` (học kỳ hiện hành) → `COMMIT`. Lỗi bất kỳ ⇒ `ROLLBACK`. Sự kiện realtime chỉ được phát **sau khi commit thành công** (tránh đẩy dữ liệu của giao dịch bị rollback sang màn hình Admin). Sự kiện có `diemHoatDong = 0` vẫn check-in được nhưng không tạo dòng điểm (do ràng buộc `soDiem > 0`).
- **Ràng buộc DB**: `thoiGianBatDau < thoiGianKetThuc`, `soLuongToiDa > 0`, `diemHoatDong >= 0`; `DangKy` dùng **partial unique index** `WHERE trangThai='Đã đăng ký'` nên hủy rồi đăng ký lại được; `CheckIn.maDK` và `DiemRenLuyen.maCheckIn` đều `UNIQUE`. Đăng ký khóa dòng `SuKien` để không vượt `soLuongToiDa` khi nhiều người đăng ký cùng lúc.
- Ghi chú thiết kế: ngoài 9 bảng theo yêu cầu, thêm bảng `CaiDat` (học kỳ hiện hành) và 2 cột trên `SuKien` (`maBiMat`, `phienCheckIn`), 2 cột trên `CheckIn` (`hinhThuc`, `ghiChu` cho điểm danh thủ công). `CheckIn.maQR` lưu mã `SK<id>-S<slot>-DK<maDK>` (duy nhất cho mỗi lượt) vì token QR thật được dùng chung bởi cả phòng trong 1 slot.
- Học kỳ suy ra từ thời gian bằng hàm `fn_hocky()` (HK1: 9–1, HK2: 2–6, HK3: 7–8); xếp loại: ≥90 Xuất sắc, ≥65 Tốt, ≥50 Khá, ≥35 Trung bình, còn lại Yếu.

## Quy trình duyệt sự kiện

- Admin CLB **tạo** hoặc **sửa nội dung** sự kiện ⇒ trạng thái `Chờ duyệt`: sinh viên chưa thấy, chưa mở được phiên QR/check-in.
- Đoàn – Hội vào **Sự kiện** ⇒ bấm **Duyệt** hoặc **Từ chối** (bị từ chối thì Admin CLB sửa lại và gửi duyệt lại).
- Admin CLB **hủy/xóa** sự kiện ⇒ chỉ là *đề nghị hủy/xóa* (bản nháp chưa duyệt và chưa ai đăng ký thì xóa ngay). Đoàn – Hội bấm **Duyệt hủy**: chưa ai đăng ký thì xóa hẳn, đã có đăng ký thì chuyển `Đã hủy` và giữ lịch sử điểm; hoặc **Từ chối hủy**.
- Sự kiện do Đoàn – Hội tạo/sửa được duyệt sẵn.

## Chức năng theo vai trò

- **Sinh viên**: danh sách sự kiện đang mở (lọc CLB/học kỳ, số chỗ còn lại) · đăng ký / hủy trước giờ bắt đầu · E-Ticket · quét QR (camera hoặc nhập tay) · Progress Ring điểm rèn luyện + lịch sử.
- **Admin CLB**: Dashboard CLB · CRUD sự kiện (validate) · quản lý thành viên · trình chiếu QR động fullscreen · đóng/mở phiên · điểm danh thủ công có ghi chú · Live Feed realtime · xuất danh sách điểm danh **Excel** (có tiêu đề trường/CLB + cột chữ ký) và **PDF** (cửa sổ in của trình duyệt → “Lưu thành PDF”).
- **Đoàn – Hội**: CRUD tài khoản & phân quyền · lớp · sinh viên (**Import Excel**, có file mẫu) · CLB · học kỳ hiện hành · Dashboard toàn trường/khoa/lớp/CLB · xuất báo cáo điểm rèn luyện Excel.

Tên trường trong file xuất lấy từ biến `SCHOOL_NAME` trong `backend/.env`.

---

## Hướng dẫn Deploy lên Internet (share link miễn phí)

Kiến trúc: **Vercel** (frontend) ⇄ **Render** (backend + Socket.io) ⇄ **Neon** (PostgreSQL). Cả ba đều có gói miễn phí.

> Lưu ý gói miễn phí của Render sẽ "ngủ" sau ~15 phút không có truy cập, lần mở đầu có thể chậm 30–60 giây.

### Bước 1 – Đẩy code lên GitHub
```bash
cd "IS003 - Hệ thống quản lý đoàn viên"
git init && git add . && git commit -m "IS003"       # .env đã nằm trong .gitignore
git branch -M main
git remote add origin https://github.com/<tai-khoan>/is003.git
git push -u origin main
```

### Bước 2 – Tạo database trên Neon (hoặc Supabase)
1. Vào https://neon.tech → tạo project → copy **connection string** dạng `postgres://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`.
2. Nạp schema + dữ liệu mẫu **từ máy bạn** (chạy 1 lần):
   ```bash
   cd backend && npm install
   DATABASE_URL="<connection string>" DATABASE_SSL=true npm run initdb
   ```
   (`init.sql` dùng extension `pgcrypto`, Neon/Supabase đều hỗ trợ.)

### Bước 3 – Deploy Backend lên Render
1. https://render.com → **New + → Web Service** → chọn repo GitHub.
2. Cấu hình: **Root Directory** `backend` · **Build** `npm install` · **Start** `npm start` · Health check path `/api/health`.
   (Hoặc dùng sẵn file `render.yaml` ở thư mục gốc qua **New + → Blueprint**; hoặc dùng `backend/Dockerfile` với build context là thư mục gốc.)
3. Environment Variables:

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | connection string Neon ở bước 2 |
   | `DATABASE_SSL` | `true` |
   | `JWT_SECRET` | chuỗi ngẫu nhiên dài (bắt buộc khi production) |
   | `FRONTEND_URL` | domain Vercel, vd `https://is003.vercel.app` (điền sau bước 4, nhiều domain cách nhau bằng dấu phẩy) |
   | `SCHOOL_NAME` | tên trường hiển thị trong file xuất |

4. Deploy xong lấy URL backend, vd `https://is003-backend.onrender.com`; kiểm tra `…/api/health` trả `{"ok":true}`.

### Bước 4 – Deploy Frontend lên Vercel
1. https://vercel.com → **Add New → Project** → chọn repo.
2. **Root Directory**: `frontend` (framework Vite tự nhận; `vercel.json` đã có rewrite SPA nên F5 không lỗi 404).
3. Environment Variables: `VITE_API_URL` = URL backend Render (không có dấu `/` ở cuối).
4. Deploy → nhận link `https://<ten-du-an>.vercel.app`.

### Bước 5 – Nối Vercel ↔ Render
Quay lại Render, đặt `FRONTEND_URL` = link Vercel vừa có rồi **Redeploy** backend (CORS và Socket.io chỉ nhận domain này). Sau đó gửi link Vercel cho mọi người; tài khoản demo như ở đầu README.

### Kiểm tra nhanh sau khi deploy
- Mở link Vercel → đăng nhập `adminclb` / `123456` thành công.
- Màn **Trình chiếu QR** báo "Realtime kết nối" (nghĩa là WebSocket tới Render hoạt động).
- Lỗi CORS trong console ⇒ sai/thiếu `FRONTEND_URL` (không có dấu `/` cuối, đúng `https://`). Lỗi 404 khi gọi API ⇒ chưa đặt `VITE_API_URL` hoặc quên Redeploy frontend sau khi đặt biến.
