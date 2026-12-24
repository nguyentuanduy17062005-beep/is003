import { CalendarClock, MapPin, CheckCircle2, Ticket as TicketIcon } from 'lucide-react';
import { api, fmtDT } from '../../api';
import { useLoad, useToast, useConfirm, Spinner, Empty } from '../../components/ui';

export function TicketCard({ t, onCancel }) {
  const done = t.daCheckIn;
  return (
    <div className={`lift relative overflow-hidden rounded-2xl shadow-lg transition-all duration-300 hover:-translate-y-0.5 ${done ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/25' : 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 shadow-indigo-600/25'} text-white`}>
      <div className="flex items-start justify-between p-4">
        <div className="min-w-0 pr-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/70">{t.tenCLB}</div>
          <h3 className="mt-1 text-base font-bold leading-snug">{t.tenSK}</h3>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[10px] uppercase text-white/70">Mã vé</div>
          <div className="font-mono text-xl font-extrabold">#{String(t.maDK).padStart(3, '0')}</div>
        </div>
      </div>
      <div className="space-y-1 px-4 pb-4 text-sm text-white/90">
        <div className="flex items-center gap-2"><CalendarClock size={15} />{fmtDT(t.thoiGianBatDau)}</div>
        <div className="flex items-center gap-2"><MapPin size={15} />{t.diaDiem}</div>
      </div>
      {/* đường xé vé */}
      <div className="relative">
        <div className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[var(--page-bg)]" />
        <div className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-[var(--page-bg)]" />
        <div className="mx-4 border-t-2 border-dashed border-white/40" />
      </div>
      <div className="flex items-center justify-between p-4">
        <div className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold ${done ? 'bg-white text-emerald-700' : 'bg-white/20'}`}>
          {done ? <><CheckCircle2 size={16} />Đã tham gia +{t.soDiem ?? 0}đ</> : <><TicketIcon size={16} />Đã đăng ký</>}
        </div>
        {t.canCancel && <button onClick={() => onCancel(t)} className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25">Hủy đăng ký</button>}
        {!done && t.daKetThuc && <span className="text-xs text-white/70">Đã kết thúc</span>}
      </div>
      <div className="zigzag" />
    </div>
  );
}

export default function Tickets() {
  const toast = useToast(); const confirm = useConfirm();
  const { data, reload } = useLoad(() => api.get('/student/tickets'));
  const cancel = async (t) => {
    if (!(await confirm({ title: 'Hủy đăng ký?', message: `Bạn muốn hủy vé sự kiện "${t.tenSK}"? Bạn có thể đăng ký lại nếu còn chỗ.`, confirmText: 'Hủy đăng ký' }))) return;
    try { await api.del(`/student/registrations/${t.maDK}`); toast.ok('Đã hủy đăng ký'); reload(); } catch (e) { toast.err(e.message); }
  };
  if (!data) return <Spinner />;
  if (!data.length) return <Empty>Bạn chưa đăng ký sự kiện nào.</Empty>;
  return <div className="space-y-4">{data.map((t) => <TicketCard key={t.maDK} t={t} onCancel={cancel} />)}</div>;
}
