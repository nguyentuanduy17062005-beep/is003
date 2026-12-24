import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, KeyRound, CheckCheck } from 'lucide-react';
import { io } from 'socket.io-client';
import { api, getToken, API_URL } from '../api';
import { Modal, Field, useToast } from './ui';

/* ---------- Đổi mật khẩu ---------- */
export function ChangePasswordModal({ onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ oldPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (f.newPassword !== f.confirm) return toast.err('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try { await api.post('/auth/change-password', { oldPassword: f.oldPassword, newPassword: f.newPassword }); toast.ok('Đã đổi mật khẩu'); onClose(); }
    catch (ex) { toast.err(ex.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Đổi mật khẩu" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Mật khẩu hiện tại"><input className="input" type="password" required autoFocus autoComplete="current-password" value={f.oldPassword} onChange={set('oldPassword')} /></Field>
        <Field label="Mật khẩu mới (≥ 6 ký tự)"><input className="input" type="password" required minLength={6} autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} /></Field>
        <Field label="Nhập lại mật khẩu mới"><input className="input" type="password" required autoComplete="new-password" value={f.confirm} onChange={set('confirm')} /></Field>
        <div className="flex justify-end gap-2 pt-1"><button type="button" className="btn-ghost" onClick={onClose}>Hủy</button><button className="btn-primary" disabled={busy}>Đổi mật khẩu</button></div>
      </form>
    </Modal>
  );
}
export function ChangePasswordButton({ className = '', children }) {
  const [open, setOpen] = useState(false);
  return (<>
    <button className={className} onClick={() => setOpen(true)} title="Đổi mật khẩu"><KeyRound size={16} />{children}</button>
    {open && <ChangePasswordModal onClose={() => setOpen(false)} />}
  </>);
}

/* ---------- Chuông thông báo (Admin CLB / Đoàn – Hội): lưu DB + realtime ---------- */
export function NotificationBell() {
  const toast = useToast(); const nav = useNavigate();
  const [data, setData] = useState({ items: [], chuaDoc: 0 });
  const [open, setOpen] = useState(false);
  const box = useRef();
  const load = () => api.get('/notifications').then(setData).catch(() => {});
  useEffect(() => {
    load();
    const s = io(API_URL || undefined, { auth: { token: getToken() } });
    s.on('notify', (n) => { toast.ok(n.noiDung); load(); });
    return () => s.disconnect();
  }, []);
  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);
  const readAll = async () => { await api.post('/notifications/read-all'); load(); };
  const ago = (t) => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : new Date(t).toLocaleDateString('vi-VN'); };
  return (
    <div className="relative" ref={box}>
      <button className="btn-ghost relative !h-10 !w-10 !p-0" onClick={() => setOpen((o) => !o)} title="Thông báo">
        <Bell size={18} />
        {data.chuaDoc > 0 && <span className="num absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#0b1120]">{data.chuaDoc}</span>}
      </button>
      {open && (
        <div className="card slidein absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden !bg-white shadow-2xl dark:!bg-[#111827]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
            <div className="font-extrabold">Thông báo</div>
            {data.chuaDoc > 0 && <button className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-blue-400" onClick={readAll}><CheckCheck size={14} />Đánh dấu đã đọc</button>}
          </div>
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-white/5">
            {!data.items.length && <div className="p-8 text-center text-sm text-slate-500">Chưa có thông báo nào</div>}
            {data.items.map((n) => (
              <button key={n.maTB} onClick={() => { setOpen(false); if (n.duongDan) nav(n.duongDan); }} className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-white/5 ${n.daDoc ? '' : 'bg-blue-50/60 dark:bg-blue-500/10'}`}>
                <div className="flex gap-2">{!n.daDoc && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />}<div><div className="text-sm font-medium leading-snug">{n.noiDung}</div><div className="mt-0.5 text-xs text-slate-500">{ago(n.thoiDiem)}</div></div></div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
