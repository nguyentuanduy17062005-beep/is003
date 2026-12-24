import { useRef } from 'react';
import { FileUp, Download } from 'lucide-react';
import Crud from '../../components/Crud';
import { Badge, useToast, useLoad } from '../../components/ui';
import { api, download } from '../../api';

export default function Students() {
  const toast = useToast(); const file = useRef();
  const { data: classes } = useLoad(() => api.get('/union/classes'));
  const onFile = async (e, reload) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const r = await api.upload('/union/students/import', f); toast.ok(`Đã import ${r.imported} sinh viên`); reload(); } catch (ex) { toast.err(ex.message); }
  };
  return (
    <Crud key="students" title="Sinh viên" endpoint="/union/students" idKey="maSV" newDefaults={{ trangThai: 'Đang học' }}
      columns={[{ key: 'maSV', label: 'MSSV' }, { key: 'hoTen', label: 'Họ tên' }, { key: 'maLop', label: 'Lớp' }, { key: 'email', label: 'Email' },
        { key: 'trangThai', label: 'Trạng thái', render: (v) => <Badge color={v === 'Đang học' ? 'green' : 'slate'}>{v}</Badge> }]}
      fields={[{ key: 'maSV', label: 'MSSV', required: true }, { key: 'hoTen', label: 'Họ tên', required: true }, { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'maLop', label: 'Lớp', type: 'select', required: true, options: () => (classes || []).map((c) => c.maLop) },
        { key: 'trangThai', label: 'Trạng thái', type: 'select', required: true, options: ['Đang học', 'Bảo lưu', 'Đã tốt nghiệp'] }]}
      extra={(reload) => (<>
        <button className="btn-ghost" onClick={() => download('/union/students/template.xlsx', 'mau-import-sinh-vien.xlsx')}><Download size={16} />File mẫu</button>
        <button className="btn-ghost" onClick={() => file.current.click()}><FileUp size={16} />Import Excel</button>
        <input ref={file} type="file" accept=".xlsx" hidden onChange={(e) => onFile(e, reload)} />
      </>)} />
  );
}
