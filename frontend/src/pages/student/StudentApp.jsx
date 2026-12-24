import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, Ticket, ScanLine, Trophy, LogOut } from 'lucide-react';
import { useAuth } from '../../auth';
import { ThemeToggle, Avatar } from '../../components/ui';
import { ChangePasswordButton } from '../../components/Account';
import Events from './Events';
import Tickets from './Tickets';
import Scan from './Scan';
import Points from './Points';

const TABS = [
  { to: 'events', label: 'Sự kiện', icon: CalendarDays },
  { to: 'tickets', label: 'Vé của tôi', icon: Ticket },
  { to: 'scan', label: 'Check-in', icon: ScanLine },
  { to: 'points', label: 'Điểm RL', icon: Trophy },
];

export default function StudentApp() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-slate-50 dark:bg-slate-950 sm:border-x sm:border-slate-200 sm:dark:border-slate-800">
      <header className="sticky top-0 z-20 overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 px-4 pb-5 pt-4 text-white shadow-lg shadow-indigo-600/20">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full ring-2 ring-white/40"><Avatar name={user.hoTen} size={44} /></div>
            <div><div className="text-xs text-white/70">Xin chào,</div><div className="font-extrabold leading-tight">{user.hoTen}</div><div className="num text-xs text-white/70">{user.maSV} · {user.maLop}</div></div>
          </div>
          <div className="flex items-center gap-2">
            <ChangePasswordButton className="btn-ghost !h-10 !w-10 !border-white/30 !bg-white/10 !p-0 !text-white hover:!bg-white/20" />
            <ThemeToggle className="!border-white/30 !bg-white/10 hover:!bg-white/20" />
            <button onClick={logout} className="btn-ghost !h-10 !w-10 !border-white/30 !bg-white/10 !p-0 !text-white hover:!bg-white/20" title="Đăng xuất"><LogOut size={18} /></button>
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 pb-28"><div key={pathname} className="page-in">
        <Routes>
          <Route path="events" element={<Events />} />
          <Route path="tickets" element={<Tickets />} />
          <Route path="scan" element={<Scan />} />
          <Route path="points" element={<Points />} />
          <Route path="*" element={<Navigate to="events" replace />} />
        </Routes>
      </div></main>
      <nav className="fixed inset-x-3 bottom-3 z-30 mx-auto grid max-w-[34rem] grid-cols-4 rounded-2xl border border-slate-200/70 bg-white/85 p-1.5 shadow-xl shadow-slate-900/10 backdrop-blur-xl dark:border-white/10 dark:bg-[#111827]/85">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} className={({ isActive }) => `relative flex flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition-all duration-300 ${isActive ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
            <t.icon size={21} />{t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
