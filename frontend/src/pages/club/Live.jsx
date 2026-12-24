import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { io } from 'socket.io-client';
import { ArrowLeft, Maximize, Minimize, Lock, Unlock, UserPlus, FileSpreadsheet, Printer, Copy, Radio, RefreshCw } from 'lucide-react';
import { api, download, fmtDT, fmtTime, getToken, API_URL } from '../../api';
import { Modal, Field, ThemeToggle, useToast, Spinner, Avatar } from '../../components/ui';

export default function Live() {
  const { maSK } = useParams();
  const toast = useToast();
  const stage = useRef(null);
  const [ev, setEv] = useState(null);
  const [qr, setQr] = useState(null);       // {token, slotMs}
  const [left, setLeft] = useState(0);
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState([]);
  const [count, setCount] = useState(0);
  const [bump, setBump] = useState(0);
  const [full, setFull] = useState(false);
  const [manual, setManual] = useState(null);
  const [conn, setConn] = useState(false);
  const expiresAt = useRef(0);

  const loadAll = useCallback(async () => {
    const [e, a] = await Promise.all([api.get(`/club/events/${maSK}`), api.get(`/club/events/${maSK}/attendance`)]);
    setEv(e); setOpen(e.phienCheckIn);
    const done = a.rows.filter((r) => r.thoiDiemCheckIn).sort((x, y) => new Date(y.thoiDiemCheckIn) - new Date(x.thoiDiemCheckIn));
    setFeed(done); setCount(done.length);
  }, [maSK]);
  useEffect(() => { loadAll().catch((e) => toast.err(e.message)); }, [loadAll]);

  // Mã check-in (QR + 4 số) sống 60s. Hết hạn => Admin bấm Reset để đổi mã mới.
  const applyQr = useCallback((r) => { setQr(r); expiresAt.current = Date.now() + r.msLeft; setLeft(r.msLeft); }, []);
  const fetchQr = useCallback(async () => { try { applyQr(await api.get(`/club/events/${maSK}/qr`)); } catch (e) { toast.err(e.message); } }, [maSK]);
  useEffect(() => {
    fetchQr();
    const t = setInterval(() => setLeft(Math.max(0, expiresAt.current - Date.now())), 200);
    return () => clearInterval(t);
  }, [fetchQr]);
  const reset = async () => { try { applyQr(await api.post(`/club/events/${maSK}/reset`)); toast.ok('Đã đổi mã mới (hiệu lực 60 giây)'); } catch (e) { toast.err(e.message); } };

  // Realtime Live Attendance Feed
  useEffect(() => {
    const s = io(API_URL || undefined, { auth: { token: getToken() } });
    s.on('connect', () => s.emit('join', Number(maSK), (r) => setConn(!!r?.ok)));
    s.on('disconnect', () => setConn(false));
    s.on('checkin', (r) => { setFeed((f) => [r, ...f.filter((x) => x.maSV !== r.maSV)]); setCount(r.soDaCheckIn); setBump((b) => b + 1); });
    s.on('session', (r) => setOpen(r.open));
    return () => s.disconnect();
  }, [maSK]);

  useEffect(() => {
    const h = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : stage.current.requestFullscreen());
  const toggleSession = async () => { try { const r = await api.post(`/club/events/${maSK}/session`, { open: !open }); setOpen(r.phienCheckIn); applyQr(r); toast.ok(r.phienCheckIn ? 'Đã MỞ phiên check-in' : 'Đã ĐÓNG phiên check-in'); } catch (e) { toast.err(e.message); } };

  const submitManual = async (e) => {
    e.preventDefault();
    try { const r = await api.post(`/club/events/${maSK}/manual`, manual); toast.ok(`Đã điểm danh ${r.hoTen}`); setManual(null); }
    catch (ex) { toast.err(ex.message); }
  };

  const printPdf = async () => {
    const { event, rows } = await api.get(`/club/events/${maSK}/attendance`);
    const done = rows.filter((r) => r.thoiDiemCheckIn);
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>Điểm danh</title><style>body{font-family:Arial;padding:24px}h2,h3,p{text-align:center;margin:4px}table{width:100%;border-collapse:collapse;margin-top:16px}
      td,th{border:1px solid #000;padding:8px;font-size:13px}th{background:#eee}td.sig{width:130px;height:36px}</style></head><body>
      <h3>TRƯỜNG ĐẠI HỌC CÔNG NGHỆ TP.HCM (HUTECH)</h3><h3>${document.title.split('·')[0]}</h3><h2>DANH SÁCH ĐIỂM DANH</h2><p>${event.tenSK} — ${event.diaDiem} — ${fmtDT(event.thoiGianBatDau)}</p>
      <table><tr><th>STT</th><th>MSSV</th><th>Họ và tên</th><th>Lớp</th><th>Check-in</th><th>Hình thức</th><th>Chữ ký</th></tr>
      ${done.map((r, i) => `<tr><td>${i + 1}</td><td>${r.maSV}</td><td>${r.hoTen}</td><td>${r.maLop}</td><td>${fmtTime(r.thoiDiemCheckIn)}</td><td>${r.hinhThuc === 'QR' ? 'QR' : 'Thủ công'}</td><td class="sig"></td></tr>`).join('')}</table>
      <script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  };

  if (!ev) return <Spinner />;
  const pct = (left / (qr?.ttlMs || 60000)) * 100; const isExpired = left <= 0;
  const ended = new Date(ev.thoiGianKetThuc) < new Date(), notStarted = new Date(ev.thoiGianBatDau) > new Date();

  return (
    <div ref={stage} className="min-h-screen bg-[var(--page-bg)] p-4 lg:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {!full && <Link to="/club/events" className="btn-ghost !p-2"><ArrowLeft size={18} /></Link>}
          <div><h1 className="text-xl font-extrabold leading-tight lg:text-2xl">{ev.tenSK}</h1>
            <div className="text-sm text-slate-500">{ev.diaDiem} · {fmtDT(ev.thoiGianBatDau)} → {fmtDT(ev.thoiGianKetThuc)}</div></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`flex items-center gap-1.5 text-xs font-semibold ${conn ? 'text-emerald-600' : 'text-rose-600'}`}><Radio size={14} />{conn ? 'Realtime kết nối' : 'Mất kết nối'}</span>
          <button className={open ? 'btn-danger' : 'btn-success'} onClick={toggleSession}>{open ? <><Lock size={16} />Đóng phiên check-in</> : <><Unlock size={16} />Mở phiên check-in</>}</button>
          <button className="btn-ghost" onClick={() => setManual({ maSV: '', ghiChu: '' })}><UserPlus size={16} />Điểm danh thủ công</button>
          <button className="btn-ghost" onClick={toggleFull}>{full ? <Minimize size={16} /> : <Maximize size={16} />}{full ? 'Thoát' : 'Toàn màn hình'}</button>
          <ThemeToggle />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* QR động */}
        <div className="card flex flex-col items-center justify-center p-6 lg:col-span-3">
          {!open ? (
            <div className="flex aspect-square w-full max-w-md flex-col items-center justify-center gap-3 rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800">
              <Lock size={56} /><div className="text-lg font-bold">Phiên check-in đang ĐÓNG</div><div className="text-sm">Bấm “Mở phiên check-in” để hiện mã QR</div>
              {(notStarted || ended) && <div className="text-xs text-amber-600">Lưu ý: sự kiện {notStarted ? 'chưa bắt đầu' : 'đã kết thúc'} — sinh viên chưa thể check-in.</div>}
            </div>
          ) : (
            <>
              <div className={`relative rounded-3xl bg-white p-5 ring-1 ring-slate-200 ${isExpired ? '' : 'qr-pulse'}`}>
                {qr ? <QRCodeSVG value={qr.token} size={full ? Math.min(window.innerHeight * 0.5, 440) : 300} level="M" /> : <div className="h-[300px] w-[300px]" />}
                {isExpired && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/85 text-white backdrop-blur-sm">
                    <div className="text-xl font-extrabold">Mã đã hết hạn</div>
                    <button className="btn-primary !px-6 !py-3 !text-base" onClick={reset}><RefreshCw size={18} />Reset mã mới</button>
                  </div>
                )}
              </div>
              <div className="mt-4 text-center">
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">Hoặc nhập mã số</div>
                <div className={`mt-1 font-mono font-extrabold tracking-[0.3em] tabular-nums ${isExpired ? 'text-slate-300 line-through dark:text-slate-700' : 'text-brand-600 dark:text-brand-500'} ${full ? 'text-8xl' : 'text-6xl'}`}>{qr?.code ?? '····'}</div>
              </div>
              <div className="mt-4 w-full max-w-md">
                <div className="mb-1 flex justify-between text-sm font-semibold"><span>Mã hết hạn sau</span><span className="tabular-nums">{Math.ceil(left / 1000)}s</span></div>
                <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${pct < 25 ? 'bg-rose-500' : 'bg-brand-500'}`} style={{ width: `${pct}%`, transition: 'width .25s linear' }} />
                </div>
                <button className="btn-ghost mt-3 w-full" onClick={reset}><RefreshCw size={16} />Reset – đổi mã mới</button>
              </div>
              {qr && (
                <button className="mt-3 flex max-w-full items-center gap-2 truncate rounded-lg px-2 py-1 font-mono text-[11px] text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title="Sao chép chuỗi QR (dán vào ô nhập mã nếu không quét được)"
                  onClick={() => { navigator.clipboard?.writeText(qr.token); toast.ok('Đã sao chép chuỗi QR'); }}><Copy size={12} />{qr.token}</button>
              )}
            </>
          )}
        </div>

        {/* Live feed */}
        <div className="card flex max-h-[80vh] flex-col lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 p-4 dark:border-slate-800">
            <div className="font-bold">Live Attendance Feed</div>
            <div key={bump} className="pop num rounded-xl bg-emerald-50 px-3 py-1 text-2xl font-extrabold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{count}<span className="text-base font-semibold opacity-70">/{ev.soLuongToiDa}</span></div>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {!feed.length && <div className="p-8 text-center text-sm text-slate-500">Chưa có ai check-in. Tên sinh viên sẽ xuất hiện tại đây ngay khi quét thành công.</div>}
            {feed.map((r, i) => (
              <div key={r.maSV} className={`${i === 0 && bump ? 'slidein' : ''} flex items-center gap-3 rounded-xl bg-slate-50/80 p-3 dark:bg-white/5`}>
                <Avatar name={r.hoTen} size={40} />
                <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.hoTen}</div><div className="text-xs text-slate-500">{r.maSV} · {r.maLop}{r.hinhThuc === 'THUCONG' && <span className="ml-1 text-amber-600">· thủ công{r.ghiChu ? `: ${r.ghiChu}` : ''}</span>}</div></div>
                <div className="text-xs tabular-nums text-slate-500">{fmtTime(r.thoiDiemCheckIn)}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
            <button className="btn-ghost flex-1" onClick={() => download(`/club/events/${maSK}/export.xlsx`, `diem-danh-SK${maSK}.xlsx`).catch((e) => toast.err(e.message))}><FileSpreadsheet size={16} />Excel</button>
            <button className="btn-ghost flex-1" onClick={printPdf}><Printer size={16} />PDF / In</button>
          </div>
        </div>
      </div>

      {manual && (
        <Modal title="Điểm danh thủ công" onClose={() => setManual(null)}>
          <form onSubmit={submitManual} className="space-y-3">
            <Field label="MSSV (phải đã đăng ký sự kiện)"><input className="input font-mono" required autoFocus value={manual.maSV} onChange={(e) => setManual({ ...manual, maSV: e.target.value })} placeholder="SV001" /></Field>
            <Field label="Ghi chú lý do"><input className="input" required value={manual.ghiChu} onChange={(e) => setManual({ ...manual, ghiChu: e.target.value })} placeholder="Hết pin điện thoại" /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setManual(null)}>Hủy</button><button className="btn-primary">Điểm danh</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
