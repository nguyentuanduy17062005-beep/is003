const router = require('express').Router();
const ExcelJS = require('exceljs');
const { all, one, query, tx, currentTerm } = require('../db');
const { authenticate, requireRole } = require('../auth');
const { wrap, HttpError, validateEvent } = require('../util');
const { makeToken, newCode, CODE_TTL_MS } = require('../qr');
const { performCheckIn } = require('../checkin');
const { notify } = require('../notify');
const toUnion = (req, noiDung) => notify(req.app, { role: 'UNION_ADMIN', noiDung, duongDan: '/union/events' });

router.use(authenticate, requireRole('CLUB_ADMIN'));

// Admin CLB được tạo/quản lý sự kiện của mọi CLB đang hoạt động (chọn CLB khi tạo)
async function myEvent(req, maSK = req.params.maSK) {
  const ev = await one('SELECT * FROM SuKien WHERE maSK=$1', [parseInt(maSK, 10)]);
  if (!ev) throw new HttpError(404, 'Không tìm thấy sự kiện');
  return ev;
}

// ---------- Thành viên ----------
router.get('/members', wrap(async (req, res) => {
  res.json(await all(
    `SELECT t.maSV, sv.hoTen, sv.maLop, sv.email, t.vaiTro, t.ngayThamGia, t.trangThai FROM ThanhVienCLB t
     JOIN SinhVien sv ON sv.maSV=t.maSV WHERE t.maCLB=$1 ORDER BY t.trangThai, sv.hoTen`, [req.user.maCLB]));
}));
router.get('/students/search', wrap(async (req, res) => {
  const q = `%${req.query.q || ''}%`;
  res.json(await all(`SELECT maSV, hoTen, maLop FROM SinhVien WHERE (maSV ILIKE $1 OR hoTen ILIKE $1) ORDER BY maSV LIMIT 10`, [q]));
}));
router.post('/members', wrap(async (req, res) => {
  const { maSV, vaiTro = 'Thành viên' } = req.body;
  if (!maSV) throw new HttpError(400, 'Thiếu MSSV');
  if (!(await one('SELECT 1 AS x FROM SinhVien WHERE maSV=$1', [maSV]))) throw new HttpError(404, 'MSSV không tồn tại');
  await query(`INSERT INTO ThanhVienCLB(maSV,maCLB,vaiTro) VALUES ($1,$2,$3)
               ON CONFLICT (maSV,maCLB) DO UPDATE SET trangThai='Hoạt động', vaiTro=EXCLUDED.vaiTro`, [maSV, req.user.maCLB, vaiTro]);
  res.status(201).json({ ok: true });
}));
router.put('/members/:maSV', wrap(async (req, res) => {
  const { vaiTro, trangThai } = req.body;
  const r = await query(`UPDATE ThanhVienCLB SET vaiTro=COALESCE($3,vaiTro), trangThai=COALESCE($4,trangThai) WHERE maSV=$1 AND maCLB=$2`,
    [req.params.maSV, req.user.maCLB, vaiTro || null, trangThai || null]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy thành viên');
  res.json({ ok: true });
}));
router.delete('/members/:maSV', wrap(async (req, res) => {
  await query('DELETE FROM ThanhVienCLB WHERE maSV=$1 AND maCLB=$2', [req.params.maSV, req.user.maCLB]);
  res.json({ ok: true });
}));

// ---------- Sự kiện ----------
const EVENT_SELECT = `SELECT s.maSK, s.maCLB, (SELECT tenCLB FROM CLB WHERE maCLB=s.maCLB) AS tenCLB, s.tenSK, s.thoiGianBatDau, s.thoiGianKetThuc, s.diaDiem, s.soLuongToiDa, s.diemHoatDong, s.trangThai, s.phienCheckIn, s.trangThaiDuyet, s.yeuCauHuy,
  (SELECT COUNT(*) FROM DangKy d WHERE d.maSK=s.maSK AND d.trangThai='Đã đăng ký') AS soDangKy,
  (SELECT COUNT(*) FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK WHERE d.maSK=s.maSK) AS soCheckIn
  FROM SuKien s`;

router.get('/events', wrap(async (req, res) => {
  res.json(await all(`${EVENT_SELECT} ORDER BY s.thoiGianBatDau DESC`));
}));
router.get('/events/:maSK', wrap(async (req, res) => {
  await myEvent(req);
  res.json(await one(`${EVENT_SELECT} WHERE s.maSK=$1`, [req.params.maSK]));
}));
router.get('/clubs', wrap(async (req, res) => {
  res.json(await all(`SELECT maCLB, tenCLB FROM CLB WHERE trangThai='Hoạt động' ORDER BY tenCLB`));
}));
async function clubOf(req) {
  const maCLB = req.body.maCLB || req.user.maCLB;
  if (!(await one(`SELECT 1 AS x FROM CLB WHERE maCLB=$1 AND trangThai='Hoạt động'`, [maCLB]))) throw new HttpError(400, 'CLB không tồn tại hoặc không hoạt động');
  return maCLB;
}
router.post('/events', wrap(async (req, res) => {
  const v = validateEvent(req.body); const maCLB = await clubOf(req);
  const ev = await one(`INSERT INTO SuKien(maCLB,tenSK,thoiGianBatDau,thoiGianKetThuc,diaDiem,soLuongToiDa,diemHoatDong,trangThaiDuyet) VALUES ($1,$2,$3,$4,$5,$6,$7,'Chờ duyệt') RETURNING maSK`,
    [maCLB, v.tenSK, v.s, v.e, v.diaDiem, v.max, v.diem]);
  await toUnion(req, `Sự kiện mới chờ duyệt: "${v.tenSK}"`);
  res.status(201).json(ev);
}));
router.put('/events/:maSK', wrap(async (req, res) => {
  const old = await myEvent(req);
  const v = validateEvent(req.body); const maCLB = await clubOf(req);
  const dangKy = (await one(`SELECT COUNT(*) AS n FROM DangKy WHERE maSK=$1 AND trangThai='Đã đăng ký'`, [old.maSK])).n;
  if (v.max < dangKy) throw new HttpError(400, `Số lượng tối đa không được nhỏ hơn số đã đăng ký (${dangKy})`);
  const changed = old.maCLB !== maCLB || old.tenSK !== v.tenSK || old.diaDiem !== v.diaDiem || +new Date(old.thoiGianBatDau) !== +v.s ||
    +new Date(old.thoiGianKetThuc) !== +v.e || old.soLuongToiDa !== v.max || old.diemHoatDong !== v.diem;
  // Sửa nội dung => phải được Đoàn – Hội duyệt lại. Chọn "Đã hủy" => chỉ gửi đề nghị hủy, chờ duyệt.
  const duyet = changed ? 'Chờ duyệt' : old.trangThaiDuyet;
  const huy = req.body.trangThai === 'Đã hủy' && old.trangThai !== 'Đã hủy';
  await query(`UPDATE SuKien SET maCLB=$2,tenSK=$3,thoiGianBatDau=$4,thoiGianKetThuc=$5,diaDiem=$6,soLuongToiDa=$7,diemHoatDong=$8,
               trangThaiDuyet=$9::varchar, yeuCauHuy=yeuCauHuy OR $10::boolean, phienCheckIn=CASE WHEN $9::varchar<>'Đã duyệt' THEN FALSE ELSE phienCheckIn END WHERE maSK=$1`,
    [old.maSK, maCLB, v.tenSK, v.s, v.e, v.diaDiem, v.max, v.diem, duyet, huy]);
  if (huy) await toUnion(req, `Đề nghị hủy sự kiện: "${old.tenSK}"`);
  else if (changed) await toUnion(req, `Sự kiện "${v.tenSK}" vừa được chỉnh sửa, cần duyệt lại`);
  res.json({ ok: true, message: huy ? 'Đã gửi đề nghị hủy, chờ Đoàn – Hội duyệt' : changed && old.trangThaiDuyet === 'Đã duyệt' ? 'Đã lưu. Sự kiện cần được Đoàn – Hội duyệt lại' : 'Đã lưu' });
}));
// Xóa: bản nháp chưa công khai & chưa có đăng ký => xóa ngay; còn lại => gửi đề nghị hủy/xóa để Đoàn – Hội duyệt
router.delete('/events/:maSK', wrap(async (req, res) => {
  const ev = await myEvent(req);
  const n = (await one('SELECT COUNT(*) AS n FROM DangKy WHERE maSK=$1', [ev.maSK])).n;
  if (ev.trangThaiDuyet !== 'Đã duyệt' && n === 0) {
    await query('DELETE FROM SuKien WHERE maSK=$1', [ev.maSK]);
    return res.json({ ok: true, message: 'Đã xóa sự kiện' });
  }
  await query('UPDATE SuKien SET yeuCauHuy=TRUE, phienCheckIn=FALSE WHERE maSK=$1', [ev.maSK]);
  await toUnion(req, `Đề nghị hủy/xóa sự kiện: "${ev.tenSK}"`);
  res.json({ ok: true, message: 'Đã gửi đề nghị hủy/xóa, chờ Đoàn – Hội duyệt' });
}));

// ---------- QR động & phiên check-in ----------
const sessionInfo = (ev) => ({ token: makeToken(ev), code: ev.maPhien, phienCheckIn: ev.phienCheckIn, expiresAt: ev.phienHetHan, msLeft: ev.phienHetHan ? Math.max(0, new Date(ev.phienHetHan) - Date.now()) : 0, ttlMs: CODE_TTL_MS });
router.get('/events/:maSK/qr', wrap(async (req, res) => {
  res.json(sessionInfo(await myEvent(req)));
}));
// Đổi mã mới (QR + mã 4 số), hiệu lực 60 giây
const rotate = async (maSK) => one(`UPDATE SuKien SET maPhien=$2, phienNonce=phienNonce+1, phienHetHan=NOW()+($3 * INTERVAL '1 millisecond') WHERE maSK=$1 RETURNING *`, [maSK, newCode(), CODE_TTL_MS]);
router.post('/events/:maSK/session', wrap(async (req, res) => {
  const ev = await myEvent(req);
  const open = !!req.body.open;
  if (open && ev.trangThai !== 'Hoạt động') throw new HttpError(409, 'Sự kiện đã bị hủy');
  if (open && ev.trangThaiDuyet !== 'Đã duyệt') throw new HttpError(409, 'Sự kiện chưa được Đoàn – Hội duyệt');
  await query('UPDATE SuKien SET phienCheckIn=$2 WHERE maSK=$1', [ev.maSK, open]);
  const cur = open ? await rotate(ev.maSK) : await one('SELECT * FROM SuKien WHERE maSK=$1', [ev.maSK]);
  req.app.get('io').to(`event:${ev.maSK}`).emit('session', { maSK: ev.maSK, open });
  res.json(sessionInfo(cur));
}));
router.post('/events/:maSK/reset', wrap(async (req, res) => {
  const ev = await myEvent(req);
  if (!ev.phienCheckIn) throw new HttpError(409, 'Hãy mở phiên check-in trước');
  res.json(sessionInfo(await rotate(ev.maSK)));
}));

// ---------- Điểm danh ----------
router.post('/events/:maSK/manual', wrap(async (req, res) => {
  const ev = await myEvent(req);
  const maSV = String(req.body.maSV || '').trim().toUpperCase();
  const ghiChu = String(req.body.ghiChu || '').trim();
  if (!maSV) throw new HttpError(400, 'Nhập MSSV');
  if (!ghiChu) throw new HttpError(400, 'Nhập ghi chú lý do (vd: hết pin điện thoại)');
  if (ev.trangThai !== 'Hoạt động') throw new HttpError(409, 'Sự kiện đã bị hủy');
  if (ev.trangThaiDuyet !== 'Đã duyệt') throw new HttpError(409, 'Sự kiện chưa được Đoàn – Hội duyệt');
  const r = await performCheckIn({ maSV, maSK: ev.maSK, hinhThuc: 'THUCONG', ghiChu, qrCode: `SK${ev.maSK}-MANUAL` });
  req.app.get('io').to(`event:${ev.maSK}`).emit('checkin', r);
  res.json(r);
}));
router.get('/events/:maSK/attendance', wrap(async (req, res) => {
  const ev = await myEvent(req);
  res.json({ event: ev, rows: await attendanceRows(ev.maSK) });
}));
const attendanceRows = (maSK) => all(
  `SELECT sv.maSV, sv.hoTen, sv.maLop, ci.thoiDiemCheckIn, ci.hinhThuc, ci.ghiChu, dr.soDiem
   FROM DangKy d JOIN SinhVien sv ON sv.maSV=d.maSV LEFT JOIN CheckIn ci ON ci.maDK=d.maDK LEFT JOIN DiemRenLuyen dr ON dr.maCheckIn=ci.maCheckIn
   WHERE d.maSK=$1 AND d.trangThai='Đã đăng ký' ORDER BY ci.thoiDiemCheckIn NULLS LAST, sv.hoTen`, [maSK]);

// Xuất Excel có tiêu đề trường/CLB và cột chữ ký
router.get('/events/:maSK/export.xlsx', wrap(async (req, res) => {
  const ev = await myEvent(req);
  const club = await one('SELECT tenCLB FROM CLB WHERE maCLB=$1', [ev.maCLB]);
  const rows = (await attendanceRows(ev.maSK)).filter((r) => r.thoiDiemCheckIn);
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Điểm danh');
  ws.columns = [{ width: 6 }, { width: 14 }, { width: 28 }, { width: 10 }, { width: 20 }, { width: 14 }, { width: 24 }, { width: 22 }];
  const title = (r, text, size, bold) => { ws.mergeCells(r, 1, r, 8); const c = ws.getCell(r, 1); c.value = text; c.font = { size, bold }; c.alignment = { horizontal: 'center' }; };
  title(1, process.env.SCHOOL_NAME || 'TRƯỜNG ĐẠI HỌC CÔNG NGHỆ TP.HCM (HUTECH)', 13, true);
  title(2, club.tenCLB.toUpperCase(), 13, true);
  title(3, 'DANH SÁCH ĐIỂM DANH SỰ KIỆN', 15, true);
  title(4, `${ev.tenSK} — ${ev.diaDiem} — ${new Date(ev.thoiGianBatDau).toLocaleString('vi-VN')}`, 11, false);
  const head = ws.addRow([]); head.values = ['STT', 'MSSV', 'Họ và tên', 'Lớp', 'Thời gian check-in', 'Hình thức', 'Ghi chú', 'Chữ ký']; // dòng 5
  head.font = { bold: true }; head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDE7FF' } }; c.alignment = { horizontal: 'center' }; });
  rows.forEach((r, i) => ws.addRow([i + 1, r.maSV, r.hoTen, r.maLop, new Date(r.thoiDiemCheckIn).toLocaleString('vi-VN'), r.hinhThuc === 'QR' ? 'Quét QR' : 'Thủ công', r.ghiChu || '', '']));
  ws.eachRow((row, n) => { if (n >= 5) { row.height = n === 5 ? 22 : 30; row.eachCell({ includeEmpty: true }, (c) => { c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }; c.alignment = { vertical: 'middle', horizontal: c.col === 3 ? 'left' : 'center' }; }); } });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="diem-danh-SK${ev.maSK}.xlsx"`);
  await wb.xlsx.write(res); res.end();
}));

// ---------- Dashboard CLB ----------
router.get('/stats', wrap(async (req, res) => {
  const maCLB = req.user.maCLB;
  const hocKy = await currentTerm();
  const kpi = await one(
    `SELECT (SELECT COUNT(*) FROM ThanhVienCLB WHERE maCLB=$1 AND trangThai='Hoạt động') AS soThanhVien,
            (SELECT COUNT(*) FROM SuKien WHERE maCLB=$1) AS soSuKien,
            (SELECT COUNT(*) FROM DangKy d JOIN SuKien s ON s.maSK=d.maSK WHERE s.maCLB=$1 AND d.trangThai='Đã đăng ký') AS soDangKy,
            (SELECT COUNT(*) FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK JOIN SuKien s ON s.maSK=d.maSK WHERE s.maCLB=$1) AS soCheckIn,
            (SELECT COALESCE(SUM(dr.soDiem),0) FROM DiemRenLuyen dr JOIN CheckIn ci ON ci.maCheckIn=dr.maCheckIn JOIN DangKy d ON d.maDK=ci.maDK
               JOIN SuKien s ON s.maSK=d.maSK WHERE s.maCLB=$1 AND dr.hocKy=$2) AS tongDiem,
            (SELECT COUNT(*) FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK JOIN SuKien s ON s.maSK=d.maSK WHERE s.maCLB=$1 AND ci.thoiDiemCheckIn >= NOW() - INTERVAL '7 days') AS ciTuanNay,
            (SELECT COUNT(*) FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK JOIN SuKien s ON s.maSK=d.maSK WHERE s.maCLB=$1 AND ci.thoiDiemCheckIn >= NOW() - INTERVAL '14 days' AND ci.thoiDiemCheckIn < NOW() - INTERVAL '7 days') AS ciTuanTruoc`, [maCLB, hocKy]);
  const perEvent = await all(
    `SELECT s.maSK, s.tenSK, (SELECT COUNT(*) FROM DangKy d WHERE d.maSK=s.maSK AND d.trangThai='Đã đăng ký') AS soDangKy,
            (SELECT COUNT(*) FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK WHERE d.maSK=s.maSK) AS soCheckIn
     FROM SuKien s WHERE s.maCLB=$1 AND s.trangThai='Hoạt động' ORDER BY s.thoiGianBatDau`, [maCLB]);
  const roles = await all(`SELECT vaiTro AS ten, COUNT(*) AS soSV FROM ThanhVienCLB WHERE maCLB=$1 AND trangThai='Hoạt động' GROUP BY vaiTro`, [maCLB]);
  res.json({ hocKy, kpi, perEvent, roles });
}));

module.exports = router;
