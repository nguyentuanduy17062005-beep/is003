const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { one } = require('../db');
const { sign, authenticate } = require('../auth');
const { wrap, HttpError } = require('../util');

router.post('/login', wrap(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) throw new HttpError(400, 'Nhập tên đăng nhập và mật khẩu');
  const u = await one('SELECT * FROM TaiKhoan WHERE username=$1', [String(username).trim()]);
  if (!u || !bcrypt.compareSync(String(password), u.passwordHash)) throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu');
  res.json({ token: sign(u), user: await profile(u) });
}));

async function profile(u) {
  const out = { id: u.id, username: u.username, role: u.role, maSV: u.maSV, maCLB: u.maCLB };
  if (u.maSV) { const s = await one('SELECT hoTen, maLop FROM SinhVien WHERE maSV=$1', [u.maSV]); Object.assign(out, s); }
  if (u.maCLB) { const c = await one('SELECT tenCLB FROM CLB WHERE maCLB=$1', [u.maCLB]); Object.assign(out, c); }
  if (u.role === 'UNION_ADMIN') out.hoTen = 'Cán bộ Đoàn – Hội';
  if (u.role === 'CLUB_ADMIN') out.hoTen = `Admin ${out.tenCLB || ''}`.trim();
  return out;
}

router.get('/me', authenticate, wrap(async (req, res) => {
  const u = await one('SELECT * FROM TaiKhoan WHERE id=$1', [req.user.id]);
  if (!u) throw new HttpError(401, 'Tài khoản không tồn tại');
  res.json(await profile(u));
}));

module.exports = router;
