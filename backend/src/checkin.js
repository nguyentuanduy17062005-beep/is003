const { one, query, tx, currentTerm } = require('./db');
const { HttpError } = require('./util');

// Check-in + cộng điểm trong 1 transaction duy nhất. Lỗi bất kỳ => ROLLBACK toàn bộ.
async function performCheckIn({ maSV, maSK, hinhThuc, ghiChu, qrCode }) {
  const result = await tx(async (c) => {
    const dk = await one(`SELECT maDK FROM DangKy WHERE maSV=$1 AND maSK=$2 AND trangThai='Đã đăng ký' FOR UPDATE`, [maSV, maSK], c);
    if (!dk) throw new HttpError(409, 'Sinh viên chưa đăng ký sự kiện này');
    if (await one('SELECT 1 AS x FROM CheckIn WHERE maDK=$1', [dk.maDK], c)) throw new HttpError(409, 'Sinh viên đã check-in sự kiện này rồi');

    const ci = await one(
      `INSERT INTO CheckIn(maDK,maQR,hinhThuc,ghiChu) VALUES ($1,$2,$3,$4) RETURNING maCheckIn, thoiDiemCheckIn`,
      [dk.maDK, `${qrCode}-DK${dk.maDK}`, hinhThuc, ghiChu || null], c);
    const sk = await one('SELECT diemHoatDong, soLuongToiDa, tenSK FROM SuKien WHERE maSK=$1', [maSK], c);
    let diem = 0;
    if (sk.diemHoatDong > 0) {
      const hocKy = await currentTerm(c);
      await query('INSERT INTO DiemRenLuyen(maCheckIn,hocKy,soDiem) VALUES ($1,$2,$3)', [ci.maCheckIn, hocKy, sk.diemHoatDong], c);
      diem = sk.diemHoatDong;
    }
    const sv = await one('SELECT maSV, hoTen, maLop FROM SinhVien WHERE maSV=$1', [maSV], c);
    const cnt = await one(`SELECT COUNT(*) AS n FROM CheckIn ci JOIN DangKy d ON d.maDK=ci.maDK WHERE d.maSK=$1`, [maSK], c);
    return { maSK, maDK: dk.maDK, maSV: sv.maSV, hoTen: sv.hoTen, maLop: sv.maLop, hinhThuc, ghiChu: ghiChu || null,
      thoiDiemCheckIn: ci.thoiDiemCheckIn, diem, tenSK: sk.tenSK, soDaCheckIn: cnt.n, soLuongToiDa: sk.soLuongToiDa };
  });
  return result;
}
module.exports = { performCheckIn };
