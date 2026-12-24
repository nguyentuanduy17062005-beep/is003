const router = require('express').Router();
const { all, query } = require('../db');
const { authenticate, requireRole } = require('../auth');
const { wrap } = require('../util');

router.use(authenticate, requireRole('CLUB_ADMIN', 'UNION_ADMIN'));
// Đoàn – Hội nhận thông báo chung; Admin CLB nhận thông báo của CLB mình
const where = (u) => (u.role === 'UNION_ADMIN' ? ['role=$1 AND maCLB IS NULL', ['UNION_ADMIN']] : ['role=$1 AND maCLB=$2', ['CLUB_ADMIN', u.maCLB]]);

router.get('/', wrap(async (req, res) => {
  const [w, p] = where(req.user);
  const rows = await all(`SELECT maTB, noiDung, duongDan, daDoc, thoiDiem FROM ThongBao WHERE ${w} ORDER BY maTB DESC LIMIT 30`, p);
  res.json({ items: rows, chuaDoc: rows.filter((r) => !r.daDoc).length });
}));
router.post('/read-all', wrap(async (req, res) => {
  const [w, p] = where(req.user);
  await query(`UPDATE ThongBao SET daDoc=TRUE WHERE ${w} AND daDoc=FALSE`, p);
  res.json({ ok: true });
}));
module.exports = router;
