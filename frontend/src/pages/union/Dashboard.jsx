import { GraduationCap, Flag, CalendarDays, ScanLine, FileSpreadsheet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, download } from '../../api';
import { useLoad, useToast, Spinner, Stat, growth } from '../../components/ui';

const tip = { contentStyle: { borderRadius: 12, border: '1px solid rgb(148 163 184 / .3)', boxShadow: '0 8px 24px rgb(0 0 0 / .12)' } };
const Chart = ({ title, data, bars, className = '' }) => (
  <div className={`card p-5 ${className}`}><div className="mb-4 font-extrabold">{title}</div>
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={data} barGap={6}><CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} /><XAxis dataKey="ten" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <Tooltip {...tip} cursor={{ fill: 'rgb(148 163 184 / .12)' }} /><Legend />
        {bars.map((b) => <Bar key={b.k} dataKey={b.k} name={b.n} fill={b.c} radius={[8, 8, 0, 0]} />)}</BarChart>
    </ResponsiveContainer></div>
);

export default function Dashboard() {
  const toast = useToast();
  const { data } = useLoad(() => api.get('/union/stats'));
  if (!data) return <Spinner />;
  const k = data.kpi;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Dashboard toàn trường</h1><p className="text-sm text-slate-500">Học kỳ {data.hocKy}</p></div>
        <button className="btn-primary" onClick={() => download(`/union/report.xlsx?hocKy=${data.hocKy}`, `bao-cao-${data.hocKy}.xlsx`).catch((e) => toast.err(e.message))}><FileSpreadsheet size={16} />Xuất báo cáo điểm rèn luyện</button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={GraduationCap} label="Sinh viên" value={k.soSV} />
        <Stat icon={Flag} label="CLB hoạt động" value={k.soThanhVien} tone="amber" />
        <Stat icon={CalendarDays} label="Sự kiện" value={k.soSuKien} tone="green" />
        <Stat icon={ScanLine} label="Lượt check-in" value={k.soCheckIn} tone="rose" delta={growth(k.ciTuanNay, k.ciTuanTruoc)} hint={`${k.tongDiem} điểm đã cấp · so với tuần trước`} />
      </div>
      {/* Bento: ô lớn + ô nhỏ */}
      <div className="grid gap-4 lg:grid-cols-6">
        <Chart className="lg:col-span-4" title="Hoạt động theo CLB" data={data.byClb} bars={[{ k: 'soSuKien', n: 'Sự kiện', c: '#f59e0b' }, { k: 'soDangKy', n: 'Đăng ký', c: '#3b6cf5' }, { k: 'soCheckIn', n: 'Check-in', c: '#10b981' }]} />
        <Chart className="lg:col-span-2" title="Điểm rèn luyện theo khoa" data={data.byKhoa} bars={[{ k: 'tongDiem', n: 'Tổng điểm', c: '#3b6cf5' }]} />
        <Chart className="lg:col-span-6" title="Điểm rèn luyện theo lớp" data={data.byLop} bars={[{ k: 'tongDiem', n: 'Tổng điểm', c: '#8b5cf6' }, { k: 'soSV', n: 'Số SV', c: '#94a3b8' }]} />
      </div>
    </div>
  );
}
