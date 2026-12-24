import { api, fmtDT } from '../../api';
import { useLoad, Spinner, Empty } from '../../components/ui';

function Ring({ value, max = 100, size = 200, stroke = 16 }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.min(value / max, 1);
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-200 dark:stroke-slate-800" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" stroke="url(#g)" strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: 'stroke-dashoffset 1s ease' }} />
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#3b6cf5" /><stop offset="100%" stopColor="#8b5cf6" /></linearGradient></defs>
    </svg>
  );
}

export default function Points() {
  const { data } = useLoad(() => api.get('/student/points'));
  if (!data) return <Spinner />;
  return (
    <div className="space-y-4">
      <div className="card relative flex flex-col items-center overflow-hidden p-6"><div className="pointer-events-none absolute -top-16 h-40 w-40 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Học kỳ {data.hocKy}</div>
        <div className="relative">
          <Ring value={data.tongDiem} max={data.toiDa} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-4xl font-extrabold">{data.tongDiem}<span className="text-lg font-semibold text-slate-400">/{data.toiDa}đ</span></div>
            <div className="mt-1 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-0.5 text-sm font-bold text-white shadow-md shadow-blue-600/25">Xếp loại {data.xepLoai}</div>
          </div>
        </div>
      </div>
      <div className="card divide-y divide-slate-100 dark:divide-white/5">
        <div className="p-4 font-bold">Lịch sử tham gia</div>
        {data.history.length === 0 ? <Empty>Chưa có hoạt động nào được ghi nhận.</Empty> : data.history.map((h, i) => (
          <div key={i} className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0"><div className="truncate font-medium">{h.tenSK}</div><div className="text-xs text-slate-500">{h.tenCLB} · {fmtDT(h.thoiDiemCheckIn)}</div></div>
            <div className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">+{h.soDiem}đ</div>
          </div>
        ))}
      </div>
    </div>
  );
}
