// Chạy database/init.sql bằng Node (không cần psql). Dùng: npm run initdb
require('./env');
const fs = require('fs'), path = require('path');
const { pool } = require('./db');
(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'database', 'init.sql'), 'utf8');
  await pool.query(sql);
  console.log('Đã khởi tạo CSDL và dữ liệu mẫu.');
  await pool.end();
})().catch((e) => { console.error('Lỗi init DB:', e.message); process.exit(1); });
