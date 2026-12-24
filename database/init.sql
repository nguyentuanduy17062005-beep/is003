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

-- ===================== SEED (dữ liệu mẫu học thuật – HUTECH) =====================
INSERT INTO CaiDat VALUES ('hocKyHienHanh', fn_hocky(NOW()));

INSERT INTO Lop VALUES
 ('22DTHA1','Công nghệ thông tin'),('22DTHB2','Công nghệ thông tin'),
 ('23DQTA1','Quản trị kinh doanh'),('23DNNA1','Ngôn ngữ Anh'),('22DKTA1','Kế toán – Tài chính');

INSERT INTO SinhVien VALUES
 ('2280600101','22DTHA1','Nguyễn Văn An','2280600101@hutech.edu.vn','Đang học'),
 ('2280600102','22DTHA1','Trần Thị Bích Ngọc','2280600102@hutech.edu.vn','Đang học'),
 ('2280600103','22DTHA1','Lê Hoàng Minh','2280600103@hutech.edu.vn','Đang học'),
 ('2280600104','22DTHB2','Phạm Quốc Bảo','2280600104@hutech.edu.vn','Đang học'),
 ('2280600105','22DTHB2','Võ Thị Thu Hà','2280600105@hutech.edu.vn','Đang học'),
 ('2380300201','23DQTA1','Đặng Quốc Khánh','2380300201@hutech.edu.vn','Đang học'),
 ('2380300202','23DQTA1','Huỳnh Thị Mai Anh','2380300202@hutech.edu.vn','Đang học'),
 ('2380300203','23DQTA1','Bùi Thanh Tùng','2380300203@hutech.edu.vn','Đang học'),
 ('2380700301','23DNNA1','Ngô Thị Lan Anh','2380700301@hutech.edu.vn','Đang học'),
 ('2380700302','23DNNA1','Trịnh Minh Châu','2380700302@hutech.edu.vn','Đang học'),
 ('2280400401','22DKTA1','Lý Gia Huy','2280400401@hutech.edu.vn','Đang học'),
 ('2280400402','22DKTA1','Đoàn Thị Phương Thảo','2280400402@hutech.edu.vn','Đang học');

INSERT INTO CLB VALUES
 ('CLBTH','CLB Tin học HUTECH','Học thuật – Công nghệ','2012-10-20','Hoạt động'),
 ('CLBTN','CLB Tình nguyện HUTECH','Tình nguyện – Xã hội','2010-03-26','Hoạt động'),
 ('CLBTA','CLB Tiếng Anh HUTECH (HEC)','Ngoại ngữ – Kỹ năng','2014-09-15','Hoạt động');

INSERT INTO ThanhVienCLB(maSV,maCLB,vaiTro,ngayThamGia) VALUES
 ('2280600102','CLBTH','Chủ nhiệm','2024-09-10'),
 ('2280600103','CLBTH','Phó chủ nhiệm','2024-09-10'),
 ('2280600104','CLBTH','Thủ quỹ','2024-10-01'),
 ('2280600101','CLBTH','Thành viên','2025-02-20'),
 ('2280600105','CLBTH','Thành viên','2025-03-05'),
 ('2380300201','CLBTN','Chủ nhiệm','2023-09-01'),
 ('2380300202','CLBTN','Phó chủ nhiệm','2024-09-01'),
 ('2280600101','CLBTN','Thành viên','2025-03-15'),
 ('2280400401','CLBTN','Thành viên','2025-03-20'),
 ('2380700301','CLBTA','Chủ nhiệm','2024-02-10'),
 ('2380700302','CLBTA','Thành viên','2025-02-18'),
 ('2380300203','CLBTA','Thành viên','2025-03-01');

-- Mật khẩu demo: 123456 (bcrypt qua pgcrypto, tương thích bcryptjs)
INSERT INTO TaiKhoan(username,passwordHash,role,maSV,maCLB) VALUES
 ('student',   crypt('123456', gen_salt('bf',10)), 'STUDENT',    '2280600101', NULL),
 ('adminclb',  crypt('123456', gen_salt('bf',10)), 'CLUB_ADMIN', NULL,         'CLBTH'),
 ('doantruong',crypt('123456', gen_salt('bf',10)), 'UNION_ADMIN',NULL,         NULL);

-- 5 sự kiện: (1) đang diễn ra – test check-in ngay, (2)(4)(5) sắp diễn ra, (3) đã kết thúc (có điểm lịch sử). Mức điểm +5 / +10 / +15.
INSERT INTO SuKien(maCLB,tenSK,thoiGianBatDau,thoiGianKetThuc,diaDiem,soLuongToiDa,diemHoatDong) VALUES
 ('CLBTH','Chuỗi workshop Lập trình Web với ReactJS',                 NOW() - INTERVAL '1 hour',  NOW() + INTERVAL '7 days',                    'Hội trường A-08.20',           100,  5),
 ('CLBTH','Cuộc thi lập trình HUTECH Code Challenge 2026',            NOW() + INTERVAL '3 days',  NOW() + INTERVAL '3 days 8 hours',            'Phòng thực hành E-03.12',       60, 15),
 ('CLBTN','Hiến máu tình nguyện "Giọt hồng HUTECH"',                  NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days' + INTERVAL '4 hours','Sảnh tòa nhà A – Khu A',       200, 10),
 ('CLBTA','Cuộc thi Hùng biện tiếng Anh – English Speaking Contest',  NOW() + INTERVAL '5 days',  NOW() + INTERVAL '5 days 4 hours',            'Hội trường B-05.01',            80, 10),
 ('CLBTN','Chiến dịch Mùa Đông Ấm 2026 – Trao quà vùng cao',          NOW() + INTERVAL '10 days', NOW() + INTERVAL '10 days 10 hours',          'Cổng chính Cơ sở Điện Biên Phủ', 50, 15);

INSERT INTO DangKy(maSV,maSK) VALUES
 ('2280600102',1),('2280600103',1),('2280600104',1),   -- maDK 1-3: workshop đang diễn ra
 ('2280600101',3),('2280600105',3),('2380300201',3),('2380300202',3),  -- maDK 4-7: hiến máu (đã kết thúc)
 ('2280600103',2),('2380700301',4);                      -- maDK 8-9: sắp diễn ra
INSERT INTO CheckIn(maDK,maQR,thoiDiemCheckIn,hinhThuc) VALUES
 (4,'SK3-SEED-DK4', NOW() - INTERVAL '3 days' + INTERVAL '1 hour','QR'),
 (5,'SK3-SEED-DK5', NOW() - INTERVAL '3 days' + INTERVAL '90 minutes','QR'),
 (6,'SK3-SEED-DK6', NOW() - INTERVAL '3 days' + INTERVAL '2 hours','QR');
INSERT INTO DiemRenLuyen(maCheckIn,hocKy,soDiem)
 SELECT maCheckIn, (SELECT giaTri FROM CaiDat WHERE khoa='hocKyHienHanh'), 10 FROM CheckIn;
