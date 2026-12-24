const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { one, query } = require('../db');
const { sign, authenticate } = require('../auth');
const { wrap, HttpError } = require('../util');

router.post('/login', wrap(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) throw new HttpError(400, 'Nhập tên đăng nhập và mật khẩu');
  const u = await one('SELECT * FROM TaiKhoan WHERE username=$1', [String(username).trim()]);
  if (!u || !bcrypt.compareSync(String(password), u.passwordHash)) throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu');
  res.json({ token: sign(u), user: await profile(u) });
}));

// Đăng ký tài khoản SINH VIÊN: phải có sẵn trong danh sách sinh viên (MSSV + email khớp), mỗi MSSV chỉ 1 tài khoản.
// Tài khoản Admin CLB / Đoàn – Hội chỉ do Đoàn – Hội cấp (không tự đăng ký được).
// Giới hạn: tối đa 10 lần thử / IP, quá thì phải đợi 30 giây
const WINDOW_MS = 30000, MAX_TRIES = 10;
const attempts = new Map();
router.post('/register', wrap(async (req, res) => {
  const ip = req.ip, now = Date.now();
  const recent = (attempts.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_TRIES) {
    const wait = Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
    throw new HttpError(429, `Bạn thử quá nhiều lần, vui lòng thử lại sau ${wait} giây`);
  }
  attempts.set(ip, [...recent, now]);

  const maSV = String(req.body?.maSV || '').trim().toUpperCase();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!maSV || !email || !username || !password) throw new HttpError(400, 'Vui lòng nhập đầy đủ thông tin');
  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) throw new HttpError(400, 'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ, số, . _ -');
  if (password.length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự');

  const sv = await one('SELECT maSV, email, trangThai FROM SinhVien WHERE maSV=$1', [maSV]);
  // Cùng một thông báo cho "không có MSSV" và "sai email" để không lộ danh sách sinh viên
  if (!sv || sv.email.toLowerCase() !== email) throw new HttpError(400, 'MSSV hoặc email không khớp với danh sách sinh viên. Hãy liên hệ Đoàn – Hội nếu bạn chưa có trong danh sách.');
  if (await one('SELECT 1 AS x FROM TaiKhoan WHERE maSV=$1', [maSV])) throw new HttpError(409, 'MSSV này đã có tài khoản. Hãy đăng nhập hoặc liên hệ Đoàn – Hội để đặt lại mật khẩu.');
  if (await one('SELECT 1 AS x FROM TaiKhoan WHERE lower(username)=lower($1)', [username])) throw new HttpError(409, 'Tên đăng nhập đã được sử dụng');

  const u = await one(`INSERT INTO TaiKhoan(username,passwordHash,role,maSV) VALUES ($1,$2,'STUDENT',$3) RETURNING *`, [username, bcrypt.hashSync(password, 10), maSV]);
  res.status(201).json({ token: sign(u), user: await profile(u) });
}));

async function profile(u) {
  const out = { id: u.id, username: u.username, role: u.role, maSV: u.maSV, maCLB: u.maCLB };
  if (u.maSV) { const s = await one('SELECT hoTen, maLop FROM SinhVien WHERE maSV=$1', [u.maSV]); Object.assign(out, s); }
  if (u.maCLB) { const c = await one('SELECT tenCLB FROM CLB WHERE maCLB=$1', [u.maCLB]); Object.assign(out, c); }
  if (u.role === 'UNION_ADMIN') out.hoTen = 'Cán bộ Đoàn – Hội';
  if (u.role === 'CLUB_ADMIN') out.hoTen = `Admin ${out.tenCLB || ''}`.trim();
  return out;
}

// Đổi mật khẩu (mọi vai trò, cần mật khẩu cũ)
router.post('/change-password', authenticate, wrap(async (req, res) => {
  const { oldPassword = '', newPassword = '' } = req.body || {};
  const u = await one('SELECT * FROM TaiKhoan WHERE id=$1', [req.user.id]);
  if (!u || !bcrypt.compareSync(String(oldPassword), u.passwordHash)) throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  if (String(newPassword).length < 6) throw new HttpError(400, 'Mật khẩu mới tối thiểu 6 ký tự');
  if (oldPassword === newPassword) throw new HttpError(400, 'Mật khẩu mới phải khác mật khẩu cũ');
  await query('UPDATE TaiKhoan SET passwordHash=$2 WHERE id=$1', [u.id, bcrypt.hashSync(String(newPassword), 10)]);
  res.json({ ok: true });
}));

// Quên mật khẩu (sinh viên): xác minh bằng MSSV + email trong danh sách trường. Admin CLB / Đoàn – Hội nhờ Đoàn – Hội đặt lại.
router.post('/forgot-password', wrap(async (req, res) => {
  const maSV = String(req.body?.maSV || '').trim().toUpperCase();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const newPassword = String(req.body?.newPassword || '');
  if (!maSV || !email || !newPassword) throw new HttpError(400, 'Vui lòng nhập đầy đủ thông tin');
  if (newPassword.length < 6) throw new HttpError(400, 'Mật khẩu mới tối thiểu 6 ký tự');
  const sv = await one('SELECT email FROM SinhVien WHERE maSV=$1', [maSV]);
  const tk = await one(`SELECT id FROM TaiKhoan WHERE maSV=$1 AND role='STUDENT'`, [maSV]);
  if (!sv || sv.email.toLowerCase() !== email || !tk) throw new HttpError(400, 'MSSV hoặc email không khớp, hoặc MSSV chưa có tài khoản');
  await query('UPDATE TaiKhoan SET passwordHash=$2 WHERE id=$1', [tk.id, bcrypt.hashSync(newPassword, 10)]);
  res.json({ ok: true });
}));

router.get('/me', authenticate, wrap(async (req, res) => {
  const u = await one('SELECT * FROM TaiKhoan WHERE id=$1', [req.user.id]);
  if (!u) throw new HttpError(401, 'Tài khoản không tồn tại');
  res.json(await profile(u));
}));

module.exports = router;
