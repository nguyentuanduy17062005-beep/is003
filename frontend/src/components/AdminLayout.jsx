import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LogOut, Menu, GraduationCap, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '../auth';
import { ThemeToggle, Avatar } from './ui';
import { NotificationBell, ChangePasswordButton } from './Account';

export default function AdminLayout({ title, nav, children }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(localStorage.sidebar === '1');
  const toggleCollapse = () => { setCollapsed((c) => { localStorage.sidebar = c ? '0' : '1'; return !c; }); };
  const mini = collapsed; // chỉ áp dụng ≥ lg

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0b1220] text-slate-300 transition-all duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mini ? 'lg:w-[76px]' : 'lg:w-64'} ${open ? '' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 border-b border-white/10 p-5">
          <div className="shrink-0 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 p-2 text-white shadow-lg shadow-blue-600/30"><GraduationCap size={22} /></div>
          <div className={mini ? 'lg:hidden' : ''}><div className="font-extrabold text-white">IS003</div><div className="text-xs text-slate-400">{title}</div></div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} title={n.label}
              className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 ${mini ? 'lg:justify-center' : ''} ${isActive ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white'}`}>
              {({ isActive }) => (<>
                <span className={`absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-blue-400 to-indigo-500 transition-all duration-300 ${isActive ? 'opacity-100' : 'h-2 opacity-0'}`} />
                <n.icon size={19} className={`shrink-0 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-blue-400' : ''}`} />
                <span className={mini ? 'lg:hidden' : ''}>{n.label}</span>
              </>)}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className={`mb-2 flex items-center gap-3 rounded-xl p-2 ${mini ? 'lg:justify-center' : ''}`}>
            <Avatar name={user.hoTen} size={36} />
            <div className={`min-w-0 ${mini ? 'lg:hidden' : ''}`}><div className="truncate text-sm font-bold text-white">{user.hoTen}</div><div className="truncate text-xs text-slate-400">@{user.username}</div></div>
          </div>
          <ChangePasswordButton className={`btn mb-2 w-full bg-white/5 text-slate-200 hover:bg-white/10 ${mini ? 'lg:!px-0' : '!justify-start'}`}><span className={mini ? 'lg:hidden' : ''}>Đổi mật khẩu</span></ChangePasswordButton>
          <button onClick={logout} title="Đăng xuất" className={`btn w-full bg-white/5 text-slate-200 hover:bg-white/10 ${mini ? 'lg:!px-0' : '!justify-start'}`}><LogOut size={16} /><span className={mini ? 'lg:hidden' : ''}>Đăng xuất</span></button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/70 bg-white/75 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-[#0b1120]/75">
          <div className="flex items-center gap-2">
            <button className="btn-ghost !h-10 !w-10 !p-0 lg:hidden" onClick={() => setOpen(true)}><Menu size={20} /></button>
            <button className="btn-ghost hidden !h-10 !w-10 !p-0 lg:inline-flex" onClick={toggleCollapse} title="Thu gọn / mở rộng menu">{mini ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
            <div className="ml-2 hidden text-sm font-semibold text-slate-500 sm:block">{user.tenCLB || 'Đoàn – Hội toàn trường'}</div>
          </div>
          <div className="flex items-center gap-2"><NotificationBell /><ThemeToggle /></div>
        </header>
        <main className="p-4 lg:p-8"><div key={pathname} className="page-in mx-auto max-w-[1400px]">{children}</div></main>
      </div>
    </div>
  );
}
