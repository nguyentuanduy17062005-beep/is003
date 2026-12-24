import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, fmtDate } from '../../api';
import { useLoad, useToast, Spinner, Empty, Modal, Field, Badge, Avatar, useConfirm } from '../../components/ui';

const ROLES = ['Chủ nhiệm', 'Phó chủ nhiệm', 'Thủ quỹ', 'Thành viên'];
export default function Members() {
  const toast = useToast(); const confirm = useConfirm();
  const { data, reload } = useLoad(() => api.get('/club/members'));
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState(''); const [found, setFound] = useState([]);
  const [pick, setPick] = useState(''); const [vaiTro, setVaiTro] = useState('Thành viên');

  const search = async (v) => { setQ(v); setFound(v.length >= 1 ? await api.get(`/club/students/search?q=${encodeURIComponent(v)}`).catch(() => []) : []); };
  const add = async (e) => {
    e.preventDefault();
    try { await api.post('/club/members', { maSV: pick, vaiTro }); toast.ok('Đã thêm thành viên'); setAdding(false); setPick(''); setQ(''); setFound([]); reload(); }
    catch (ex) { toast.err(ex.message); }
  };
  const upd = async (m, body) => { try { await api.put(`/club/members/${m.maSV}`, body); reload(); } catch (e) { toast.err(e.message); } };
  const del = async (m) => { if (!(await confirm({ title: 'Xóa thành viên?', message: `Xóa ${m.hoTen} (${m.maSV}) khỏi CLB?`, confirmText: 'Xóa khỏi CLB' }))) return; try { await api.del(`/club/members/${m.maSV}`); reload(); } catch (e) { toast.err(e.message); } };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Thành viên CLB</h1>
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} />Thêm thành viên</button></div>
      <div className="card overflow-x-auto">
        {!data ? <Spinner /> : !data.length ? <Empty>CLB chưa có thành viên.</Empty> : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-white/10 dark:bg-white/5"><tr>
              {['Thành viên', 'Lớp', 'Vai trò', 'Ngày tham gia', 'Trạng thái', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {data.map((m) => (
                <tr key={m.maSV}>
                  <td className="td"><div className="flex items-center gap-3"><Avatar name={m.hoTen} /><div><div className="font-semibold">{m.hoTen}</div><div className="font-mono text-xs text-slate-500">{m.maSV}</div></div></div></td><td className="td">{m.maLop}</td>
                  <td className="td"><select className="input !w-auto !py-1" value={m.vaiTro} onChange={(e) => upd(m, { vaiTro: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></td>
                  <td className="td">{fmtDate(m.ngayThamGia)}</td>
                  <td className="td"><button onClick={() => upd(m, { trangThai: m.trangThai === 'Hoạt động' ? 'Đã rời' : 'Hoạt động' })}><Badge color={m.trangThai === 'Hoạt động' ? 'green' : 'slate'} pulse={false}>{m.trangThai}</Badge></button></td>
                  <td className="px-2"><button className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30" onClick={() => del(m)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {adding && (
        <Modal title="Thêm thành viên" onClose={() => setAdding(false)}>
          <form onSubmit={add} className="space-y-3">
            <Field label="Tìm sinh viên (MSSV / tên)"><input className="input" value={q} onChange={(e) => search(e.target.value)} autoFocus /></Field>
            <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {found.map((s) => (
                <button type="button" key={s.maSV} onClick={() => { setPick(s.maSV); setQ(`${s.maSV} – ${s.hoTen}`); setFound([]); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                  <b>{s.maSV}</b> – {s.hoTen} <span className="text-slate-500">({s.maLop})</span></button>))}
              {!found.length && <div className="p-3 text-xs text-slate-500">{pick ? `Đã chọn ${pick}` : 'Gõ để tìm kiếm…'}</div>}
            </div>
            <Field label="Vai trò"><select className="input" value={vaiTro} onChange={(e) => setVaiTro(e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setAdding(false)}>Hủy</button><button className="btn-primary" disabled={!pick}>Thêm</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
