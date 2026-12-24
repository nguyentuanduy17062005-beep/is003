import { Users, CalendarDays, Ticket, ScanLine } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from 'recharts';
import { api } from '../../api';
import { useLoad, Spinner, Stat, growth } from '../../components/ui';

const COLORS = ['#3b6cf5', '#8b5cf6', '#10b981', '#f59e0b'];
const tip = { contentStyle: { borderRadius: 12, border: '1px solid rgb(148 163 184 / .3)', boxShadow: '0 8px 24px rgb(0 0 0 / .12)' } };

export default function Dashboard() {
  const { data } = useLoad(() => api.get('/club/stats'));
  if (!data) return <Spinner />;
  const { kpi } = data;
  const rate = kpi.soDangKy ? Math.round((kpi.soCheckIn / kpi.soDangKy) * 100) : 0;
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold">Dashboard CLB</h1><p className="text-sm text-slate-500">Học kỳ {data.hocKy}</p></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Users} label="Thành viên hoạt động" value={kpi.soThanhVien} />
        <Stat icon={CalendarDays} label="Sự kiện" value={kpi.soSuKien} tone="amber" />
        <Stat icon={Ticket} label="Lượt đăng ký" value={kpi.soDangKy} tone="green" />
        <Stat icon={ScanLine} label="Lượt check-in" value={kpi.soCheckIn} tone="rose" delta={growth(kpi.ciTuanNay, kpi.ciTuanTruoc)} hint={`${rate}% tham gia · so với tuần trước`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 font-extrabold">Đăng ký vs Check-in theo sự kiện</div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.perEvent} barGap={6}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} />
              <XAxis dataKey="tenSK" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(s) => (s.length > 14 ? s.slice(0, 14) + '…' : s)} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} /><Tooltip {...tip} cursor={{ fill: 'rgb(148 163 184 / .12)' }} /><Legend />
              <Bar dataKey="soDangKy" name="Đăng ký" fill="#3b6cf5" radius={[8, 8, 0, 0]} />
              <Bar dataKey="soCheckIn" name="Check-in" fill="#10b981" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card flex flex-col p-5">
          <div className="mb-2 font-extrabold">Cơ cấu thành viên</div>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart><Pie data={data.roles} dataKey="soSV" nameKey="ten" innerRadius={62} outerRadius={95} paddingAngle={3} stroke="none">
              {data.roles.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie><Tooltip {...tip} /><Legend /></PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
