// Thông báo lưu DB (không mất khi offline) + đẩy realtime qua Socket.io tới đúng phòng
const { one } = require('./db');
const room = (role, maCLB) => (role === 'UNION_ADMIN' ? 'role:UNION_ADMIN' : `club:${maCLB}`);

async function notify(app, { role, maCLB = null, noiDung, duongDan = null }) {
  try {
    const tb = await one('INSERT INTO ThongBao(role,maCLB,noiDung,duongDan) VALUES ($1,$2,$3,$4) RETURNING *', [role, maCLB, noiDung, duongDan]);
    app.get('io').to(room(role, maCLB)).emit('notify', tb);
  } catch (e) { console.error('notify lỗi:', e.message); } // thông báo lỗi không được làm hỏng nghiệp vụ chính
}
module.exports = { notify, room };
