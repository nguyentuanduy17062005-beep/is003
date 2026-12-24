import { Clock, MapPin } from 'lucide-react';
import { fmtRange, toLocalInput } from '../api';
import { Badge, Modal, Field } from './ui';

/* ---------- Trạng thái dùng chung ---------- */
export const evStatus = (ev) => {
  const now = new Date(), end = new Date(ev.thoiGianKetThuc), start = new Date(ev.thoiGianBatDau);
  if (ev.trangThai === 'Đã hủy') return 'cancel';
  if (end < now) return 'ended';
  return start <= now ? 'live' : 'soon';
};
export const isPending = (ev) => ev.trangThai !== 'Đã hủy' && (ev.trangThaiDuyet !== 'Đã duyệt' || ev.yeuCauHuy);

export const TABS = [['all', 'Tất cả'], ['live', 'Đang diễn ra'], ['soon', 'Sắp diễn ra'], ['pending', 'Chờ duyệt'], ['ended', 'Đã kết thúc'], ['trash', 'Đã hủy']];
// "Tất cả" không gồm sự kiện đã hủy (nằm riêng ở mục "Đã hủy" như thùng rác)
export const matchTab = (ev, t) => {
  const st = evStatus(ev);
  if (t === 'trash') return st === 'cancel';
  if (st === 'cancel') return false;
  if (t === 'all') return true;
  if (t === 'pending') return isPending(ev);
  return st === t && !isPending(ev);
};

export function TabBar({ tab, setTab, data }) {
  return (
    <div className="flex flex-wrap gap-2">
      {TABS.map(([k, label]) => {
        const n = (data || []).filter((ev) => matchTab(ev, k)).length;
        return (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${tab === k ? (k === 'trash' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900') : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-white/5 dark:text-slate-300 dark:ring-white/10 dark:hover:bg-white/10'}`}>
            {k === 'trash' ? '🗑 ' : ''}{label} <span className="num ml-1 opacity-60">{n}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Thẻ sự kiện ---------- */
export function EventCard({ ev, actions }) {
  const st = evStatus(ev), d = new Date(ev.thoiGianBatDau);
  const pct = Math.min(100, Math.round((ev.soDangKy / ev.soLuongToiDa) * 100));
  const dim = st === 'cancel' || st === 'ended';
  return (
    <div className={`card lift flex flex-col gap-4 p-5 ${st === 'cancel' ? 'opacity-80' : ''}`}>
      <div className="flex gap-4">
        <div className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl text-white ${dim ? 'bg-slate-400 dark:bg-slate-600' : 'bg-gradient-to-br from-blue-600 to-indigo-600'}`}>
          <div className="num text-2xl font-extrabold leading-none">{String(d.getDate()).padStart(2, '0')}</div>
          <div className="mt-1 text-[10px] font-bold uppercase tracking-wider opacity-80">Th{d.getMonth() + 1}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[17px] font-extrabold leading-snug">{ev.tenSK}</h3>
            <div className="shrink-0">{st === 'cancel' ? <Badge color="red">Đã hủy</Badge> : st === 'ended' ? <Badge>Đã kết thúc</Badge> : st === 'live' ? <Badge color="green" pulse>Đang diễn ra</Badge> : <Badge color="blue">Sắp diễn ra</Badge>}</div>
          </div>
          <div className="mt-0.5 text-xs font-semibold text-slate-500">{ev.tenCLB}</div>
          <div className="mt-2.5 space-y-1.5 text-[13px] text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2"><Clock size={14} className="shrink-0 text-slate-400" /><span className="num">{fmtRange(ev.thoiGianBatDau, ev.thoiGianKetThuc)}</span></div>
            <div className="flex items-center gap-2"><MapPin size={14} className="shrink-0 text-slate-400" /><span className="truncate">{ev.diaDiem}</span></div>
          </div>
        </div>
      </div>

      {st !== 'cancel' && (ev.trangThaiDuyet !== 'Đã duyệt' || ev.yeuCauHuy || ev.phienCheckIn) && (
        <div className="flex flex-wrap gap-2">
          {ev.trangThaiDuyet === 'Chờ duyệt' && <Badge color="amber">Chờ Đoàn – Hội duyệt</Badge>}
          {ev.trangThaiDuyet === 'Từ chối' && <Badge color="red">Bị từ chối – cần sửa và gửi lại</Badge>}
          {ev.yeuCauHuy && <Badge color="amber">Đang chờ duyệt hủy/xóa</Badge>}
          {ev.phienCheckIn && <Badge color="green" pulse>Phiên check-in đang mở</Badge>}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
        <div className="col-span-2 pr-2">
          <div className="mb-1.5 flex items-baseline justify-between text-xs"><span className="font-semibold text-slate-500">Đã đăng ký</span><span className="num font-bold"><span className="text-base">{ev.soDangKy}</span><span className="text-slate-400">/{ev.soLuongToiDa}</span></span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="border-l border-slate-200 pl-3 dark:border-white/10">
          <div className="text-xs font-semibold text-slate-500">Check-in</div>
          <div className="num text-base font-extrabold leading-tight">{ev.soCheckIn}<span className="ml-1.5 text-xs font-bold text-amber-600">+{ev.diemHoatDong}đ</span></div>
        </div>
      </div>

      {actions && <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-white/10">{actions}</div>}
    </div>
  );
}

/* ---------- Form tạo/sửa dùng chung ---------- */
export const blankEvent = (maCLB) => {
  const s = new Date(Date.now() + 86400000); s.setMinutes(0, 0, 0); const e = new Date(s.getTime() + 2 * 3600000);
  return { maCLB, tenSK: '', diaDiem: '', thoiGianBatDau: toLocalInput(s), thoiGianKetThuc: toLocalInput(e), soLuongToiDa: 50, diemHoatDong: 5, trangThai: 'Hoạt động' };
};
export const editEvent = (ev) => ({ ...ev, thoiGianBatDau: toLocalInput(ev.thoiGianBatDau), thoiGianKetThuc: toLocalInput(ev.thoiGianKetThuc) });

export function EventForm({ ed, setEd, clubs, onSave, onClose, union }) {
  const set = (k, v) => setEd((s) => ({ ...s, [k]: v }));
  return (
    <Modal title={ed.maSK ? 'Sửa sự kiện' : 'Tạo sự kiện'} onClose={onClose} wide>
      <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="CLB tổ chức"><select className="input" required value={ed.maCLB || ''} onChange={(e) => set('maCLB', e.target.value)}>{(clubs || []).map((c) => <option key={c.maCLB} value={c.maCLB}>{c.tenCLB}</option>)}</select></Field></div>
        <div className="sm:col-span-2"><Field label="Tên sự kiện"><input className="input" required value={ed.tenSK} onChange={(e) => set('tenSK', e.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label="Địa điểm"><input className="input" required value={ed.diaDiem} onChange={(e) => set('diaDiem', e.target.value)} /></Field></div>
        <Field label="Bắt đầu"><input type="datetime-local" className="input" required value={ed.thoiGianBatDau} onChange={(e) => set('thoiGianBatDau', e.target.value)} /></Field>
        <Field label="Kết thúc"><input type="datetime-local" className="input" required value={ed.thoiGianKetThuc} onChange={(e) => set('thoiGianKetThuc', e.target.value)} /></Field>
        <Field label="Số lượng tối đa (>0)"><input type="number" min="1" className="input" required value={ed.soLuongToiDa} onChange={(e) => set('soLuongToiDa', e.target.value)} /></Field>
        <Field label="Điểm hoạt động (≥0)"><input type="number" min="0" className="input" required value={ed.diemHoatDong} onChange={(e) => set('diemHoatDong', e.target.value)} /></Field>
        {ed.maSK && !union && ed.trangThai !== 'Đã hủy' && <div className="sm:col-span-2"><Field label="Trạng thái"><select className="input" value={ed.trangThai} onChange={(e) => set('trangThai', e.target.value)}><option value="Hoạt động">Hoạt động</option><option value="Đã hủy">Đề nghị hủy (chờ duyệt)</option></select></Field></div>}
        {ed.maSK && union && <div className="sm:col-span-2"><Field label="Trạng thái"><select className="input" value={ed.trangThai} onChange={(e) => set('trangThai', e.target.value)}><option value="Hoạt động">Hoạt động</option><option value="Đã hủy">Đã hủy</option></select></Field></div>}
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Hủy</button><button className="btn-primary">{union ? 'Lưu' : ed.maSK ? 'Lưu & gửi duyệt' : 'Tạo & gửi duyệt'}</button></div>
        {!union && <p className="text-xs text-slate-500 sm:col-span-2">Sự kiện mới hoặc đã chỉnh sửa cần Đoàn – Hội duyệt trước khi sinh viên thấy và check-in.</p>}
      </form>
    </Modal>
  );
}
