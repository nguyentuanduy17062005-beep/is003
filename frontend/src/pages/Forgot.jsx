import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, KeyRound, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { ThemeToggle, useToast } from '../components/ui';

export default function Forgot() {
  const nav = useNavigate(); const toast = useToast();
  const [f, setF] = useState({ maSV: '', email: '', newPassword: '', confirm: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.newPassword !== f.confirm) return setErr('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try { await api.post('/auth/forgot-password', { maSV: f.maSV, email: f.email, newPassword: f.newPassword }); toast.ok('Đã đặt lại mật khẩu, hãy đăng nhập'); nav('/login'); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-4 dark:from-[#0b1120] dark:via-[#0f1b3d] dark:to-indigo-950">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <div className="mb-5 text-center text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shadow-xl backdrop-blur"><GraduationCap size={30} /></div>
          <h1 className="text-2xl font-extrabold">Quên mật khẩu</h1>
          <p className="text-sm text-white/80">Xác minh bằng MSSV và email đã đăng ký với nhà trường</p>
        </div>
        <form onSubmit={submit} className="card page-in space-y-4 !bg-white/95 p-7 shadow-2xl dark:!bg-[#111827]/80">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">MSSV</label><input className="input" required autoFocus value={f.maSV} onChange={set('maSV')} placeholder="2280600101" /></div>
            <div><label className="label">Email sinh viên</label><input className="input" type="email" required value={f.email} onChange={set('email')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Mật khẩu mới</label><input className="input" type="password" required minLength={6} value={f.newPassword} onChange={set('newPassword')} autoComplete="new-password" /></div>
            <div><label className="label">Nhập lại</label><input className="input" type="password" required value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></div>
          </div>
          {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">{err}</div>}
          <button className="btn-primary w-full" disabled={busy}><KeyRound size={18} />Đặt lại mật khẩu</button>
          <p className="text-center text-xs text-slate-500">Tài khoản Admin CLB và Đoàn – Hội: nhờ Đoàn – Hội đặt lại trong mục Tài khoản.</p>
          <Link to="/login" className="flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline dark:text-blue-400"><ArrowLeft size={15} />Quay lại đăng nhập</Link>
        </form>
      </div>
    </div>
  );
}
