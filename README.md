# IS003 – Hệ thống quản lý đoàn viên, câu lạc bộ và hoạt động phong trào trên nền tảng số

Ứng dụng web giúp nhà trường quản lý CLB, tổ chức sự kiện, **điểm danh bằng mã QR/mã 4 số** và tự động **cộng điểm rèn luyện** cho sinh viên. Gồm 3 không gian làm việc tách biệt theo vai trò: **Sinh viên** (mobile-first), **Admin CLB** và **Cán bộ Đoàn – Hội** (desktop dashboard). Có quy trình **Đoàn – Hội duyệt sự kiện**, thông báo realtime, đăng ký tài khoản sinh viên, đổi/quên mật khẩu và giao diện sáng/tối.

| | |
|---|---|
| **Bản online (demo)** | https://is003.vercel.app |
| **Backend API** | https://is003-backend.onrender.com (gói free, lần mở đầu có thể chờ 30–60 giây) |
| **Mã nguồn** | https://github.com/nguyentuanduy17062005-beep/is003 |

## Mục lục
1. [Tài khoản demo](#1-tài-khoản-demo)
2. [Chạy dự án trên máy](#2-chạy-dự-án-trên-máy)
3. [Công nghệ & cấu trúc thư mục](#3-công-nghệ--cấu-trúc-thư-mục)
4. [Chức năng theo vai trò](#4-chức-năng-theo-vai-trò)
5. [Luồng nghiệp vụ chính](#5-luồng-nghiệp-vụ-chính)
6. [Cơ sở dữ liệu](#6-cơ-sở-dữ-liệu)
7. [Bảo mật & toàn vẹn dữ liệu](#7-bảo-mật--toàn-vẹn-dữ-liệu)
8. [Danh sách API](#8-danh-sách-api)
9. [Biến môi trường](#9-biến-môi-trường)
10. [Giao diện](#10-giao-diện)
11. [Test realtime bằng 2 cửa sổ](#11-test-realtime-bằng-2-cửa-sổ)
12. [Deploy lên Internet](#12-deploy-lên-internet)
13. [Xử lý sự cố thường gặp](#13-xử-lý-sự-cố-thường-gặp)

---

## 1. Tài khoản demo

Mật khẩu chung: **`123456`**

| Username | Vai trò | Vào trang | Ghi chú |
|---|---|---|---|
| `student` | Sinh viên | `/student` | MSSV `2280600101` – Nguyễn Văn An (lớp 22DTHA1), đã có sẵn 10 điểm từ sự kiện hiến máu |
| `adminclb` | Admin CLB | `/club` | CLB Tin học HUTECH (`CLBTH`) |
| `doantruong` | Cán bộ Đoàn – Hội | `/union` | Quản trị toàn trường |

Đăng nhập xong hệ thống tự chuyển đến đúng không gian của vai trò. Vào trang của vai trò khác sẽ bị chặn cả ở giao diện lẫn API.

**Dữ liệu mẫu (HUTECH):** 5 lớp thuộc 4 khoa, 12 sinh viên (MSSV dạng `2280600101`, email `<MSSV>@hutech.edu.vn`), 3 CLB (Tin học, Tình nguyện, Tiếng Anh – HEC) kèm thành viên có chức vụ, 5 sự kiện (1 đang diễn ra, 3 sắp diễn ra, 1 đã kết thúc có điểm lịch sử) tại các địa điểm như Hội trường A-08.20, mức điểm **+5 / +10 / +15đ**. Thời gian sự kiện tính theo lúc nạp dữ liệu; sự kiện #1 kéo dài 7 ngày, để lâu hơn thì chạy lại `npm run initdb` hoặc sửa thời gian.

---

## 2. Chạy dự án trên máy

Yêu cầu: **Node.js ≥ 20.12** và **PostgreSQL ≥ 13** đang chạy.

```bash
# Bước 1 – tạo database và nạp schema + dữ liệu mẫu
createdb is003
cd backend
cp .env.example .env        # sửa DATABASE_URL nếu cần
npm install
npm run initdb              # chạy database/init.sql (reset toàn bộ dữ liệu)

# Bước 2 – chạy backend (giữ terminal này mở)
npm start                   # http://localhost:4000

# Bước 3 – chạy frontend (terminal mới)
cd ../frontend
npm install
npm run dev                 # http://localhost:5173
```

Mở http://localhost:5173 và đăng nhập. Vite tự proxy `/api` và `/socket.io` sang backend nên không cần cấu hình thêm khi chạy local.

> Chạy lại `npm run initdb` bất cứ lúc nào để đưa dữ liệu về trạng thái ban đầu. Cũng có thể dùng `psql -d is003 -f database/init.sql`.

---

## 3. Công nghệ & cấu trúc thư mục

| Lớp | Công nghệ |
|---|---|
| Frontend | React 18, Vite, TailwindCSS v4, React Router, Lucide Icons, Recharts, `qrcode.react`, `html5-qrcode`, Socket.io-client, Sonner (toast) |
| Backend | Node.js, Express, JWT (`jsonwebtoken`), `bcryptjs`, Socket.io, ExcelJS, Multer, `pg` |
| Cơ sở dữ liệu | PostgreSQL (8 bảng chuẩn 3NF + `TaiKhoan` + `CaiDat`) |
| Triển khai | Vercel (frontend) · Render (backend) · Neon (PostgreSQL) |

```
.
├── database/
│   ├── init.sql                 # schema + dữ liệu mẫu (chạy lại = reset)
│   └── migrations/              # thay đổi cấu trúc không xóa dữ liệu (dùng cho DB đã deploy)
├── backend/
│   ├── src/
│   │   ├── index.js             # Express + Socket.io + CORS
│   │   ├── auth.js              # JWT + middleware RBAC
│   │   ├── qr.js                # sinh/kiểm tra QR token và mã 4 số
│   │   ├── checkin.js           # check-in + cộng điểm trong 1 transaction
│   │   ├── notify.js            # lưu thông báo + đẩy realtime
│   │   ├── db.js, util.js, env.js, initdb.js
│   │   └── routes/ auth.js · student.js · club.js · union.js · notifications.js
│   ├── Dockerfile, .env.example
├── frontend/
│   ├── src/
│   │   ├── api.js, auth.jsx, App.jsx, main.jsx, index.css
│   │   ├── components/          # ui.jsx · AdminLayout.jsx · Crud.jsx · EventCard.jsx · Account.jsx
│   │   └── pages/ Login · Register · Forgot · student/ · club/ · union/
│   ├── vercel.json, .env.example
└── render.yaml                  # blueprint Render (tùy chọn)
```

---

## 4. Chức năng theo vai trò

### Sinh viên (`STUDENT`) – giao diện như app di động
- **Đăng ký tài khoản** (MSSV + email khớp danh sách trường), **đổi mật khẩu**, **quên mật khẩu**.
- Xem sự kiện đã được duyệt và chưa kết thúc, **lọc theo CLB / học kỳ**, hiển thị số chỗ còn lại.
- **Đăng ký / hủy đăng ký** (hủy được trước giờ bắt đầu và khi chưa check-in). Hủy rồi vẫn đăng ký lại được.
- **Vé điện tử (E-Ticket)**: tên sự kiện, thời gian, địa điểm, mã vé `#023`. Trạng thái `Đã đăng ký` → sau khi check-in đổi thành `Đã tham gia +5đ`.
- **Check-in**: chọn sự kiện cần check-in → quét QR bằng camera **hoặc** nhập mã 4 số.
- **Vòng tròn tiến độ điểm rèn luyện** của học kỳ (vd `75/100đ – Xếp loại Tốt`) và lịch sử từng sự kiện.

### Admin CLB (`CLUB_ADMIN`)
- **Dashboard** CLB: thành viên, sự kiện, đăng ký, check-in (kèm % tăng trưởng so với tuần trước), biểu đồ.
- **Sự kiện** (dạng thẻ, có tab lọc **Tất cả / Đang diễn ra / Sắp diễn ra / Chờ duyệt / Đã kết thúc / 🗑 Đã hủy**): tạo / sửa / xóa (có validate), chọn CLB tổ chức. Sự kiện mới hoặc đã sửa cần Đoàn – Hội duyệt (mục 5.3); sự kiện đã hủy nằm riêng ở tab **Đã hủy** (xem mục 5.4).
- **Chuông thông báo** khi Đoàn – Hội duyệt, từ chối hoặc xử lý đề nghị hủy; **đổi mật khẩu** ở sidebar.
- **Thành viên CLB**: thêm theo MSSV, đổi vai trò (Chủ nhiệm, Phó chủ nhiệm, Thủ quỹ, Thành viên), đổi trạng thái, xóa.
- **Màn hình trình chiếu** (toàn màn hình): QR + mã 4 số cỡ lớn, thanh đếm ngược 60 giây, nút **Reset đổi mã**, **Đóng/Mở phiên check-in**, **Điểm danh thủ công** (nhập MSSV + ghi chú lý do).
- **Live Attendance Feed realtime**: tên + MSSV + giờ check-in trượt vào ngay khi sinh viên quét, bộ đếm nhảy `42/100`.
- **Xuất danh sách điểm danh**: Excel (có tiêu đề trường/CLB và cột chữ ký) và PDF (cửa sổ in của trình duyệt → "Lưu thành PDF").

### Cán bộ Đoàn – Hội (`UNION_ADMIN`)
- **Dashboard toàn trường** theo khoa / lớp / CLB, xuất báo cáo điểm rèn luyện Excel.
- **Sự kiện toàn trường** (cùng giao diện thẻ + tab lọc): **Duyệt / Từ chối** sự kiện mới hoặc đã sửa, **Duyệt hủy / Từ chối hủy**, tự tạo/sửa sự kiện cho bất kỳ CLB, **Hủy sự kiện**, và ở tab **Đã hủy**: **Khôi phục** hoặc **Xóa vĩnh viễn**.
- **Chuông thông báo** khi CLB tạo/sửa sự kiện hoặc gửi đề nghị hủy; **đổi mật khẩu** ở sidebar.
- CRUD **tài khoản & phân quyền**, **lớp/khoa**, **sinh viên** (có **Import Excel** và file mẫu), **CLB**.
- Cài đặt **học kỳ hiện hành** (điểm của lần check-in mới được ghi vào học kỳ này).

---

## 5. Luồng nghiệp vụ chính

### 5.1 Mã check-in (QR + mã 4 số)
- Admin bấm **Mở phiên check-in** → hệ thống sinh một *phiên mã*: QR và mã 4 số (vd `7751`) dùng chung, **hiệu lực 60 giây**.
- Hết hạn → QR bị phủ chữ "Mã đã hết hạn" và Admin bấm **Reset** để đổi mã mới. Mã cũ vô hiệu ngay lập tức.
- QR token: `IS003.<maSK>.<nonce>.<HMAC-SHA256(maBiMat của sự kiện, "maSK:nonce")>`. `nonce` tăng mỗi lần Reset nên ảnh chụp mã cũ không dùng được.
- Sinh viên nhập mã 4 số phải **chọn sự kiện trước**. Backend báo lỗi cụ thể: chưa đăng ký, chưa mở phiên, chưa bắt đầu, đã kết thúc, mã hết hạn, mã sai…
- Chống dò mã: sai quá **8 lần / phút** sẽ bị khóa tạm.

### 5.2 Check-in & cộng điểm (một transaction duy nhất)
1. Xác thực mã (QR hoặc 4 số), sự kiện đã duyệt, phiên đang mở, sự kiện đang diễn ra.
2. Khóa dòng `DangKy` (`FOR UPDATE`), yêu cầu trạng thái `Đã đăng ký`.
3. Kiểm tra `maDK` chưa có trong `CheckIn`.
4. Trong cùng transaction: `INSERT CheckIn` → đọc `SuKien.diemHoatDong` → `INSERT DiemRenLuyen` (học kỳ hiện hành). Lỗi bất kỳ ⇒ `ROLLBACK`.
5. Sau khi `COMMIT` mới phát sự kiện realtime sang màn hình Admin.

Sự kiện có `diemHoatDong = 0` vẫn check-in được nhưng không tạo dòng điểm (ràng buộc `soDiem > 0`).

### 5.3 Quy trình duyệt sự kiện
- Admin CLB **tạo** hoặc **sửa nội dung** ⇒ `Chờ duyệt`: sinh viên chưa thấy, chưa mở được phiên check-in. Bị `Từ chối` thì sửa lại và gửi duyệt lại.
- Admin CLB **hủy/xóa** ⇒ chỉ là *đề nghị hủy/xóa* (bản nháp chưa duyệt và chưa ai đăng ký thì xóa ngay).
- Đoàn – Hội **Duyệt hủy**: chưa ai đăng ký thì xóa hẳn; đã có đăng ký thì chuyển `Đã hủy` và giữ lịch sử điểm.
- Sự kiện do Đoàn – Hội tạo hoặc sửa được duyệt sẵn.

### 5.4 Thùng rác "Đã hủy"
- Sự kiện bị hủy (do Đoàn – Hội hủy hoặc duyệt đề nghị hủy của CLB) **không bị xóa**, mà chuyển sang tab riêng **🗑 Đã hủy**; tab "Tất cả" không còn hiển thị chúng. Đăng ký chưa check-in bị hủy theo, lịch sử điểm đã có được giữ nguyên.
- Đoàn – Hội có thể **Khôi phục** hoặc **Xóa vĩnh viễn** (kèm toàn bộ đăng ký/check-in/điểm của sự kiện). Admin CLB chỉ xem.

### 5.5 Thông báo
Chuông 🔔 trên thanh trên cùng của Admin CLB và Đoàn – Hội: Đoàn – Hội nhận thông báo khi CLB tạo/sửa/đề nghị hủy sự kiện; Admin CLB nhận khi sự kiện được duyệt, từ chối, khôi phục hoặc đề nghị hủy được xử lý. Thông báo được lưu DB (không mất khi offline) và đẩy realtime qua Socket.io.

### 5.6 Mật khẩu
- **Đổi mật khẩu**: nút chìa khóa (sinh viên, ở header) hoặc "Đổi mật khẩu" ở sidebar (admin); cần nhập mật khẩu hiện tại.
- **Quên mật khẩu** (sinh viên): trang `/forgot`, xác minh bằng MSSV + email trong danh sách trường rồi đặt mật khẩu mới. Admin CLB / Đoàn – Hội nhờ Đoàn – Hội đặt lại ở mục Tài khoản.

### 5.7 Điểm rèn luyện
- **Học kỳ** suy ra từ thời gian bằng hàm `fn_hocky()`: HK1 (tháng 9–1), HK2 (tháng 2–6), HK3 hè (tháng 7–8). Ví dụ `2026-2027-HK1`.
- **Xếp loại** (tối đa 100 điểm): ≥ 90 Xuất sắc · ≥ 65 Tốt · ≥ 50 Khá · ≥ 35 Trung bình · còn lại Yếu.

---

## 6. Cơ sở dữ liệu

PostgreSQL, 8 bảng chuẩn 3NF + 2 bảng hỗ trợ. Toàn bộ nằm trong [`database/init.sql`](database/init.sql).

| Bảng | Khóa / ràng buộc chính |
|---|---|
| `Lop` | `maLop` PK, `khoa` |
| `SinhVien` | `maSV` PK, `maLop` FK → `Lop`, `email` UNIQUE, `trangThai` |
| `CLB` | `maCLB` PK, `tenCLB`, `linhVuc`, `ngayThanhLap`, `trangThai` |
| `ThanhVienCLB` | PK (`maSV`, `maCLB`), `vaiTro`, `ngayThamGia`, `trangThai` |
| `SuKien` | `maSK` PK, `maCLB` FK; `thoiGianBatDau < thoiGianKetThuc`, `soLuongToiDa > 0`, `diemHoatDong >= 0` |
| `DangKy` | `maDK` PK; **partial unique index** (`maSV`,`maSK`) chỉ khi `trangThai = 'Đã đăng ký'` |
| `CheckIn` | `maCheckIn` PK, `maDK` FK **UNIQUE**, `maQR` **UNIQUE**, `thoiDiemCheckIn` |
| `DiemRenLuyen` | `maDiem` PK, `maCheckIn` FK **UNIQUE**, `hocKy`, `soDiem > 0`, `ngayGhiNhan` |
| `ThongBao` | thông báo cho Admin CLB / Đoàn – Hội (`role`, `maCLB`, `noiDung`, `daDoc`) |
| `TaiKhoan` | `username` UNIQUE, `passwordHash` (bcrypt), `role` ∈ {STUDENT, CLUB_ADMIN, UNION_ADMIN}, `maSV`/`maCLB` FK |
| `CaiDat` | cặp khóa–giá trị, lưu `hocKyHienHanh` |

**Các cột bổ sung ngoài thiết kế gốc:**
- `SuKien`: `maBiMat` (secret HMAC theo sự kiện), `phienCheckIn`, `maPhien`, `phienHetHan`, `phienNonce` (phiên mã check-in), `trangThaiDuyet`, `yeuCauHuy` (quy trình duyệt).
- `CheckIn`: `hinhThuc` (`QR` / `THUCONG`), `ghiChu` (lý do điểm danh thủ công).
- `CheckIn.maQR` lưu mã riêng cho từng lượt (`SK<id>-N<nonce>-DK<maDK>`) vì QR thật dùng chung cho cả phòng nên không thể UNIQUE.

---

## 7. Bảo mật & toàn vẹn dữ liệu

- **RBAC**: JWT + middleware `requireRole` cho từng nhóm route (`/api/student`, `/api/club`, `/api/union`). Sinh viên gọi API của CLB/Đoàn nhận `403`. Frontend có thêm route guard. Socket.io cũng yêu cầu JWT và chỉ `CLUB_ADMIN` mới join được phòng sự kiện.
- **Mật khẩu** băm bcrypt. Token JWT lưu ở `sessionStorage`, mỗi tab/cửa sổ đăng nhập một tài khoản riêng.
- **Chống đăng ký vượt chỗ**: khóa dòng `SuKien` khi đăng ký để không vượt `soLuongToiDa` khi nhiều người đăng ký cùng lúc.
- **Chống check-in trùng**: `CheckIn.maDK` UNIQUE + khóa dòng `DangKy` trong transaction.
- **CORS** chỉ cho phép domain trong `FRONTEND_URL`. Production **bắt buộc** có `JWT_SECRET`, thiếu thì backend không khởi động.
- Lỗi ràng buộc PostgreSQL được đổi thành thông báo tiếng Việt thân thiện.

---

## 8. Danh sách API

Tất cả bắt đầu bằng `/api`. Trừ `login` và `health`, mọi API cần header `Authorization: Bearer <token>`.

**Chung**
| Method | Đường dẫn | Mô tả |
|---|---|---|
| POST | `/auth/login` | Đăng nhập, trả JWT + thông tin người dùng |
| GET | `/auth/me` | Thông tin tài khoản hiện tại |
| GET | `/health` | Kiểm tra backend |

**Sinh viên** – `/student/*` (role `STUDENT`)
| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/filters` · `/events` | Danh mục lọc · sự kiện đang mở (query `clb`, `hocKy`) |
| POST | `/events/:maSK/register` | Đăng ký, sinh vé |
| DELETE | `/registrations/:maDK` | Hủy đăng ký |
| GET | `/tickets` · `/points` | Vé điện tử · điểm rèn luyện theo học kỳ |
| POST | `/checkin` | Body `{ token }` hoặc `{ code, maSK }` |

**Admin CLB** – `/club/*` (role `CLUB_ADMIN`)
| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET/POST/PUT/DELETE | `/members`, `/members/:maSV` | Quản lý thành viên; `GET /students/search?q=` tìm sinh viên |
| GET | `/clubs` | CLB đang hoạt động (chọn CLB khi tạo sự kiện) |
| GET/POST/PUT/DELETE | `/events`, `/events/:maSK` | CRUD sự kiện (tạo/sửa ⇒ chờ duyệt; xóa ⇒ đề nghị) |
| GET | `/events/:maSK/qr` | Mã hiện tại (QR token, mã 4 số, thời gian còn lại) |
| POST | `/events/:maSK/session` | Đóng/mở phiên check-in `{ open }` |
| POST | `/events/:maSK/reset` | Đổi mã mới (60 giây) |
| POST | `/events/:maSK/manual` | Điểm danh thủ công `{ maSV, ghiChu }` |
| GET | `/events/:maSK/attendance` · `/export.xlsx` | Danh sách điểm danh · xuất Excel |
| GET | `/stats` | Dashboard CLB |

**Đoàn – Hội** – `/union/*` (role `UNION_ADMIN`)
| Method | Đường dẫn | Mô tả |
|---|---|---|
| CRUD | `/accounts`, `/classes`, `/students`, `/clubs`, `/events` | Quản lý danh mục |
| POST | `/students/import` · GET `/students/template.xlsx` | Import Excel · file mẫu |
| POST | `/events/:id/review` | `{ action }`: `approve`, `reject`, `approve-cancel`, `reject-cancel`, `cancel`, `restore` |
| GET/PUT | `/settings` | Học kỳ hiện hành |
| GET | `/stats` · `/report.xlsx` | Dashboard toàn trường · báo cáo điểm rèn luyện |

**Realtime (Socket.io)**: client gửi `join(maSK)`; server phát `checkin` (thông tin sinh viên vừa check-in + `soDaCheckIn/soLuongToiDa`) và `session` (mở/đóng phiên).

---

## 9. Biến môi trường

**`backend/.env`** (mẫu: `backend/.env.example`)
| Biến | Mô tả |
|---|---|
| `PORT` | Cổng backend, mặc định `4000` |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL, vd `postgres://localhost:5432/is003` |
| `DATABASE_SSL` | `true` khi dùng database cloud (Neon, Supabase, Render…) |
| `JWT_SECRET` | Chuỗi bí mật ký JWT (bắt buộc khi `NODE_ENV=production`) |
| `FRONTEND_URL` | Domain frontend được phép gọi API, nhiều domain cách nhau bằng dấu phẩy |
| `SCHOOL_NAME` | Tên trường in trong file Excel |

**`frontend/.env`** (mẫu: `frontend/.env.example`)
| Biến | Mô tả |
|---|---|
| `VITE_API_URL` | URL backend khi deploy, không có dấu `/` cuối. Để trống khi chạy local |

---

## 10. Giao diện

- Phong cách SaaS hiện đại, font Plus Jakarta Sans, số liệu `tabular-nums`.
- **Light**: nền `#F4F6FA`, card trắng viền mảnh, bóng đa lớp. **Dark**: nền `#0B1120`, card kính mờ viền `white/10`.
- **Nút Sáng/Tối**: icon mặt trời ↔ mặt trăng xoay; khi bấm, theme **lan tỏa hình tròn từ vị trí nút** (View Transitions API), có fallback chuyển màu mượt cho trình duyệt cũ. Lưu `localStorage`, không bị nháy khi tải lại.
- Skeleton loading, toast (Sonner), hộp xác nhận dạng modal, hiệu ứng chuyển trang, hover nâng thẻ. Modal gắn vào `<body>` (portal) nên không bị cắt trên Safari.
- **Thẻ sự kiện** thống nhất giữa Admin CLB, Đoàn – Hội và Sinh viên: khối ngày, tiêu đề lớn, thời gian/địa điểm có icon, thanh tiến độ đăng ký.
- Mã nguồn tách theo không gian làm việc (lazy loading), bản tải đầu nhẹ.
- **Sinh viên**: thanh điều hướng nổi ở đáy, vé điện tử có đáy răng cưa, khung quét QR có tia laser.
- **Admin / Đoàn – Hội**: sidebar thu gọn được, thanh active, bảng có avatar chữ cái, badge có chấm (nhấp nháy khi "đang diễn ra"), dashboard bento với thẻ KPI.
- Màn trình chiếu QR có viền đập nhẹ và thanh đếm ngược mượt.

---

## 11. Test realtime bằng 2 cửa sổ

Mỗi cửa sổ đăng nhập một tài khoản riêng (token lưu `sessionStorage`).

**Cửa sổ trái – Admin CLB** (`adminclb`)
1. **Sự kiện** → chọn "Chuỗi workshop Lập trình Web với ReactJS" (Hội trường A-08.20) → **Trình chiếu QR**.
2. Bấm **Mở phiên check-in** → hiện QR + mã 4 số, đếm ngược 60 giây. Bấm **Toàn màn hình** nếu muốn chiếu.
3. Cột phải là **Live Attendance Feed** + bộ đếm `x/100`.

**Cửa sổ phải – Sinh viên** (`student`, thu hẹp cửa sổ cho giống điện thoại)
1. **Sự kiện** → **Đăng ký tham gia** → tab **Vé của tôi** thấy vé `Đã đăng ký`.
2. Tab **Check-in** → chọn sự kiện → quét QR **hoặc** nhập mã 4 số.
3. Kết quả: tên sinh viên nhảy sang Live Feed bên trái, bộ đếm tăng; vé đổi thành `Đã tham gia +5đ`; tab **Điểm RL** vòng tròn tăng từ 20 lên 25.

**Thử thêm:** đợi quá 60 giây (bị từ chối – hết hạn); bấm Reset rồi dùng mã cũ (bị từ chối); đóng phiên rồi check-in (bị từ chối); check-in lần 2 (bị chặn); **Điểm danh thủ công** bằng MSSV `SV002` / `SV003` (đã đăng ký sẵn) kèm ghi chú.

---

## 12. Deploy lên Internet

Kiến trúc: **Vercel** (frontend) ⇄ **Render** (backend + Socket.io) ⇄ **Neon** (PostgreSQL). Cả ba đều có gói miễn phí. Gói free của Render "ngủ" sau ~15 phút không truy cập.

### Bước 1 – Đẩy code lên GitHub
```bash
git init && git add . && git commit -m "IS003"      # .env đã nằm trong .gitignore
git branch -M main
git remote add origin https://github.com/<tai-khoan>/is003.git
git push -u origin main
```

### Bước 2 – Database trên Neon (hoặc Supabase)
> Database đã có sẵn dữ liệu và chỉ cần cập nhật cấu trúc? Chạy các file trong `database/migrations/` (an toàn, không xóa dữ liệu): `psql "<connection string>" -f database/migrations/001_thongbao.sql`.
1. Tạo project tại https://neon.tech, copy connection string dạng `postgres://…neon.tech/neondb?sslmode=require`.
2. Nạp schema và dữ liệu mẫu từ máy bạn (chạy 1 lần):
   ```bash
   cd backend && npm install
   DATABASE_URL="<connection string>" DATABASE_SSL=true npm run initdb
   ```

### Bước 3 – Backend trên Render
1. https://render.com → **New + → Web Service** → chọn repo.
2. **Root Directory** `backend` · **Build** `npm install` · **Start** `npm start` · Health check `/api/health`. (Hoặc dùng `render.yaml` qua Blueprint, hoặc `backend/Dockerfile` với build context là thư mục gốc.)
3. Biến môi trường:

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | connection string Neon |
   | `DATABASE_SSL` | `true` |
   | `JWT_SECRET` | chuỗi ngẫu nhiên dài |
   | `NODE_ENV` | `production` |
   | `FRONTEND_URL` | domain Vercel, vd `https://is003.vercel.app` |
   | `SCHOOL_NAME` | tên trường |

4. Deploy xong kiểm tra `…/api/health` trả `{"ok":true}`.

### Bước 4 – Frontend trên Vercel
1. https://vercel.com → **Add New → Project** → chọn repo, **Root Directory** `frontend`.
2. Biến môi trường `VITE_API_URL` = URL backend Render (không có `/` cuối). `vercel.json` đã có rewrite SPA nên F5 không bị 404.
3. Deploy → nhận link `https://<ten-du-an>.vercel.app`.

### Bước 5 – Nối Vercel ↔ Render
Đặt `FRONTEND_URL` trên Render đúng bằng link Vercel rồi Redeploy backend (CORS và Socket.io chỉ nhận domain này).

> Nếu dùng CLI: `gh`, `vercel`, `neonctl`, `render` đều có thể thực hiện các bước trên. Render CLI chưa sửa được biến môi trường của service có sẵn, muốn đổi thì sửa trên dashboard hoặc tạo lại service.

### Cập nhật sau này
1. **Đổi cấu trúc database?** Chạy file mới trong `database/migrations/` lên Neon trước (không xóa dữ liệu):
   ```bash
   psql "<connection string>" -f database/migrations/001_thongbao.sql
   ```
   (`npm run initdb` chỉ dùng cho database mới/trống vì nó xóa dữ liệu.)
2. **Backend**: push code lên GitHub nhánh `main` → Render tự deploy lại.
3. **Frontend**: nếu deploy bằng CLI thì chạy lại
   ```bash
   cd frontend && vercel deploy --prod --yes --build-env VITE_API_URL=https://<backend>.onrender.com
   ```
   (hoặc nối repo GitHub trong Vercel để tự động).

> Lưu ý: bản chạy trên máy (`localhost`) và bản online dùng **hai database riêng**, dữ liệu không tự đồng bộ.

---

## 13. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân & cách xử lý |
|---|---|
| **Sinh viên không thấy sự kiện vừa tạo** | Sự kiện đang `Chờ duyệt` → đăng nhập `doantruong` bấm **Duyệt**. Hoặc đã tạo ở nơi khác: **localhost và link online dùng hai database riêng**. |
| Check-in báo "chưa bắt đầu / đã kết thúc" | Sự kiện chỉ check-in được trong khoảng `thoiGianBatDau`–`thoiGianKetThuc`. Sửa thời gian sự kiện (và duyệt lại nếu cần). |
| Báo "Mã đã hết hạn" | Mã chỉ sống 60 giây → Admin bấm **Reset** để lấy mã mới. |
| Mã 4 số báo "chưa đăng ký" | Sinh viên phải đăng ký sự kiện trước, và chọn đúng sự kiện ở bước 1 trên tab Check-in. |
| Camera không hiện | Cấp quyền camera cho trình duyệt (cần `https` hoặc `localhost`); dùng ô nhập mã 4 số nếu không có camera. |
| Console báo lỗi CORS khi online | `FRONTEND_URL` trên Render sai/thiếu (đúng `https://…`, không có `/` cuối) → sửa rồi Redeploy. |
| Gọi API bị 404 khi online | Chưa đặt `VITE_API_URL` trên Vercel, hoặc quên deploy lại frontend sau khi đặt biến. |
| Lần đầu mở link online rất chậm | Render gói free đang "ngủ", chờ 30–60 giây. |
| Backend không khởi động ở production | Thiếu `JWT_SECRET` hoặc `DATABASE_URL` sai / thiếu `DATABASE_SSL=true`. |
| Sự kiện đã hủy đâu mất? | Nằm ở tab **🗑 Đã hủy** (không hiện trong "Tất cả"). Đoàn – Hội vào tab đó để **Khôi phục** hoặc xóa vĩnh viễn. |
| Đăng ký tài khoản báo "MSSV hoặc email không khớp" | MSSV và email phải có trong danh sách sinh viên. Nhờ Đoàn – Hội thêm hoặc import Excel rồi đăng ký lại. |
| Quên mật khẩu Admin CLB / Đoàn – Hội | Nhờ Đoàn – Hội đặt lại ở mục **Tài khoản & phân quyền**. |
| Thông báo không hiện sau khi deploy bản mới | Database cũ chưa có bảng `ThongBao` → chạy `database/migrations/001_thongbao.sql`. |
| Muốn đưa dữ liệu về ban đầu | `cd backend && npm run initdb` (xóa toàn bộ dữ liệu hiện có). |
