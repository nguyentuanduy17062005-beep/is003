const { Pool, types } = require('pg');
types.setTypeParser(20, (v) => parseInt(v, 10)); // COUNT() -> number

// DATABASE_SSL=true khi dùng Postgres trên cloud (Neon, Supabase, Render...)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://localhost:5432/is003',
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

// PostgreSQL gấp tên cột về chữ thường -> map lại camelCase đúng như thiết kế
const KEYS = ['maLop','khoa','maSV','hoTen','email','trangThai','maCLB','tenCLB','linhVuc','ngayThanhLap','vaiTro','ngayThamGia',
  'maSK','tenSK','thoiGianBatDau','thoiGianKetThuc','diaDiem','soLuongToiDa','diemHoatDong','maBiMat','phienCheckIn',
  'maDK','thoiDiemDangKy','maCheckIn','maQR','thoiDiemCheckIn','hinhThuc','ghiChu','maDiem','hocKy','soDiem','ngayGhiNhan',
  'passwordHash','giaTri','soCho','soDaDangKy','soDaCheckIn','maDKHienTai','daCheckIn','tongDiem','soSuKien','soSV','soThanhVien',
  'soDangKy','soCheckIn','soTaiKhoan','tenLop','diemTB','trangThaiDK','thoiDiemGhiNhan','ngay','trangThaiDuyet','yeuCauHuy','maPhien','phienHetHan','phienNonce','ciTuanNay','ciTuanTruoc','maTB','noiDung','duongDan','daDoc','thoiDiem'];
const MAP = Object.fromEntries(KEYS.map((k) => [k.toLowerCase(), k]));
const fix = (rows) => rows.map((r) => { const o = {}; for (const k in r) o[MAP[k] || k] = r[k]; return o; });

async function query(text, params, client = pool) {
  const r = await client.query(text, params);
  return { rows: fix(r.rows), rowCount: r.rowCount };
}
const all = async (t, p, c) => (await query(t, p, c)).rows;
const one = async (t, p, c) => (await query(t, p, c)).rows[0] || null;

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
}

async function currentTerm(c) { return (await one("SELECT giaTri FROM CaiDat WHERE khoa='hocKyHienHanh'", [], c)).giaTri; }

module.exports = { pool, query, all, one, tx, currentTerm };
