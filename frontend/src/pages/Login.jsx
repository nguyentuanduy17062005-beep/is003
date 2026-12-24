import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, QrCode, Users, ShieldCheck } from 'lucide-react';
import { useAuth, HOME } from '../auth';
import { ThemeToggle } from '../components/ui';

const DEMOS = [
  { u: 'student', label: 'Sinh viên', icon: QrCode },
  { u: 'adminclb', label: 'Admin CLB', icon: Users },
  { u: 'doantruong', label: 'Đoàn – Hội', icon: ShieldCheck },
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [username, setU] = useState('');
  const [password, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e?.preventDefault(); setErr(''); setBusy(true);
    try { const u = await login(username, password); nav(HOME[u.role], { replace: true }); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-4 dark:from-[#0b1120] dark:via-[#0f1b3d] dark:to-indigo-950">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" /><div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 shadow-xl backdrop-blur" style={{ animation: "floaty 4s ease-in-out infinite" }}><GraduationCap size={34} /></div>
          <h1 className="text-2xl font-extrabold">IS003 · Đoàn viên & CLB</h1>
          <p className="text-sm text-white/80">Quản lý CLB, sự kiện và điểm rèn luyện trên nền tảng số</p>
        </div>
        <form onSubmit={submit} className="card page-in relative space-y-4 !bg-white/95 p-7 shadow-2xl dark:!bg-[#111827]/80">
          <div><label className="label">Tên đăng nhập</label><input className="input" value={username} onChange={(e) => setU(e.target.value)} autoFocus autoComplete="username" /></div>
          <div><label className="label flex justify-between"><span>Mật khẩu</span><Link to="/forgot" className="font-semibold normal-case tracking-normal text-brand-600 hover:underline dark:text-blue-400">Quên mật khẩu?</Link></label><input className="input" type="password" value={password} onChange={(e) => setP(e.target.value)} autoComplete="current-password" /></div>
          {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">{err}</div>}
          <button className="btn-primary w-full" disabled={busy || !username || !password}><LogIn size={18} /> Đăng nhập</button>
          <p className="text-center text-sm text-slate-600 dark:text-slate-400">Chưa có tài khoản? <Link to="/register" className="font-bold text-brand-600 hover:underline dark:text-blue-400">Đăng ký sinh viên</Link></p>
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-2 text-center text-xs text-slate-500">Tài khoản demo (mật khẩu: <b>123456</b>) — bấm để điền nhanh</div>
            <div className="grid grid-cols-3 gap-2">
              {DEMOS.map((d) => (
                <button type="button" key={d.u} onClick={() => { setU(d.u); setP('123456'); }} className="btn-ghost flex-col !gap-1 !py-3 !text-xs">
                  <d.icon size={18} />{d.label}<span className="font-mono text-[10px] text-slate-400">{d.u}</span>
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
