import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, UserPlus, ArrowLeft } from 'lucide-react';
import { api, setToken } from '../api';
import { ThemeToggle } from '../components/ui';

export default function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ maSV: '', email: '', username: '', password: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.password !== f.confirm) return setErr('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try {
      const r = await api.post('/auth/register', { maSV: f.maSV, email: f.email, username: f.username, password: f.password });
      setToken(r.token); location.href = '/student'; // vào thẳng không gian sinh viên
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-4 dark:from-[#0b1120] dark:via-[#0f1b3d] dark:to-indigo-950">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" /><div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <div className="mb-5 text-center text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shadow-xl backdrop-blur"><GraduationCap size={30} /></div>
          <h1 className="text-2xl font-extrabold">Đăng ký tài khoản sinh viên</h1>
          <p className="text-sm text-white/80">Dùng MSSV và email đã đăng ký với nhà trường</p>
        </div>
        <form onSubmit={submit} className="card page-in relative space-y-4 !bg-white/95 p-7 shadow-2xl dark:!bg-[#111827]/80">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">MSSV</label><input className="input" required value={f.maSV} onChange={set('maSV')} placeholder="2280600101" autoFocus /></div>
            <div><label className="label">Email sinh viên</label><input className="input" type="email" required value={f.email} onChange={set('email')} placeholder="ten@student.edu.vn" /></div>
          </div>
          <div><label className="label">Tên đăng nhập</label><input className="input" required value={f.username} onChange={set('username')} autoComplete="username" placeholder="3–30 ký tự" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Mật khẩu</label><input className="input" type="password" required minLength={6} value={f.password} onChange={set('password')} autoComplete="new-password" /></div>
            <div><label className="label">Nhập lại</label><input className="input" type="password" required value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></div>
          </div>
          {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">{err}</div>}
          <button className="btn-primary w-full" disabled={busy}><UserPlus size={18} />Tạo tài khoản</button>
          <p className="text-center text-xs text-slate-500">Chưa có trong danh sách sinh viên? Hãy liên hệ Đoàn – Hội để được thêm vào hệ thống. Tài khoản Admin CLB và Đoàn – Hội do Đoàn – Hội cấp.</p>
          <Link to="/login" className="flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline dark:text-blue-400"><ArrowLeft size={15} />Quay lại đăng nhập</Link>
        </form>
      </div>
    </div>
  );
}
