require('./env');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const { verify } = require('./auth');
const { one } = require('./db');
const { errorHandler } = require('./util');

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) { console.error('Thiếu JWT_SECRET trong môi trường production'); process.exit(1); }
const app = express();
// FRONTEND_URL: một hoặc nhiều domain, ngăn cách bằng dấu phẩy. Để trống = cho phép mọi nguồn (chỉ nên dùng khi dev).
const origins = (process.env.FRONTEND_URL || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
const corsOrigin = origins.length ? origins : true;
app.use(cors({ origin: corsOrigin }));
app.use(express.json());
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/club', require('./routes/club'));
app.use('/api/union', require('./routes/union'));
app.use('/api/notifications', require('./routes/notifications'));
app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Không tìm thấy API' }));
app.use(errorHandler);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: corsOrigin } });
app.set('io', io);

// Socket.io: bắt buộc JWT, chỉ CLUB_ADMIN của đúng CLB mới được join phòng sự kiện
io.use((socket, next) => {
  try { socket.user = verify(socket.handshake.auth?.token); next(); } catch { next(new Error('unauthorized')); }
});
io.on('connection', (socket) => {
  // Phòng thông báo theo vai trò: Đoàn – Hội chung, Admin CLB theo CLB
  if (socket.user.role === 'UNION_ADMIN') socket.join('role:UNION_ADMIN');
  if (socket.user.role === 'CLUB_ADMIN') socket.join(`club:${socket.user.maCLB}`);
  socket.on('join', async (maSK, ack) => {
    try {
      if (socket.user.role !== 'CLUB_ADMIN') throw new Error('forbidden');
      if (!(await one('SELECT 1 AS x FROM SuKien WHERE maSK=$1', [parseInt(maSK, 10)]))) throw new Error('not found');
      socket.join(`event:${maSK}`); ack && ack({ ok: true });
    } catch { ack && ack({ ok: false }); }
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`API chạy tại http://localhost:${PORT}`));
