// Toàn bộ dữ liệu đi qua Backend API. Token JWT lưu ở sessionStorage => mỗi tab/cửa sổ đăng nhập một tài khoản riêng (test realtime 2 cửa sổ).
// Production: đặt VITE_API_URL=https://<backend>.onrender.com (không có dấu / cuối). Dev: để trống, Vite proxy lo.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const getToken = () => sessionStorage.getItem('token');
export const setToken = (t) => (t ? sessionStorage.setItem('token', t) : sessionStorage.removeItem('token'));

async function request(method, url, body, isForm) {
  const headers = {};
  const t = getToken();
  if (t) headers.Authorization = `Bearer ${t}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_URL}/api${url}`, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  if (res.status === 401 && getToken()) { setToken(null); location.href = '/login'; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Lỗi ${res.status}`);
  return data;
}
export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b ?? {}),
  put: (u, b) => request('PUT', u, b ?? {}),
  del: (u) => request('DELETE', u),
  upload: (u, file) => { const f = new FormData(); f.append('file', file); return request('POST', u, f, true); },
};

export async function download(url, filename) {
  const res = await fetch(`${API_URL}/api${url}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Không tải được file');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob()); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const fmtDT = (s) => new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
export const fmtTime = (s) => new Date(s).toLocaleTimeString('vi-VN');
export const fmtDate = (s) => new Date(s).toLocaleDateString('vi-VN');
// <input type="datetime-local"> <-> ISO
export const toLocalInput = (s) => { const d = new Date(s); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
export const toISO = (s) => new Date(s).toISOString();

// "15:00 – 17:00 · 24/12/2026" nếu cùng ngày, ngược lại "15:00 24/12 → 17:00 25/12/2026"
export const fmtRange = (a, b) => {
  const x = new Date(a), y = new Date(b), t = (d) => d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), dd = (d) => d.toLocaleDateString('vi-VN');
  return x.toDateString() === y.toDateString() ? `${t(x)} – ${t(y)} · ${dd(x)}` : `${t(x)} ${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')} → ${t(y)} ${dd(y)}`;
};
