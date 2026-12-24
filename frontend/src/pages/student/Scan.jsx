import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, Keyboard, PartyPopper, Send } from 'lucide-react';
import { api, fmtDT } from '../../api';
import { useToast } from '../../components/ui';

// Khung ngắm 4 góc + tia laser chạy lên xuống
function Frame() {
  const c = 'absolute h-7 w-7 border-cyan-400';
  return (<div className="pointer-events-none absolute inset-0">
    <span className={`${c} left-1 top-1 rounded-tl-xl border-l-4 border-t-4`} /><span className={`${c} right-1 top-1 rounded-tr-xl border-r-4 border-t-4`} />
    <span className={`${c} bottom-1 left-1 rounded-bl-xl border-b-4 border-l-4`} /><span className={`${c} bottom-1 right-1 rounded-br-xl border-b-4 border-r-4`} />
    <span className="laser" />
  </div>);
}

export default function Scan() {
  const toast = useToast();
  const scanner = useRef(null);
  const busy = useRef(false);
  const [on, setOn] = useState(false);
  const [manual, setManual] = useState('');
  const [result, setResult] = useState(null);
  const [tickets, setTickets] = useState(null);
  const [sel, setSel] = useState('');
  const selRef = useRef('');
  useEffect(() => {
    api.get('/student/tickets').then((t) => {
      const todo = t.filter((x) => !x.daCheckIn && !x.daKetThuc);
      setTickets(todo);
      const now = todo.find((x) => new Date(x.thoiGianBatDau) <= new Date()) || todo[0];
      if (now) { setSel(String(now.maSK)); selRef.current = String(now.maSK); }
    }).catch((e) => toast.err(e.message));
  }, []);
  const pick = (v) => { setSel(v); selRef.current = v; };

  const submit = async (token) => {
    if (busy.current) return; busy.current = true;
    try {
      const r = await api.post('/student/checkin', /^\d{4}$/.test(token) ? { code: token, maSK: Number(selRef.current) } : { token });
      setResult(r); await stop(); toast.ok('Check-in thành công!');
    } catch (e) { toast.err(e.message); setTimeout(() => (busy.current = false), 1800); return; }
    busy.current = false;
  };

  const start = async () => {
    setOn(true); // hiện khung trước để thư viện đo được kích thước video
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cfg = { fps: 10, qrbox: (w, h) => { const m = Math.floor(Math.min(w, h) * 0.7); return { width: m, height: m }; }, aspectRatio: 1 };
    const attempt = async (cam) => { scanner.current = new Html5Qrcode('qr-reader'); await scanner.current.start(cam, cfg, (t) => submit(t), () => {}); };
    try {
      try { await attempt({ facingMode: 'environment' }); }      // điện thoại: camera sau
      catch { try { scanner.current?.clear(); } catch {} await attempt({ facingMode: 'user' }); } // laptop: webcam
    } catch { setOn(false); toast.err('Không mở được camera (hãy cấp quyền camera cho trình duyệt). Bạn có thể nhập mã 4 số bên dưới.'); }
  };
  const stop = async () => {
    try { if (scanner.current?.isScanning) await scanner.current.stop(); scanner.current?.clear(); } catch {}
    setOn(false);
  };
  useEffect(() => () => { stop(); }, []);

  if (result) return (
    <div className="card slidein flex flex-col items-center gap-3 p-8 text-center">
      <div className="rounded-full bg-emerald-100 p-4 text-emerald-600 dark:bg-emerald-900/40"><PartyPopper size={44} /></div>
      <h2 className="text-xl font-extrabold">Check-in thành công!</h2>
      <p className="text-slate-600 dark:text-slate-400">{result.tenSK}</p>
      <div className="rounded-full bg-amber-100 px-4 py-1.5 text-lg font-extrabold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">+{result.diem} điểm rèn luyện</div>
      <button className="btn-primary mt-2" onClick={() => { setResult(null); setManual(''); }}>Quét tiếp</button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="card space-y-2 p-4">
        <label className="label">1. Chọn sự kiện cần check-in</label>
        {!tickets ? <div className="text-sm text-slate-500">Đang tải…</div> : !tickets.length ? <div className="text-sm text-slate-500">Bạn chưa có vé nào cần check-in. Hãy đăng ký sự kiện trước.</div> : (
          <select className="input" value={sel} onChange={(e) => pick(e.target.value)}>
            {tickets.map((t) => <option key={t.maSK} value={t.maSK}>{t.tenSK} — {new Date(t.thoiGianBatDau) <= new Date() ? 'đang diễn ra' : `bắt đầu ${fmtDT(t.thoiGianBatDau)}`}</option>)}
          </select>
        )}
      </div>
      <div className="card overflow-hidden p-4">
        <div className={`relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-black ${on ? '' : 'hidden'}`}>
          <div id="qr-reader" className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
          <Frame />
        </div>
        {!on && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <div className="relative flex h-48 w-48 items-center justify-center rounded-3xl bg-slate-100 text-slate-400 dark:bg-white/5">
              <Camera size={48} /><Frame />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">Quét mã QR đang chiếu trên màn hình của CLB.<br />Quét không được? Nhập mã 4 số bên dưới. Mã hết hạn sau 60 giây.</p>
            <button className="btn-primary" onClick={start}><Camera size={18} />Mở camera quét QR</button>
          </div>
        )}
        {on && <button className="btn-ghost mt-3 w-full" onClick={stop}><CameraOff size={18} />Tắt camera</button>}
      </div>
      <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); submit(manual.trim()); }}>
        <div className="flex items-center gap-2 font-semibold"><Keyboard size={18} />2. Nhập mã 4 số (hoặc chuỗi QR)</div>
        <p className="text-xs text-slate-500">Nhập mã 4 số lớn hiển thị dưới mã QR trên màn hình Admin CLB. Nếu mã hết hạn, nhờ Admin bấm Reset để lấy mã mới.</p>
        <div className="flex gap-2">
          <input className="input num font-mono text-xl font-bold tracking-[0.4em]" inputMode="numeric" placeholder="Vd: 4821" value={manual} onChange={(e) => setManual(e.target.value)} />
          <button className="btn-primary" disabled={!manual.trim() || (/^\d{4}$/.test(manual.trim()) && !sel)}><Send size={18} /></button>
        </div>
      </form>
    </div>
  );
}
