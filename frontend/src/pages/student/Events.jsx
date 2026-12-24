import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Star, Users, CheckCircle2 } from 'lucide-react';
import { api, fmtRange } from '../../api';
import { useToast, Spinner, Empty, Badge } from '../../components/ui';

export default function Events() {
  const toast = useToast(); const nav = useNavigate();
  const [filters, setFilters] = useState(null);
  const [clb, setClb] = useState(''); const [hocKy, setHocKy] = useState('');
  const [events, setEvents] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => { api.get('/student/filters').then(setFilters).catch((e) => toast.err(e.message)); }, []);
  const load = () => api.get(`/student/events?clb=${clb}&hocKy=${hocKy}`).then(setEvents).catch((e) => toast.err(e.message));
  useEffect(() => { load(); }, [clb, hocKy]);

  const register = async (ev) => {
    setBusy(ev.maSK);
    try { await api.post(`/student/events/${ev.maSK}/register`); toast.ok('Đăng ký thành công! Vé điện tử đã được tạo.'); nav('/student/tickets'); }
    catch (e) { toast.err(e.message); load(); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><h1 className="text-xl font-extrabold">Sự kiện đang mở</h1>{events && <span className="num text-xs font-semibold text-slate-500">{events.length} sự kiện</span>}</div>
      <div className="grid grid-cols-2 gap-2">
        <select className="input" value={clb} onChange={(e) => setClb(e.target.value)}>
          <option value="">Tất cả CLB</option>
          {filters?.clbs.map((c) => <option key={c.maCLB} value={c.maCLB}>{c.tenCLB}</option>)}
        </select>
        <select className="input" value={hocKy} onChange={(e) => setHocKy(e.target.value)}>
          <option value="">Tất cả học kỳ</option>
          {filters?.hocKy.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
      </div>
      {!events ? <Spinner /> : events.length === 0 ? <div className="card"><Empty>Hiện chưa có sự kiện nào đang mở.</Empty></div> : events.map((ev) => {
        const live = new Date(ev.thoiGianBatDau) <= new Date(), full = ev.soCho <= 0, d = new Date(ev.thoiGianBatDau);
        const pct = Math.min(100, Math.round((ev.soDaDangKy / ev.soLuongToiDa) * 100));
        return (
          <div key={ev.maSK} className="card lift overflow-hidden p-4">
            <div className="flex gap-3.5">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25">
                <div className="num text-xl font-extrabold leading-none">{String(d.getDate()).padStart(2, '0')}</div>
                <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider opacity-80">Th{d.getMonth() + 1}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-extrabold leading-snug">{ev.tenSK}</h3>
                  {live ? <Badge color="green" pulse>Đang diễn ra</Badge> : <Badge color="blue">Sắp tới</Badge>}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-500">{ev.tenCLB}</div>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 text-[13px] text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2"><Clock size={14} className="shrink-0 text-slate-400" /><span className="num">{fmtRange(ev.thoiGianBatDau, ev.thoiGianKetThuc)}</span></div>
              <div className="flex items-center gap-2"><MapPin size={14} className="shrink-0 text-slate-400" /><span>{ev.diaDiem}</span></div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${full ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'}`}>
                <Users size={13} />{full ? 'Hết chỗ' : <>Còn <span className="num">{ev.soCho}</span>/<span className="num">{ev.soLuongToiDa}</span> chỗ</>}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"><Star size={13} />+{ev.diemHoatDong} điểm</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className={`h-full rounded-full transition-all duration-700 ${full ? 'bg-rose-500' : 'bg-gradient-to-r from-blue-500 to-indigo-500'}`} style={{ width: `${pct}%` }} /></div>

            {ev.maDKHienTai
              ? <button className="btn-ghost mt-4 w-full !text-emerald-700 dark:!text-emerald-300" onClick={() => nav('/student/tickets')}><CheckCircle2 size={16} />Đã đăng ký · Xem vé</button>
              : <button className="btn-primary mt-4 w-full" disabled={full || busy === ev.maSK} onClick={() => register(ev)}>{full ? 'Đã hết chỗ' : 'Đăng ký tham gia'}</button>}
          </div>
        );
      })}
    </div>
  );
}
