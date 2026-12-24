const jwt = require('jsonwebtoken');
const { HttpError } = require('./util');
const SECRET = () => process.env.JWT_SECRET || 'dev-secret';

const sign = (u) => jwt.sign({ id: u.id, username: u.username, role: u.role, maSV: u.maSV, maCLB: u.maCLB }, SECRET(), { expiresIn: '12h' });
const verify = (t) => jwt.verify(t, SECRET());

// Middleware xác thực JWT
function authenticate(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : req.query.token;
  if (!token) return next(new HttpError(401, 'Chưa đăng nhập'));
  try { req.user = verify(token); next(); } catch { next(new HttpError(401, 'Phiên đăng nhập hết hạn')); }
}
// Middleware phân quyền RBAC
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'Bạn không có quyền truy cập chức năng này'));

module.exports = { sign, verify, authenticate, requireRole };
