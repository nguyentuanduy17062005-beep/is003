import { useCallback, useEffect, useState, useRef } from 'react';
import { flushSync, createPortal } from 'react-dom';
import { Toaster, toast as sonner } from 'sonner';
import { Moon, Sun, X, TrendingUp, TrendingDown, AlertTriangle, HelpCircle } from 'lucide-react';

/* ---------- Theme toggle: icon xoay/biến hình + View Transitions lan tỏa từ vị trí nút ---------- */
export function ThemeToggle({ className = '' }) {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  const ref = useRef();
  const toggle = (e) => {
    const next = !dark, root = document.documentElement;
    const apply = () => {
      root.classList.toggle('dark', next);
      root.style.colorScheme = next ? 'dark' : 'light';
      localStorage.theme = next ? 'dark' : 'light';
      setDark(next);
    };
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2, y = e.clientY || rect.top + rect.height / 2;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced) { // fallback: chuyển màu mượt
      root.classList.add('theme-anim'); apply(); setTimeout(() => root.classList.remove('theme-anim'), 600); return;
    }
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(() => flushSync(apply));
    t.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  };
  const ico = 'absolute inset-0 m-auto transition-all duration-500 ease-out';
  return (
    <button ref={ref} onClick={toggle} title={dark ? 'Chuyển sang sáng' : 'Chuyển sang tối'} aria-label="Đổi giao diện sáng/tối"
      className={`btn-ghost ${className.includes('absolute') ? '' : 'relative'} !h-10 !w-10 !p-0 overflow-hidden ${className}`}>
      <Sun size={18} className={`${ico} text-amber-500 ${dark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'}`} />
      <Moon size={18} className={`${ico} text-indigo-300 ${dark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0'}`} />
    </button>
  );
}

/* ---------- Toast (sonner) — giữ nguyên API toast.ok / toast.err ---------- */
const api = { ok: (m) => sonner.success(m), err: (m) => sonner.error(m) };
export const useToast = () => api;
export function ToastProvider({ children }) {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const mo = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);
  return (<>{children}<Toaster position="top-center" richColors closeButton theme={dark ? 'dark' : 'light'} toastOptions={{ style: { fontFamily: 'inherit', borderRadius: 14 } }} /></>);
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  // Portal ra <body>: modal luôn phủ toàn màn hình, không bị ảnh hưởng bởi transform/animation của trang cha (Safari)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} className={`card slidein max-h-[92vh] w-full overflow-y-auto rounded-b-none !bg-white p-6 dark:!bg-[#111827] sm:rounded-b-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 transition hover:bg-slate-100 dark:hover:bg-white/10"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export const Field = ({ label, children }) => (<div><label className="label">{label}</label>{children}</div>);

/* ---------- Skeleton loading ---------- */
export const Skeleton = ({ className = '' }) => <div className={`skeleton rounded-xl ${className}`} />;
export const Spinner = () => (
  <div className="space-y-3 p-4" role="status" aria-label="Đang tải">
    <Skeleton className="h-7 w-1/3" /><Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20 w-5/6" />
  </div>
);
export const Empty = ({ children }) => <div className="p-12 text-center text-sm text-slate-500">{children}</div>;

export function useLoad(fn, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    try { setError(''); setData(await fn()); } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

/* ---------- Badge pill có chấm (pulse cho "đang diễn ra") ---------- */
const TONES = {
  slate: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300', green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300', amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  red: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};
export const Badge = ({ color = 'slate', pulse, children }) => (
  <span className={`badge ${TONES[color]}`}><span className={`dot ${pulse ? 'dot-pulse' : ''}`} />{children}</span>
);

/* ---------- Avatar chữ cái nền gradient ---------- */
const GRADS = ['from-blue-500 to-indigo-600', 'from-fuchsia-500 to-purple-600', 'from-emerald-500 to-teal-600', 'from-amber-500 to-orange-600', 'from-rose-500 to-pink-600', 'from-cyan-500 to-sky-600'];
export function Avatar({ name = '?', size = 36 }) {
  const parts = String(name).trim().split(/\s+/);
  const ch = (parts[parts.length - 1]?.[0] || '?').toUpperCase();
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  return <div style={{ width: size, height: size, fontSize: size * 0.4 }} className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ${GRADS[h % GRADS.length]}`}>{ch}</div>;
}

/* ---------- KPI card (Bento): icon nền gradient + % tăng trưởng ---------- */
const TONE_G = { brand: 'from-blue-500 to-indigo-600 shadow-blue-500/30', green: 'from-emerald-500 to-teal-600 shadow-emerald-500/30', amber: 'from-amber-500 to-orange-600 shadow-amber-500/30', rose: 'from-rose-500 to-pink-600 shadow-rose-500/30' };
export function growth(now, prev) { return prev > 0 ? Math.round(((now - prev) / prev) * 100) : now > 0 ? 100 : null; }
export const Stat = ({ icon: Icon, label, value, tone = 'brand', delta, hint }) => (
  <div className="card lift flex items-start justify-between gap-3 p-5">
    <div className="min-w-0">
      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</div>
      <div className="num mt-1.5 text-3xl font-extrabold tracking-tight">{value}</div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        {delta !== undefined && delta !== null && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${delta >= 0 ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'}`}>
            {delta >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{delta >= 0 ? '+' : ''}{delta}%
          </span>
        )}
        {hint && <span className="text-slate-400">{hint}</span>}
      </div>
    </div>
    <div className={`rounded-2xl bg-gradient-to-br p-3 text-white shadow-lg ${TONE_G[tone]}`}><Icon size={22} /></div>
  </div>
);

/* ---------- Hộp xác nhận đẹp (thay confirm() của trình duyệt) ---------- */
import { createContext, useContext } from 'react';
const ConfirmCtx = createContext(null);
export const useConfirm = () => useContext(ConfirmCtx);
export function ConfirmProvider({ children }) {
  const [st, setSt] = useState(null);
  const ask = useCallback((opts) => new Promise((resolve) => setSt({ ...(typeof opts === 'string' ? { message: opts } : opts), resolve })), []);
  const close = (v) => { st.resolve(v); setSt(null); };
  useEffect(() => {
    if (!st) return;
    const k = (e) => { if (e.key === 'Escape') close(false); if (e.key === 'Enter') close(true); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const danger = (st?.tone || 'danger') === 'danger';
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      {st && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onMouseDown={() => close(false)}>
          <div onMouseDown={(e) => e.stopPropagation()} className="card slidein w-full max-w-sm !bg-white p-6 text-center shadow-2xl dark:!bg-[#111827]">
            <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${danger ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15' : 'bg-blue-100 text-blue-600 dark:bg-blue-500/15'}`}>
              {danger ? <AlertTriangle size={28} /> : <HelpCircle size={28} />}
            </div>
            <h3 className="text-lg font-extrabold">{st.title || 'Xác nhận thao tác'}</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{st.message}</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button className="btn-ghost" onClick={() => close(false)}>Hủy bỏ</button>
              <button autoFocus className={danger ? 'btn-danger' : 'btn-primary'} onClick={() => close(true)}>{st.confirmText || 'Đồng ý'}</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  );
}
