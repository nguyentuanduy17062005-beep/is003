import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useLoad, useToast, Spinner, Field } from '../../components/ui';

export default function SettingsPage() {
  const toast = useToast();
  const { data, reload } = useLoad(() => api.get('/union/settings'));
  const [hk, setHk] = useState('');
  useEffect(() => { if (data) setHk(data.hocKyHienHanh); }, [data]);
  if (!data) return <Spinner />;
  const save = async (e) => { e.preventDefault(); try { await api.put('/union/settings', { hocKyHienHanh: hk }); toast.ok('Đã cập nhật học kỳ hiện hành'); reload(); } catch (ex) { toast.err(ex.message); } };
  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-xl font-extrabold">Học kỳ hiện hành</h1>
      <form onSubmit={save} className="card space-y-4 p-5">
        <p className="text-sm text-slate-500">Điểm rèn luyện của các lần check-in mới sẽ được ghi vào học kỳ này.</p>
        <Field label="Học kỳ (dạng 2026-2027-HK1)"><input className="input" value={hk} onChange={(e) => setHk(e.target.value)} list="hk" /></Field>
        <datalist id="hk">{data.goiY.map((h) => <option key={h} value={h} />)}</datalist>
        <button className="btn-primary">Lưu cài đặt</button>
      </form>
    </div>
  );
}
