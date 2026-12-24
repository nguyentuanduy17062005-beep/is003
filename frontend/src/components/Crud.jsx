import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api';
import { Modal, Field, useLoad, useToast, useConfirm, Spinner, Empty, Avatar } from './ui';

// Trang CRUD tổng quát cho bảng danh mục: columns [{key,label,render?}], fields [{key,label,type,options,required,createOnly,placeholder}]
export default function Crud({ title, endpoint, idKey, columns, fields, extra, newDefaults = {}, preprocess, prepareEdit, rowActions, avatarCol }) {
  const toast = useToast(); const confirm = useConfirm();
  const { data, reload } = useLoad(() => api.get(endpoint), [endpoint]);
  const [edit, setEdit] = useState(null); // {mode:'new'|'edit', row}

  const save = async (e) => {
    e.preventDefault();
    const body = { ...edit.row }; if (preprocess) preprocess(body);
    try {
      if (edit.mode === 'new') await api.post(endpoint, body); else await api.put(`${endpoint}/${edit.orig}`, body);
      toast.ok('Đã lưu'); setEdit(null); reload();
    } catch (ex) { toast.err(ex.message); }
  };
  const del = async (r) => {
    if (!(await confirm({ title: 'Xóa dữ liệu?', message: `Bạn chắc chắn muốn xóa "${r[idKey]}"? Thao tác không thể hoàn tác.`, confirmText: 'Xóa' }))) return;
    try { await api.del(`${endpoint}/${r[idKey]}`); toast.ok('Đã xóa'); reload(); } catch (ex) { toast.err(ex.message); }
  };
  const set = (k, v) => setEdit((s) => ({ ...s, row: { ...s.row, [k]: v } }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <div className="flex flex-wrap gap-2">
          {extra && extra(reload)}
          <button className="btn-primary" onClick={() => setEdit({ mode: 'new', row: { ...newDefaults } })}><Plus size={16} />Thêm mới</button>
        </div>
      </div>
      <div className="card overflow-x-auto">
        {!data ? <Spinner /> : data.length === 0 ? <Empty>Chưa có dữ liệu.</Empty> : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 dark:border-white/10 dark:bg-white/5">
              <tr>{columns.map((c) => <th key={c.key} className="th">{c.label}</th>)}<th className="w-28" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {data.map((r) => (
                <tr key={r[idKey]} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/5">
                  {columns.map((c, i) => <td key={c.key} className="td">{i === (avatarCol ?? 1) && c.avatar !== false && typeof r[c.key] === 'string' && avatarCol !== -1
                    ? <div className="flex items-center gap-3"><Avatar name={r[c.key]} /><span className="font-semibold">{c.render ? c.render(r[c.key], r) : r[c.key]}</span></div>
                    : c.render ? c.render(r[c.key], r) : r[c.key] ?? '—'}</td>)}
                  <td className="whitespace-nowrap px-2 text-right">
                    {rowActions && rowActions(r, reload)}<button className="rounded-lg p-2 transition hover:bg-slate-100 dark:hover:bg-white/10" onClick={() => setEdit({ mode: 'edit', orig: r[idKey], row: prepareEdit ? prepareEdit({ ...r }) : { ...r, ...(r.ngayThanhLap ? { ngayThanhLap: String(r.ngayThanhLap).slice(0, 10) } : {}) } })}><Pencil size={15} /></button>
                    <button className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-500/15" onClick={() => del(r)}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {edit && (
        <Modal title={edit.mode === 'new' ? `Thêm ${title.toLowerCase()}` : `Sửa ${title.toLowerCase()}`} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-3">
            {fields.filter((f) => !(f.hideWhen && f.hideWhen(edit.row))).map((f) => (
              <Field key={f.key} label={f.label}>
                {f.type === 'select' ? (
                  <select className="input" required={f.required} value={edit.row[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}>
                    <option value="">{f.required ? '— Chọn —' : '— Không —'}</option>
                    {(typeof f.options === 'function' ? f.options() : f.options).map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
                  </select>
                ) : (
                  <input className="input" type={f.type || 'text'} required={f.required && !(f.createOnly && edit.mode === 'edit')} placeholder={f.placeholder} value={edit.row[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                )}
              </Field>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost" onClick={() => setEdit(null)}>Hủy</button>
              <button className="btn-primary">Lưu</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
