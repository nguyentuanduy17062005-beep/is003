// Mã check-in: mỗi "phiên mã" sống 60 giây gồm QR + mã 4 số. Hết hạn thì Admin CLB bấm Reset để đổi mã mới.
// QR token = HMAC(secret_sự_kiện, "maSK:nonce") — nonce tăng mỗi lần reset nên mã cũ lập tức vô hiệu.
const crypto = require('crypto');
const CODE_TTL_MS = 60000;
const sig = (secret, maSK, nonce) => crypto.createHmac('sha256', secret).update(`${maSK}:${nonce}`).digest('hex').slice(0, 16);

const makeToken = (ev) => `IS003.${ev.maSK}.${ev.phienNonce}.${sig(ev.maBiMat, ev.maSK, ev.phienNonce)}`;
const newCode = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');

function parseToken(token) {
  const p = String(token || '').trim().split('.');
  if (p.length !== 4 || p[0] !== 'IS003') return null;
  const maSK = parseInt(p[1], 10), nonce = parseInt(p[2], 10);
  if (!Number.isInteger(maSK) || !Number.isInteger(nonce)) return null;
  return { maSK, nonce, sig: p[3] };
}
const expired = (ev) => !ev.phienHetHan || new Date(ev.phienHetHan) <= new Date();

function verifyToken(parsed, ev) {
  const expect = Buffer.from(sig(ev.maBiMat, ev.maSK, parsed.nonce));
  const got = Buffer.from(parsed.sig);
  if (expect.length !== got.length || !crypto.timingSafeEqual(expect, got)) return 'Mã QR không hợp lệ';
  if (parsed.nonce !== ev.phienNonce) return 'Mã QR đã bị đổi, hãy quét mã mới trên màn hình';
  if (expired(ev)) return 'Mã đã hết hạn, nhờ Admin CLB bấm Reset để đổi mã mới';
  return null;
}
module.exports = { CODE_TTL_MS, makeToken, newCode, parseToken, verifyToken, expired };
