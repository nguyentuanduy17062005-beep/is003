const router = require('express').Router();
const bcrypt = require('bcryptjs');
const multer = require('multer');
const ExcelJS = require('exceljs');
const { all, one, query, tx, currentTerm } = require('../db');
const { authenticate, requireRole } = require('../auth');
const { wrap, HttpError, validateEvent } = require('../util');
const { notify } = require('../notify');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
router.use(authenticate, requireRole('UNION_ADMIN'));

// ---------- Tài khoản ----------
router.get('/accounts', wrap(async (req, res) => {
  res.json(await all('SELECT id, username, role, maSV, maCLB FROM TaiKhoan ORDER BY id'));
}));
router.post('/accounts', wrap(async (req, res) => {
  const { username, password, role, maSV, maCLB } = req.body;
  if (!username || !password || !role) throw new HttpError(400, 'Thiếu username, mật khẩu hoặc vai trò');
  if (String(password).length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự');
  await query('INSERT INTO TaiKhoan(username,passwordHash,role,maSV,maCLB) VALUES ($1,$2,$3,$4,$5)',
    [username.trim(), bcrypt.hashSync(String(password), 10), role, maSV || null, maCLB || null]);
  res.status(201).json({ ok: true });
}));
router.put('/accounts/:id', wrap(async (req, res) => {
  const { username, password, role, maSV, maCLB } = req.body;
  if (password && String(password).length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự');
  const r = await query(`UPDATE TaiKhoan SET username=$2, role=$3, maSV=$4, maCLB=$5, passwordHash=COALESCE($6,passwordHash) WHERE id=$1`,
    [req.params.id, username, role, maSV || null, maCLB || null, password ? bcrypt.hashSync(String(password), 10) : null]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy tài khoản');
  res.json({ ok: true });
}));
router.delete('/accounts/:id', wrap(async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'Không thể xóa chính tài khoản đang đăng nhập');
  await query('DELETE FROM TaiKhoan WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- Lớp ----------
router.get('/classes', wrap(async (req, res) => {
  res.json(await all('SELECT l.maLop, l.khoa, (SELECT COUNT(*) FROM SinhVien s WHERE s.maLop=l.maLop) AS soSV FROM Lop l ORDER BY l.maLop'));
}));
router.post('/classes', wrap(async (req, res) => {
  if (!req.body.maLop || !req.body.khoa) throw new HttpError(400, 'Thiếu mã lớp hoặc khoa');
  await query('INSERT INTO Lop(maLop,khoa) VALUES ($1,$2)', [req.body.maLop.trim(), req.body.khoa.trim()]);
  res.status(201).json({ ok: true });
}));
router.put('/classes/:id', wrap(async (req, res) => {
  await query('UPDATE Lop SET maLop=$2, khoa=$3 WHERE maLop=$1', [req.params.id, req.body.maLop, req.body.khoa]);
  res.json({ ok: true });
}));
router.delete('/classes/:id', wrap(async (req, res) => {
  await query('DELETE FROM Lop WHERE maLop=$1', [req.params.id]); res.json({ ok: true });
}));

// ---------- Sinh viên ----------
router.get('/students', wrap(async (req, res) => {
  res.json(await all('SELECT maSV, maLop, hoTen, email, trangThai FROM SinhVien ORDER BY maSV'));
}));
router.post('/students', wrap(async (req, res) => {
  const b = req.body;
  if (!b.maSV || !b.maLop || !b.hoTen || !b.email) throw new HttpError(400, 'Thiếu thông tin sinh viên');
  await query('INSERT INTO SinhVien(maSV,maLop,hoTen,email,trangThai) VALUES ($1,$2,$3,$4,COALESCE($5,\'Đang học\'))', [b.maSV.trim(), b.maLop, b.hoTen.trim(), b.email.trim(), b.trangThai || null]);
  res.status(201).json({ ok: true });
}));
router.put('/students/:id', wrap(async (req, res) => {
  const b = req.body;
  await query('UPDATE SinhVien SET maSV=$2, maLop=$3, hoTen=$4, email=$5, trangThai=$6 WHERE maSV=$1', [req.params.id, b.maSV, b.maLop, b.hoTen, b.email, b.trangThai]);
  res.json({ ok: true });
}));
router.delete('/students/:id', wrap(async (req, res) => {
  await query('DELETE FROM SinhVien WHERE maSV=$1', [req.params.id]); res.json({ ok: true });
}));
router.get('/students/template.xlsx', wrap(async (req, res) => {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('SinhVien');
  ws.addRow(['MSSV', 'Họ tên', 'Email', 'Mã lớp', 'Trạng thái']).font = { bold: true };
  ws.addRow(['2280600199', 'Nguyễn Văn Mẫu', '2280600199@hutech.edu.vn', '22DTHA1', 'Đang học']);
  ws.columns.forEach((c) => (c.width = 24));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="mau-import-sinh-vien.xlsx"');
  await wb.xlsx.write(res); res.end();
}));
// Import Excel: cột MSSV | Họ tên | Email | Mã lớp | Trạng thái. Cả file trong 1 transaction.
router.post('/students/import', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Chưa chọn file Excel');
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(req.file.buffer); } catch { throw new HttpError(400, 'File không phải .xlsx hợp lệ'); }
  const ws = wb.worksheets[0];
  const cell = (r, i) => { const v = r.getCell(i).value; return String((v && v.text) || (v && v.result) || v || '').trim(); };
  const rows = []; const errors = [];
  ws.eachRow((r, n) => {
    if (n === 1) return;
    const [maSV, hoTen, email, maLop, trangThai] = [1, 2, 3, 4, 5].map((i) => cell(r, i));
    if (!maSV && !hoTen) return;
    if (!maSV || !hoTen || !email || !maLop) return errors.push(`Dòng ${n}: thiếu dữ liệu bắt buộc`);
    rows.push({ maSV, hoTen, email, maLop, trangThai: ['Đang học', 'Bảo lưu', 'Đã tốt nghiệp'].includes(trangThai) ? trangThai : 'Đang học' });
  });
  if (errors.length) throw new HttpError(400, errors.slice(0, 5).join('; '));
  try {
    await tx(async (c) => {
      for (const s of rows) await query(
        `INSERT INTO SinhVien(maSV,maLop,hoTen,email,trangThai) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (maSV) DO UPDATE SET maLop=EXCLUDED.maLop, hoTen=EXCLUDED.hoTen, email=EXCLUDED.email, trangThai=EXCLUDED.trangThai`,
        [s.maSV, s.maLop, s.hoTen, s.email, s.trangThai], c);
    });
  } catch (e) {
    if (e.code === '23503') throw new HttpError(400, 'Có mã lớp chưa tồn tại — hãy tạo lớp trước khi import');
    if (e.code === '23505') throw new HttpError(400, 'Có email bị trùng với sinh viên khác');
    throw e;
  }
  res.json({ imported: rows.length });
}));

// ---------- CLB ----------
router.get('/clubs', wrap(async (req, res) => {
  res.json(await all(`SELECT c.maCLB, c.tenCLB, c.linhVuc, c.ngayThanhLap, c.trangThai,
    (SELECT COUNT(*) FROM ThanhVienCLB t WHERE t.maCLB=c.maCLB AND t.trangThai='Hoạt động') AS soThanhVien FROM CLB c ORDER BY c.maCLB`));
}));
router.post('/clubs', wrap(async (req, res) => {
  const b = req.body;
  if (!b.maCLB || !b.tenCLB || !b.linhVuc || !b.ngayThanhLap) throw new HttpError(400, 'Thiếu thông tin CLB');
  await query('INSERT INTO CLB(maCLB,tenCLB,linhVuc,ngayThanhLap,trangThai) VALUES ($1,$2,$3,$4,COALESCE($5,\'Hoạt động\'))', [b.maCLB.trim(), b.tenCLB, b.linhVuc, b.ngayThanhLap, b.trangThai || null]);
  res.status(201).json({ ok: true });
}));
router.put('/clubs/:id', wrap(async (req, res) => {
  const b = req.body;
  await query('UPDATE CLB SET maCLB=$2, tenCLB=$3, linhVuc=$4, ngayThanhLap=$5, trangThai=$6 WHERE maCLB=$1', [req.params.id, b.maCLB, b.tenCLB, b.linhVuc, b.ngayThanhLap, b.trangThai]);
  res.json({ ok: true });
}));
router.delete('/clubs/:id', wrap(async (req, res) => {
  await query('DELETE FROM CLB WHERE maCLB=$1', [req.params.id]); res.json({ ok: true });
}));

// ---------- Sự kiện (Đoàn – Hội tạo cho bất kỳ CLB) ----------
router.get('/events', wrap(async (req, res) => {
  res.json(await all(`SELECT s.maSK, s.maCLB, c.tenCLB, s.tenSK, s.thoiGianBatDau, s.thoiGianKetThuc, s.diaDiem, s.soLuongToiDa, s.diemHoatDong, s.trangThai, s.trangThaiDuyet, s.yeuCauHuy, s.phienCheckIn,
    (SELECT COUNT(*) FROM DangKy d WHERE d.maSK=s.maSK AND d.trangThai='Đã đăng ký') AS soDangKy,
    (SELECT COUNT(*) FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK WHERE d.maSK=s.maSK) AS soCheckIn
    FROM SuKien s JOIN CLB c ON c.maCLB=s.maCLB ORDER BY s.thoiGianBatDau DESC`));
}));
router.post('/events', wrap(async (req, res) => {
  const v = validateEvent(req.body);
  if (!req.body.maCLB) throw new HttpError(400, 'Hãy chọn CLB tổ chức');
  await query(`INSERT INTO SuKien(maCLB,tenSK,thoiGianBatDau,thoiGianKetThuc,diaDiem,soLuongToiDa,diemHoatDong,trangThaiDuyet) VALUES ($1,$2,$3,$4,$5,$6,$7,'Đã duyệt')`,
    [req.body.maCLB, v.tenSK, v.s, v.e, v.diaDiem, v.max, v.diem]);
  res.status(201).json({ ok: true });
}));
router.put('/events/:id', wrap(async (req, res) => {
  const v = validateEvent(req.body);
  const huy = req.body.trangThai === 'Đã hủy';
  await tx(async (c) => {
    await query(`UPDATE SuKien SET maCLB=$2,tenSK=$3,thoiGianBatDau=$4,thoiGianKetThuc=$5,diaDiem=$6,soLuongToiDa=$7,diemHoatDong=$8,trangThai=$9, trangThaiDuyet='Đã duyệt', yeuCauHuy=FALSE WHERE maSK=$1`,
      [req.params.id, req.body.maCLB, v.tenSK, v.s, v.e, v.diaDiem, v.max, v.diem, huy ? 'Đã hủy' : 'Hoạt động'], c);
    if (huy) await softCancel(Number(req.params.id), c);
  });
  res.json({ ok: true });
}));
async function softCancel(id, c) {
  await query(`UPDATE SuKien SET trangThai='Đã hủy', yeuCauHuy=FALSE, phienCheckIn=FALSE WHERE maSK=$1`, [id], c);
  await query(`UPDATE DangKy SET trangThai='Đã hủy' WHERE maSK=$1 AND trangThai='Đã đăng ký' AND maDK NOT IN (SELECT maDK FROM CheckIn)`, [id], c);
}
// Xét duyệt: approve | reject (sự kiện mới/sửa) · approve-cancel | reject-cancel (đề nghị hủy/xóa) · restore (khôi phục từ mục Đã hủy)
router.post('/events/:id/review', wrap(async (req, res) => {
  const id = Number(req.params.id), act = req.body.action;
  let msg = null, ev;
  await tx(async (c) => {
    ev = await one('SELECT * FROM SuKien WHERE maSK=$1 FOR UPDATE', [id], c);
    if (!ev) throw new HttpError(404, 'Không tìm thấy sự kiện');
    if (act === 'approve') { await query(`UPDATE SuKien SET trangThaiDuyet='Đã duyệt' WHERE maSK=$1`, [id], c); msg = `Sự kiện "${ev.tenSK}" đã được DUYỆT`; }
    else if (act === 'reject') { await query(`UPDATE SuKien SET trangThaiDuyet='Từ chối', phienCheckIn=FALSE WHERE maSK=$1`, [id], c); msg = `Sự kiện "${ev.tenSK}" bị TỪ CHỐI, hãy chỉnh sửa và gửi lại`; }
    else if (act === 'reject-cancel') { await query(`UPDATE SuKien SET yeuCauHuy=FALSE WHERE maSK=$1`, [id], c); msg = `Đề nghị hủy sự kiện "${ev.tenSK}" bị từ chối`; }
    else if (act === 'restore') { await query(`UPDATE SuKien SET trangThai='Hoạt động', yeuCauHuy=FALSE WHERE maSK=$1`, [id], c); msg = `Sự kiện "${ev.tenSK}" đã được khôi phục`; }
    else if (act === 'approve-cancel' || act === 'cancel') {
      // Hủy mềm: sự kiện chuyển vào mục "Đã hủy" (thùng rác) để còn khôi phục / giữ lịch sử điểm; đăng ký chưa check-in bị hủy
      await softCancel(id, c);
      msg = act === 'cancel' ? `Sự kiện "${ev.tenSK}" đã bị Đoàn – Hội HỦY` : `Đề nghị hủy sự kiện "${ev.tenSK}" đã được CHẤP NHẬN`;
    } else throw new HttpError(400, 'Hành động không hợp lệ');
  });
  await notify(req.app, { role: 'CLUB_ADMIN', maCLB: ev.maCLB, noiDung: msg, duongDan: '/club/events' });
  res.json({ ok: true });
}));
router.delete('/events/:id', wrap(async (req, res) => {
  await query('DELETE FROM SuKien WHERE maSK=$1', [req.params.id]); res.json({ ok: true });
}));

// ---------- Cài đặt học kỳ ----------
router.get('/settings', wrap(async (req, res) => {
  const hk = await all('SELECT DISTINCT hocKy FROM DiemRenLuyen UNION SELECT DISTINCT fn_hocky(thoiGianBatDau) FROM SuKien ORDER BY 1 DESC');
  res.json({ hocKyHienHanh: await currentTerm(), goiY: hk.map((x) => x.hocKy) });
}));
router.put('/settings', wrap(async (req, res) => {
  const hk = String(req.body.hocKyHienHanh || '').trim();
  if (!/^\d{4}-\d{4}-HK[1-3]$/.test(hk)) throw new HttpError(400, 'Học kỳ phải có dạng 2026-2027-HK1');
  await query(`UPDATE CaiDat SET giaTri=$1 WHERE khoa='hocKyHienHanh'`, [hk]);
  res.json({ hocKyHienHanh: hk });
}));

// ---------- Dashboard & báo cáo toàn trường ----------
router.get('/stats', wrap(async (req, res) => {
  const hocKy = req.query.hocKy || (await currentTerm());
  const kpi = await one(`SELECT (SELECT COUNT(*) FROM SinhVien) AS soSV, (SELECT COUNT(*) FROM CLB WHERE trangThai='Hoạt động') AS soThanhVien,
    (SELECT COUNT(*) FROM SuKien) AS soSuKien, (SELECT COUNT(*) FROM CheckIn) AS soCheckIn, (SELECT COUNT(*) FROM TaiKhoan) AS soTaiKhoan,
    (SELECT COALESCE(SUM(soDiem),0) FROM DiemRenLuyen WHERE hocKy=$1) AS tongDiem,
    (SELECT COUNT(*) FROM CheckIn WHERE thoiDiemCheckIn >= NOW() - INTERVAL '7 days') AS ciTuanNay,
    (SELECT COUNT(*) FROM CheckIn WHERE thoiDiemCheckIn >= NOW() - INTERVAL '14 days' AND thoiDiemCheckIn < NOW() - INTERVAL '7 days') AS ciTuanTruoc`, [hocKy]);
  const byKhoa = await all(`SELECT l.khoa AS ten, COUNT(DISTINCT sv.maSV) AS soSV, COALESCE(SUM(dr.soDiem),0) AS tongDiem
    FROM Lop l JOIN SinhVien sv ON sv.maLop=l.maLop LEFT JOIN DangKy d ON d.maSV=sv.maSV LEFT JOIN CheckIn ci ON ci.maDK=d.maDK
    LEFT JOIN DiemRenLuyen dr ON dr.maCheckIn=ci.maCheckIn AND dr.hocKy=$1 GROUP BY l.khoa ORDER BY l.khoa`, [hocKy]);
  const byLop = await all(`SELECT l.maLop AS ten, COUNT(DISTINCT sv.maSV) AS soSV, COALESCE(SUM(dr.soDiem),0) AS tongDiem
    FROM Lop l LEFT JOIN SinhVien sv ON sv.maLop=l.maLop LEFT JOIN DangKy d ON d.maSV=sv.maSV LEFT JOIN CheckIn ci ON ci.maDK=d.maDK
    LEFT JOIN DiemRenLuyen dr ON dr.maCheckIn=ci.maCheckIn AND dr.hocKy=$1 GROUP BY l.maLop ORDER BY l.maLop`, [hocKy]);
  const byClb = await all(`SELECT c.tenCLB AS ten, COUNT(DISTINCT s.maSK) AS soSuKien,
    COUNT(DISTINCT d.maDK) FILTER (WHERE d.trangThai='Đã đăng ký') AS soDangKy, COUNT(DISTINCT ci.maCheckIn) AS soCheckIn
    FROM CLB c LEFT JOIN SuKien s ON s.maCLB=c.maCLB LEFT JOIN DangKy d ON d.maSK=s.maSK LEFT JOIN CheckIn ci ON ci.maDK=d.maDK GROUP BY c.maCLB, c.tenCLB ORDER BY c.tenCLB`);
  res.json({ hocKy, kpi, byKhoa, byLop, byClb });
}));
router.get('/report.xlsx', wrap(async (req, res) => {
  const hocKy = req.query.hocKy || (await currentTerm());
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Điểm rèn luyện');
  ws.mergeCells('A1:G1'); ws.getCell('A1').value = `${process.env.SCHOOL_NAME || 'TRƯỜNG ĐẠI HỌC CÔNG NGHỆ TP.HCM (HUTECH)'} — BÁO CÁO ĐIỂM RÈN LUYỆN ${hocKy}`;
  ws.getCell('A1').font = { bold: true, size: 14 }; ws.getCell('A1').alignment = { horizontal: 'center' };
  ws.addRow(['STT', 'MSSV', 'Họ tên', 'Lớp', 'Khoa', 'Số sự kiện', 'Tổng điểm']).font = { bold: true };
  const rows = await all(`SELECT sv.maSV, sv.hoTen, sv.maLop, l.khoa, COUNT(dr.maDiem) AS soSuKien, COALESCE(SUM(dr.soDiem),0) AS tongDiem
    FROM SinhVien sv JOIN Lop l ON l.maLop=sv.maLop LEFT JOIN DangKy d ON d.maSV=sv.maSV LEFT JOIN CheckIn ci ON ci.maDK=d.maDK
    LEFT JOIN DiemRenLuyen dr ON dr.maCheckIn=ci.maCheckIn AND dr.hocKy=$1 GROUP BY sv.maSV, sv.hoTen, sv.maLop, l.khoa ORDER BY sv.maLop, sv.maSV`, [hocKy]);
  rows.forEach((r, i) => ws.addRow([i + 1, r.maSV, r.hoTen, r.maLop, r.khoa, r.soSuKien, r.tongDiem]));
  ws.columns.forEach((c) => (c.width = 20));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="bao-cao-${hocKy}.xlsx"`);
  await wb.xlsx.write(res); res.end();
}));

module.exports = router;
