-- IS003 - Hệ thống quản lý đoàn viên, CLB và hoạt động phong trào
-- PostgreSQL. 8 bảng chuẩn 3NF + TaiKhoan (đăng nhập) + CaiDat (cấu hình học kỳ hiện hành).
-- Chạy lại file này sẽ XÓA và tạo mới toàn bộ dữ liệu.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS ThongBao, DiemRenLuyen, CheckIn, DangKy, SuKien, ThanhVienCLB, TaiKhoan, CaiDat, CLB, SinhVien, Lop CASCADE;
DROP FUNCTION IF EXISTS fn_hocky(timestamptz);

-- Học kỳ suy ra từ thời gian: HK1 (09-01), HK2 (02-06), HK3/hè (07-08). Vd: 2026-2027-HK1
CREATE FUNCTION fn_hocky(t timestamptz) RETURNS text AS $$
DECLARE y int := EXTRACT(YEAR FROM t AT TIME ZONE 'Asia/Ho_Chi_Minh');
        m int := EXTRACT(MONTH FROM t AT TIME ZONE 'Asia/Ho_Chi_Minh');
BEGIN
  IF m >= 9 THEN RETURN y || '-' || (y+1) || '-HK1';
  ELSIF m = 1 THEN RETURN (y-1) || '-' || y || '-HK1';
  ELSIF m <= 6 THEN RETURN (y-1) || '-' || y || '-HK2';
  ELSE RETURN (y-1) || '-' || y || '-HK3';
  END IF;
END; $$ LANGUAGE plpgsql IMMUTABLE;

CREATE TABLE Lop (
  maLop VARCHAR(20) PRIMARY KEY,
  khoa  VARCHAR(100) NOT NULL
);

CREATE TABLE SinhVien (
  maSV VARCHAR(20) PRIMARY KEY,
  maLop VARCHAR(20) NOT NULL REFERENCES Lop(maLop) ON UPDATE CASCADE,
  hoTen VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  trangThai VARCHAR(20) NOT NULL DEFAULT 'Đang học' CHECK (trangThai IN ('Đang học','Bảo lưu','Đã tốt nghiệp'))
);

CREATE TABLE CLB (
  maCLB VARCHAR(20) PRIMARY KEY,
  tenCLB VARCHAR(150) NOT NULL,
  linhVuc VARCHAR(100) NOT NULL,
  ngayThanhLap DATE NOT NULL,
  trangThai VARCHAR(20) NOT NULL DEFAULT 'Hoạt động' CHECK (trangThai IN ('Hoạt động','Tạm dừng','Giải thể'))
);

CREATE TABLE ThanhVienCLB (
  maSV VARCHAR(20) NOT NULL REFERENCES SinhVien(maSV) ON UPDATE CASCADE ON DELETE CASCADE,
  maCLB VARCHAR(20) NOT NULL REFERENCES CLB(maCLB) ON UPDATE CASCADE ON DELETE CASCADE,
  vaiTro VARCHAR(30) NOT NULL DEFAULT 'Thành viên' CHECK (vaiTro IN ('Chủ nhiệm','Phó chủ nhiệm','Thủ quỹ','Thành viên')),
  ngayThamGia DATE NOT NULL DEFAULT CURRENT_DATE,
  trangThai VARCHAR(20) NOT NULL DEFAULT 'Hoạt động' CHECK (trangThai IN ('Hoạt động','Đã rời')),
  PRIMARY KEY (maSV, maCLB)
);

CREATE TABLE SuKien (
  maSK SERIAL PRIMARY KEY,
  maCLB VARCHAR(20) NOT NULL REFERENCES CLB(maCLB) ON UPDATE CASCADE,
  tenSK VARCHAR(200) NOT NULL,
  thoiGianBatDau TIMESTAMPTZ NOT NULL,
  thoiGianKetThuc TIMESTAMPTZ NOT NULL,
  diaDiem VARCHAR(200) NOT NULL,
  soLuongToiDa INT NOT NULL CHECK (soLuongToiDa > 0),
  diemHoatDong INT NOT NULL DEFAULT 0 CHECK (diemHoatDong >= 0),
  trangThai VARCHAR(20) NOT NULL DEFAULT 'Hoạt động' CHECK (trangThai IN ('Hoạt động','Đã hủy')),
  -- Cấu hình QR động: secret riêng theo sự kiện + cờ đóng/mở phiên check-in
  maBiMat CHAR(32) NOT NULL DEFAULT encode(gen_random_bytes(16),'hex'),
  phienCheckIn BOOLEAN NOT NULL DEFAULT FALSE,
  -- Quy trình duyệt: Admin CLB tạo/sửa => 'Chờ duyệt'; Đoàn – Hội xét duyệt. yeuCauHuy = Admin CLB đề nghị hủy/xóa, chờ Đoàn – Hội đồng ý
  trangThaiDuyet VARCHAR(20) NOT NULL DEFAULT 'Đã duyệt' CHECK (trangThaiDuyet IN ('Chờ duyệt','Đã duyệt','Từ chối')),
  yeuCauHuy BOOLEAN NOT NULL DEFAULT FALSE,
  -- Phiên mã check-in hiện tại: mã 4 số + hạn 60s + nonce (tăng khi Reset => QR cũ vô hiệu)
  maPhien CHAR(4),
  phienHetHan TIMESTAMPTZ,
  phienNonce INT NOT NULL DEFAULT 0,
  CHECK (thoiGianBatDau < thoiGianKetThuc)
);

CREATE TABLE DangKy (
  maDK SERIAL PRIMARY KEY,
  maSV VARCHAR(20) NOT NULL REFERENCES SinhVien(maSV) ON UPDATE CASCADE,
  maSK INT NOT NULL REFERENCES SuKien(maSK) ON DELETE CASCADE,
  thoiDiemDangKy TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trangThai VARCHAR(20) NOT NULL DEFAULT 'Đã đăng ký' CHECK (trangThai IN ('Đã đăng ký','Đã hủy'))
);
-- Chỉ unique khi đang 'Đã đăng ký' => hủy rồi vẫn đăng ký lại được
CREATE UNIQUE INDEX ux_dangky_active ON DangKy(maSV, maSK) WHERE trangThai = 'Đã đăng ký';

CREATE TABLE CheckIn (
  maCheckIn SERIAL PRIMARY KEY,
  maDK INT NOT NULL UNIQUE REFERENCES DangKy(maDK) ON DELETE CASCADE,
  maQR VARCHAR(100) NOT NULL UNIQUE,
  thoiDiemCheckIn TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hinhThuc VARCHAR(10) NOT NULL DEFAULT 'QR' CHECK (hinhThuc IN ('QR','THUCONG')),
  ghiChu VARCHAR(255)
);

CREATE TABLE DiemRenLuyen (
  maDiem SERIAL PRIMARY KEY,
  maCheckIn INT NOT NULL UNIQUE REFERENCES CheckIn(maCheckIn) ON DELETE CASCADE,
  hocKy VARCHAR(20) NOT NULL,
  soDiem INT NOT NULL CHECK (soDiem > 0),
  ngayGhiNhan TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE TaiKhoan (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  passwordHash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('STUDENT','CLUB_ADMIN','UNION_ADMIN')),
  maSV VARCHAR(20) REFERENCES SinhVien(maSV) ON UPDATE CASCADE ON DELETE CASCADE,
  maCLB VARCHAR(20) REFERENCES CLB(maCLB) ON UPDATE CASCADE ON DELETE CASCADE,
  CHECK (role <> 'STUDENT' OR maSV IS NOT NULL),
  CHECK (role <> 'CLUB_ADMIN' OR maCLB IS NOT NULL)
);

CREATE TABLE CaiDat (
  khoa VARCHAR(50) PRIMARY KEY,
  giaTri VARCHAR(100) NOT NULL
);

-- Thông báo (duyệt sự kiện...) cho Admin CLB / Đoàn – Hội
CREATE TABLE ThongBao (
  maTB SERIAL PRIMARY KEY,
  role VARCHAR(20) NOT NULL CHECK (role IN ('CLUB_ADMIN','UNION_ADMIN')),
  maCLB VARCHAR(20) REFERENCES CLB(maCLB) ON UPDATE CASCADE ON DELETE CASCADE,
  noiDung VARCHAR(300) NOT NULL,
  duongDan VARCHAR(100),
  daDoc BOOLEAN NOT NULL DEFAULT FALSE,
  thoiDiem TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_thongbao_dest ON ThongBao(role, maCLB, daDoc);

CREATE INDEX ix_dangky_sk ON DangKy(maSK);
CREATE INDEX ix_sukien_clb ON SuKien(maCLB);

-- ===================== SEED =====================
INSERT INTO CaiDat VALUES ('hocKyHienHanh', fn_hocky(NOW()));

INSERT INTO Lop VALUES ('IT01','Công nghệ thông tin'),('IT02','Công nghệ thông tin'),('KT01','Kinh tế'),('NN01','Ngoại ngữ');

INSERT INTO SinhVien VALUES
 ('SV001','IT01','Nguyễn Văn An','an.nv@student.edu.vn','Đang học'),
 ('SV002','IT01','Trần Thị Bình','binh.tt@student.edu.vn','Đang học'),
 ('SV003','IT02','Lê Hoàng Cường','cuong.lh@student.edu.vn','Đang học'),
 ('SV004','KT01','Phạm Minh Dung','dung.pm@student.edu.vn','Đang học'),
 ('SV005','KT01','Võ Thanh Hà','ha.vt@student.edu.vn','Đang học'),
 ('SV006','NN01','Đặng Quốc Khánh','khanh.dq@student.edu.vn','Đang học');

INSERT INTO CLB VALUES
 ('CLBIT','CLB Lập trình & Công nghệ','Học thuật – Công nghệ','2018-09-15','Hoạt động'),
 ('CLBTN','CLB Thanh niên Tình nguyện','Tình nguyện – Xã hội','2015-03-26','Hoạt động');

INSERT INTO ThanhVienCLB(maSV,maCLB,vaiTro,ngayThamGia) VALUES
 ('SV002','CLBIT','Chủ nhiệm','2024-09-10'),
 ('SV001','CLBIT','Thành viên','2025-02-20'),
 ('SV003','CLBIT','Phó chủ nhiệm','2024-09-10'),
 ('SV004','CLBIT','Thủ quỹ','2024-10-01'),
 ('SV005','CLBTN','Chủ nhiệm','2023-09-01'),
 ('SV006','CLBTN','Thành viên','2025-03-01'),
 ('SV001','CLBTN','Thành viên','2025-03-15');

-- Mật khẩu demo: 123456 (bcrypt qua pgcrypto, tương thích bcryptjs)
INSERT INTO TaiKhoan(username,passwordHash,role,maSV,maCLB) VALUES
 ('student',   crypt('123456', gen_salt('bf',10)), 'STUDENT',    'SV001', NULL),
 ('adminclb',  crypt('123456', gen_salt('bf',10)), 'CLUB_ADMIN', NULL,    'CLBIT'),
 ('doantruong',crypt('123456', gen_salt('bf',10)), 'UNION_ADMIN',NULL,    NULL);

-- 3 sự kiện: (1) đang diễn ra – test check-in ngay, (2) sắp diễn ra, (3) đã kết thúc (có điểm lịch sử)
INSERT INTO SuKien(maCLB,tenSK,thoiGianBatDau,thoiGianKetThuc,diaDiem,soLuongToiDa,diemHoatDong) VALUES
 ('CLBIT','Workshop Lập trình Web với React', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '7 days', 'Hội trường A – Tầng 3', 100, 5),
 ('CLBIT','Hackathon IT Day 2026',            NOW() + INTERVAL '3 days', NOW() + INTERVAL '3 days 8 hours', 'Phòng Lab 5.2', 50, 10),
 ('CLBTN','Ngày hội hiến máu nhân đạo',       NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days' + INTERVAL '4 hours', 'Sân trường', 200, 20);

INSERT INTO DangKy(maSV,maSK) VALUES ('SV002',1),('SV003',1),('SV001',3),('SV005',3);
INSERT INTO CheckIn(maDK,maQR,thoiDiemCheckIn,hinhThuc) VALUES
 (3,'SK3-SEED-DK3', NOW() - INTERVAL '3 days' + INTERVAL '1 hour','QR');
INSERT INTO DiemRenLuyen(maCheckIn,hocKy,soDiem) VALUES (1, (SELECT giaTri FROM CaiDat WHERE khoa='hocKyHienHanh'), 20);
