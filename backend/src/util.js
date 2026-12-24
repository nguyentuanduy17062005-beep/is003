class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  // Lỗi ràng buộc PostgreSQL -> thông báo thân thiện
  const map = { '23505': [409, 'Dữ liệu bị trùng (đã tồn tại).'], '23503': [409, 'Dữ liệu đang được tham chiếu hoặc tham chiếu không tồn tại.'],
    '23514': [400, 'Dữ liệu không hợp lệ (vi phạm ràng buộc).'], '22P02': [400, 'Giá trị không hợp lệ.'], '23502': [400, 'Thiếu dữ liệu bắt buộc.'] };
  if (map[err.code]) return res.status(map[err.code][0]).json({ error: map[err.code][1], detail: err.detail });
  console.error(err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
}

// Validate sự kiện: thoiGianBatDau < thoiGianKetThuc, soLuongToiDa > 0, diemHoatDong >= 0
function validateEvent(b) {
  const need = (v, m) => { if (v === undefined || v === null || String(v).trim() === '') throw new HttpError(400, m); };
  need(b.tenSK, 'Thiếu tên sự kiện'); need(b.diaDiem, 'Thiếu địa điểm');
  const s = new Date(b.thoiGianBatDau), e = new Date(b.thoiGianKetThuc);
  if (isNaN(s) || isNaN(e)) throw new HttpError(400, 'Thời gian không hợp lệ');
  if (!(s < e)) throw new HttpError(400, 'Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc');
  const max = Number(b.soLuongToiDa), diem = Number(b.diemHoatDong ?? 0);
  if (!Number.isInteger(max) || max <= 0) throw new HttpError(400, 'Số lượng tối đa phải là số nguyên > 0');
  if (!Number.isInteger(diem) || diem < 0) throw new HttpError(400, 'Điểm hoạt động phải là số nguyên >= 0');
  return { tenSK: b.tenSK.trim(), diaDiem: b.diaDiem.trim(), s, e, max, diem };
}

const rating = (d) => (d >= 90 ? 'Xuất sắc' : d >= 65 ? 'Tốt' : d >= 50 ? 'Khá' : d >= 35 ? 'Trung bình' : 'Yếu');

module.exports = { HttpError, wrap, errorHandler, validateEvent, rating };
