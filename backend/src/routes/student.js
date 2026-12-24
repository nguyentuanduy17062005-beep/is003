const router = require('express').Router();
const { all, one, tx, currentTerm } = require('../db');
const { authenticate, requireRole } = require('../auth');
const { wrap, HttpError, rating } = require('../util');
const { parseToken, verifyToken, expired } = require('../qr');
const { performCheckIn } = require('../checkin');

router.use(authenticate, requireRole('STUDENT'));

// Danh mục để lọc
router.get('/filters', wrap(async (req, res) => {
  const clbs = await all(`SELECT maCLB, tenCLB FROM CLB WHERE trangThai='Hoạt động' ORDER BY tenCLB`);
  const hk = await all(`SELECT DISTINCT fn_hocky(thoiGianBatDau) AS hocKy FROM SuKien ORDER BY 1 DESC`);
  res.json({ clbs, hocKy: hk.map((x) => x.hocKy), hocKyHienHanh: await currentTerm() });
}));

// Sự kiện đang mở + số chỗ còn lại + trạng thái đăng ký của tôi
router.get('/events', wrap(async (req, res) => {
  const { clb, hocKy } = req.query;
  const rows = await all(
    `SELECT s.maSK, s.maCLB, c.tenCLB, s.tenSK, s.thoiGianBatDau, s.thoiGianKetThuc, s.diaDiem, s.soLuongToiDa, s.diemHoatDong,
            fn_hocky(s.thoiGianBatDau) AS hocKy,
            (SELECT COUNT(*) FROM DangKy d WHERE d.maSK=s.maSK AND d.trangThai='Đã đăng ký') AS soDaDangKy,
            me.maDK AS maDKHienTai
     FROM SuKien s JOIN CLB c ON c.maCLB=s.maCLB
     LEFT JOIN DangKy me ON me.maSK=s.maSK AND me.maSV=$1 AND me.trangThai='Đã đăng ký'
     WHERE s.trangThai='Hoạt động' AND s.trangThaiDuyet='Đã duyệt' AND s.thoiGianKetThuc > NOW()
       AND ($2::text IS NULL OR s.maCLB=$2) AND ($3::text IS NULL OR fn_hocky(s.thoiGianBatDau)=$3)
     ORDER BY s.thoiGianBatDau`, [req.user.maSV, clb || null, hocKy || null]);
  res.json(rows.map((r) => ({ ...r, soCho: r.soLuongToiDa - r.soDaDangKy })));
}));

// Đăng ký -> sinh vé điện tử
router.post('/events/:maSK/register', wrap(async (req, res) => {
  const maSK = parseInt(req.params.maSK, 10);
  const dk = await tx(async (c) => {
    const sk = await one('SELECT * FROM SuKien WHERE maSK=$1 FOR UPDATE', [maSK], c); // khóa để đếm chỗ chính xác
    if (!sk || sk.trangThai !== 'Hoạt động' || sk.trangThaiDuyet !== 'Đã duyệt') throw new HttpError(404, 'Sự kiện không tồn tại hoặc đã hủy');
    if (new Date(sk.thoiGianKetThuc) <= new Date()) throw new HttpError(409, 'Sự kiện đã kết thúc');
    const n = await one(`SELECT COUNT(*) AS n FROM DangKy WHERE maSK=$1 AND trangThai='Đã đăng ký'`, [maSK], c);
    if (n.n >= sk.soLuongToiDa) throw new HttpError(409, 'Sự kiện đã hết chỗ');
    if (await one(`SELECT 1 AS x FROM DangKy WHERE maSK=$1 AND maSV=$2 AND trangThai='Đã đăng ký'`, [maSK, req.user.maSV], c))
      throw new HttpError(409, 'Bạn đã đăng ký sự kiện này');
    return one('INSERT INTO DangKy(maSV,maSK) VALUES ($1,$2) RETURNING maDK', [req.user.maSV, maSK], c);
  });
  res.status(201).json(dk);
}));

// Hủy đăng ký (chỉ trước giờ bắt đầu & khi chưa check-in)
router.delete('/registrations/:maDK', wrap(async (req, res) => {
  await tx(async (c) => {
    const d = await one(
      `SELECT d.maDK, s.thoiGianBatDau, ci.maCheckIn FROM DangKy d JOIN SuKien s ON s.maSK=d.maSK
       LEFT JOIN CheckIn ci ON ci.maDK=d.maDK WHERE d.maDK=$1 AND d.maSV=$2 AND d.trangThai='Đã đăng ký' FOR UPDATE OF d`,
      [req.params.maDK, req.user.maSV], c);
    if (!d) throw new HttpError(404, 'Không tìm thấy vé');
    if (d.maCheckIn) throw new HttpError(409, 'Đã check-in, không thể hủy');
    if (new Date(d.thoiGianBatDau) <= new Date()) throw new HttpError(409, 'Đã quá hạn hủy đăng ký (sự kiện đã bắt đầu)');
    await c.query(`UPDATE DangKy SET trangThai='Đã hủy' WHERE maDK=$1`, [d.maDK]);
  });
  res.json({ ok: true });
}));

// Vé điện tử của tôi
router.get('/tickets', wrap(async (req, res) => {
  const rows = await all(
    `SELECT d.maDK, d.thoiDiemDangKy, s.maSK, s.tenSK, s.thoiGianBatDau, s.thoiGianKetThuc, s.diaDiem, s.diemHoatDong, c.tenCLB,
            ci.thoiDiemCheckIn, dr.soDiem
     FROM DangKy d JOIN SuKien s ON s.maSK=d.maSK JOIN CLB c ON c.maCLB=s.maCLB
     LEFT JOIN CheckIn ci ON ci.maDK=d.maDK LEFT JOIN DiemRenLuyen dr ON dr.maCheckIn=ci.maCheckIn
     WHERE d.maSV=$1 AND d.trangThai='Đã đăng ký' ORDER BY s.thoiGianBatDau DESC`, [req.user.maSV]);
  res.json(rows.map((r) => ({ ...r, trangThai: r.thoiDiemCheckIn ? 'Đã tham gia' : 'Đã đăng ký', daCheckIn: !!r.thoiDiemCheckIn,
    daKetThuc: new Date(r.thoiGianKetThuc) < new Date(), canCancel: !r.thoiDiemCheckIn && new Date(r.thoiGianBatDau) > new Date() })));
}));

// Chống dò mã 4 số: tối đa 8 lần sai / 60s / sinh viên
const fails = new Map();
const tooMany = (id) => { const f = (fails.get(id) || []).filter((t) => Date.now() - t < 60000); fails.set(id, f); return f.length >= 8; };

// Check-in bằng QR (token) hoặc mã 4 số do Admin CLB hiển thị
router.post('/checkin', wrap(async (req, res) => {
  if (tooMany(req.user.id)) throw new HttpError(429, 'Nhập sai quá nhiều lần, thử lại sau 1 phút');
  try {
    const raw = String(req.body?.token ?? req.body?.code ?? '').trim();
    let ev;
    if (/^\d{4}$/.test(raw)) { // mã 4 số: sinh viên chọn sự kiện cần check-in (maSK) rồi nhập mã
      const maSK = parseInt(req.body.maSK, 10);
      if (!maSK) throw new HttpError(400, 'Hãy chọn sự kiện cần check-in trước khi nhập mã');
      ev = await one('SELECT * FROM SuKien WHERE maSK=$1', [maSK]);
      if (!ev) throw new HttpError(404, 'Sự kiện không tồn tại');
      if (!(await one(`SELECT 1 AS x FROM DangKy WHERE maSK=$1 AND maSV=$2 AND trangThai='Đã đăng ký'`, [maSK, req.user.maSV])))
        throw new HttpError(409, 'Bạn chưa đăng ký sự kiện này');
      if (ev.trangThai !== 'Hoạt động') throw new HttpError(409, 'Sự kiện đã bị hủy');
      if (ev.trangThaiDuyet !== 'Đã duyệt') throw new HttpError(409, 'Sự kiện chưa được Đoàn – Hội duyệt');
      if (!ev.phienCheckIn) throw new HttpError(409, 'Admin CLB chưa mở phiên check-in cho sự kiện này');
      if (new Date() < new Date(ev.thoiGianBatDau)) throw new HttpError(409, 'Sự kiện chưa bắt đầu, chưa thể check-in');
      if (new Date() > new Date(ev.thoiGianKetThuc)) throw new HttpError(409, 'Sự kiện đã kết thúc');
      if (expired(ev)) throw new HttpError(409, 'Mã đã hết hạn — nhờ Admin CLB bấm Reset để lấy mã mới');
      if (ev.maPhien !== raw) throw new HttpError(400, 'Mã 4 số không đúng cho sự kiện này');
    } else {
      const parsed = parseToken(raw);
      if (!parsed) throw new HttpError(400, 'Mã không đúng định dạng');
      ev = await one('SELECT * FROM SuKien WHERE maSK=$1', [parsed.maSK]);
      if (!ev) throw new HttpError(404, 'Sự kiện không tồn tại');
      const bad = verifyToken(parsed, ev);
      if (bad) throw new HttpError(400, bad);
    }
    if (ev.trangThai !== 'Hoạt động') throw new HttpError(409, 'Sự kiện đã bị hủy');
    if (ev.trangThaiDuyet !== 'Đã duyệt') throw new HttpError(409, 'Sự kiện chưa được Đoàn – Hội duyệt');
    if (!ev.phienCheckIn) throw new HttpError(409, 'Phiên check-in đang đóng');
    const now = new Date();
    if (now < new Date(ev.thoiGianBatDau) || now > new Date(ev.thoiGianKetThuc)) throw new HttpError(409, 'Sự kiện không đang diễn ra');

    const r = await performCheckIn({ maSV: req.user.maSV, maSK: ev.maSK, hinhThuc: 'QR', qrCode: `SK${ev.maSK}-N${ev.phienNonce}` });
    req.app.get('io').to(`event:${ev.maSK}`).emit('checkin', r); // realtime -> Admin CLB
    res.json({ ok: true, tenSK: r.tenSK, diem: r.diem, maDK: r.maDK });
  } catch (e) {
    if (e.status === 400) fails.set(req.user.id, [...(fails.get(req.user.id) || []), Date.now()]);
    throw e;
  }
}));

// Điểm rèn luyện theo học kỳ
router.get('/points', wrap(async (req, res) => {
  const hocKy = req.query.hocKy || (await currentTerm());
  const history = await all(
    `SELECT s.tenSK, c.tenCLB, ci.thoiDiemCheckIn, dr.soDiem, dr.hocKy
     FROM DiemRenLuyen dr JOIN CheckIn ci ON ci.maCheckIn=dr.maCheckIn JOIN DangKy d ON d.maDK=ci.maDK
     JOIN SuKien s ON s.maSK=d.maSK JOIN CLB c ON c.maCLB=s.maCLB
     WHERE d.maSV=$1 AND dr.hocKy=$2 ORDER BY ci.thoiDiemCheckIn DESC`, [req.user.maSV, hocKy]);
  const total = history.reduce((a, b) => a + b.soDiem, 0);
  res.json({ hocKy, tongDiem: total, toiDa: 100, xepLoai: rating(Math.min(total, 100)), history });
}));

module.exports = router;
