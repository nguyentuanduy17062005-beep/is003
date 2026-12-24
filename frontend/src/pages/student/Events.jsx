import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, Star, Users } from 'lucide-react';
import { api, fmtDT } from '../../api';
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
      {!events ? <Spinner /> : events.length === 0 ? <Empty>Hiện chưa có sự kiện nào đang mở.</Empty> : events.map((ev) => {
        const live = new Date(ev.thoiGianBatDau) <= new Date();
        const full = ev.soCho <= 0;
        return (
          <div key={ev.maSK} className="card lift overflow-hidden">
            <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-2.5 text-xs font-bold text-brand-700 dark:from-blue-500/10 dark:to-indigo-500/10 dark:text-blue-200">
              <span>{ev.tenCLB}</span>
              {live ? <Badge color="green" pulse>Đang diễn ra</Badge> : <Badge color="blue">Sắp diễn ra</Badge>}
            </div>
            <div className="space-y-2 p-4">
              <h3 className="text-base font-bold leading-snug">{ev.tenSK}</h3>
              <div className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2"><Clock size={15} />{fmtDT(ev.thoiGianBatDau)} → {fmtDT(ev.thoiGianKetThuc)}</div>
                <div className="flex items-center gap-2"><MapPin size={15} />{ev.diaDiem}</div>
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-2"><Users size={15} />Còn <b className={full ? 'text-rose-600' : 'text-emerald-600'}>{Math.max(ev.soCho, 0)}</b>/{ev.soLuongToiDa} chỗ</span>
                  <span className="flex items-center gap-1 text-amber-600"><Star size={15} />+{ev.diemHoatDong}đ</span>
                </div>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-700" style={{ width: `${Math.min(100, (ev.soDaDangKy / ev.soLuongToiDa) * 100)}%` }} /></div>
              {ev.maDKHienTai ? <button className="btn-ghost w-full" onClick={() => nav('/student/tickets')}>✓ Đã đăng ký · Xem vé</button>
                : <button className="btn-primary w-full" disabled={full || busy === ev.maSK} onClick={() => register(ev)}>{full ? 'Đã hết chỗ' : 'Đăng ký tham gia'}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
