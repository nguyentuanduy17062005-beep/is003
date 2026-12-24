import { Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, KeyRound, School, GraduationCap, Flag, Settings, CalendarDays } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import Dashboard from './Dashboard';
import Crud from '../../components/Crud';
import Students from './Students';
import SettingsPage from './SettingsPage';
import { Badge } from '../../components/ui';
import { fmtDate, fmtDT, toISO, toLocalInput, api } from '../../api';
import { useLoad, useToast, useConfirm } from '../../components/ui';

const NAV = [
  { to: '/union', label: 'Dashboard toàn trường', icon: LayoutDashboard, end: true },
  { to: '/union/accounts', label: 'Tài khoản & phân quyền', icon: KeyRound },
  { to: '/union/classes', label: 'Lớp / Khoa', icon: School },
  { to: '/union/students', label: 'Sinh viên', icon: GraduationCap },
  { to: '/union/clubs', label: 'Câu lạc bộ', icon: Flag },
  { to: '/union/events', label: 'Sự kiện', icon: CalendarDays },
  { to: '/union/settings', label: 'Học kỳ hiện hành', icon: Settings },
];
const ROLE_LABEL = { STUDENT: ['Sinh viên', 'blue'], CLUB_ADMIN: ['Admin CLB', 'amber'], UNION_ADMIN: ['Đoàn – Hội', 'green'] };
const isRole = (r) => (row) => row.role !== r;

export default function UnionApp() {
  return (
    <AdminLayout title="Đoàn – Hội" nav={NAV}>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="classes" element={<Crud key="classes" avatarCol={-1} title="Lớp" endpoint="/union/classes" idKey="maLop"
          columns={[{ key: 'maLop', label: 'Mã lớp' }, { key: 'khoa', label: 'Khoa' }, { key: 'soSV', label: 'Số SV' }]}
          fields={[{ key: 'maLop', label: 'Mã lớp', required: true }, { key: 'khoa', label: 'Khoa', required: true }]} />} />
        <Route path="students" element={<Students />} />
        <Route path="clubs" element={<Crud key="clubs" title="Câu lạc bộ" endpoint="/union/clubs" idKey="maCLB" newDefaults={{ trangThai: 'Hoạt động' }}
          columns={[{ key: 'maCLB', label: 'Mã' }, { key: 'tenCLB', label: 'Tên CLB' }, { key: 'linhVuc', label: 'Lĩnh vực' }, { key: 'ngayThanhLap', label: 'Thành lập', render: fmtDate }, { key: 'soThanhVien', label: 'Thành viên' },
            { key: 'trangThai', label: 'Trạng thái', render: (v) => <Badge color={v === 'Hoạt động' ? 'green' : 'slate'}>{v}</Badge> }]}
          fields={[{ key: 'maCLB', label: 'Mã CLB', required: true }, { key: 'tenCLB', label: 'Tên CLB', required: true }, { key: 'linhVuc', label: 'Lĩnh vực', required: true },
            { key: 'ngayThanhLap', label: 'Ngày thành lập', type: 'date', required: true }, { key: 'trangThai', label: 'Trạng thái', type: 'select', required: true, options: ['Hoạt động', 'Tạm dừng', 'Giải thể'] }]} />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/union" replace />} />
      </Routes>
    </AdminLayout>
  );
}

function AccountsPage() {
  return <Crud avatarCol={0} title="Tài khoản" endpoint="/union/accounts" idKey="id" newDefaults={{ role: 'STUDENT' }}
    columns={[{ key: 'username', label: 'Username' }, { key: 'role', label: 'Vai trò', render: (v) => <Badge color={ROLE_LABEL[v][1]}>{ROLE_LABEL[v][0]}</Badge> }, { key: 'maSV', label: 'MSSV' }, { key: 'maCLB', label: 'CLB phụ trách' }]}
    fields={[{ key: 'username', label: 'Tên đăng nhập', required: true },
      { key: 'password', label: 'Mật khẩu (để trống nếu không đổi)', type: 'password', required: true, createOnly: true },
      { key: 'role', label: 'Vai trò', type: 'select', required: true, options: [{ value: 'STUDENT', label: 'Sinh viên' }, { value: 'CLUB_ADMIN', label: 'Admin CLB' }, { value: 'UNION_ADMIN', label: 'Cán bộ Đoàn – Hội' }] },
      { key: 'maSV', label: 'MSSV (cho Sinh viên)', hideWhen: (r) => r.role !== 'STUDENT', required: true, placeholder: 'SV001' },
      { key: 'maCLB', label: 'Mã CLB (cho Admin CLB)', hideWhen: (r) => r.role !== 'CLUB_ADMIN', required: true, placeholder: 'CLBIT' }]} />;
}

function EventsPage() {
  const { data: clubs } = useLoad(() => api.get('/union/clubs'));
  const dt = new Date(Date.now() + 86400000); dt.setMinutes(0, 0, 0);
  return <Crud avatarCol={2} title="Sự kiện" endpoint="/union/events" idKey="maSK"
    newDefaults={{ thoiGianBatDau: toLocalInput(dt), thoiGianKetThuc: toLocalInput(new Date(dt.getTime() + 7200000)), soLuongToiDa: 50, diemHoatDong: 5, trangThai: 'Hoạt động' }}
    prepareEdit={(r) => ({ ...r, thoiGianBatDau: toLocalInput(r.thoiGianBatDau), thoiGianKetThuc: toLocalInput(r.thoiGianKetThuc) })}
    preprocess={(b) => { b.thoiGianBatDau = toISO(b.thoiGianBatDau); b.thoiGianKetThuc = toISO(b.thoiGianKetThuc); b.soLuongToiDa = Number(b.soLuongToiDa); b.diemHoatDong = Number(b.diemHoatDong); }}
    columns={[{ key: 'maSK', label: '#' }, { key: 'tenSK', label: 'Tên sự kiện' }, { key: 'tenCLB', label: 'CLB' }, { key: 'thoiGianBatDau', label: 'Bắt đầu', render: fmtDT },
      { key: 'soLuongToiDa', label: 'Tối đa' }, { key: 'diemHoatDong', label: 'Điểm' }, { key: 'trangThai', label: 'Trạng thái', render: (v) => <Badge color={v === 'Hoạt động' ? 'green' : 'red'}>{v}</Badge> },
      { key: 'trangThaiDuyet', label: 'Duyệt', render: (v, r) => <div className="flex flex-col gap-1"><Badge color={v === 'Đã duyệt' ? 'green' : v === 'Chờ duyệt' ? 'amber' : 'red'}>{v}</Badge>{r.yeuCauHuy && <Badge color="red">Đề nghị hủy/xóa</Badge>}</div> }]}
    rowActions={(r, reload) => <ReviewButtons r={r} reload={reload} />}
    fields={[{ key: 'maCLB', label: 'CLB tổ chức', type: 'select', required: true, options: () => (clubs || []).map((c) => ({ value: c.maCLB, label: `${c.maCLB} – ${c.tenCLB}` })) },
      { key: 'tenSK', label: 'Tên sự kiện', required: true }, { key: 'diaDiem', label: 'Địa điểm', required: true },
      { key: 'thoiGianBatDau', label: 'Bắt đầu', type: 'datetime-local', required: true }, { key: 'thoiGianKetThuc', label: 'Kết thúc', type: 'datetime-local', required: true },
      { key: 'soLuongToiDa', label: 'Số lượng tối đa (>0)', type: 'number', required: true }, { key: 'diemHoatDong', label: 'Điểm hoạt động (≥0)', type: 'number', required: true },
      { key: 'trangThai', label: 'Trạng thái', type: 'select', required: true, options: ['Hoạt động', 'Đã hủy'] }]} />;
}

function ReviewButtons({ r, reload }) {
  const toast = useToast(); const confirm = useConfirm();
  const act = async (action, msg) => { if (msg && !(await confirm({ title: 'Duyệt hủy/xóa sự kiện?', message: msg, confirmText: 'Đồng ý hủy/xóa' }))) return; try { await api.post(`/union/events/${r.maSK}/review`, { action }); toast.ok('Đã xử lý'); reload(); } catch (e) { toast.err(e.message); } };
  const b = 'btn !px-2.5 !py-1 !text-xs ';
  return (<span className="mr-2 inline-flex gap-1">
    {r.yeuCauHuy ? (<>
      <button className={b + 'bg-rose-600 text-white'} onClick={() => act('approve-cancel', `Đồng ý hủy/xóa "${r.tenSK}"? (nếu đã có đăng ký sẽ chuyển sang Đã hủy)`)}>Duyệt hủy</button>
      <button className={b + 'bg-slate-200 dark:bg-slate-700'} onClick={() => act('reject-cancel')}>Từ chối hủy</button></>
    ) : r.trangThaiDuyet === 'Chờ duyệt' && (<>
      <button className={b + 'bg-emerald-600 text-white'} onClick={() => act('approve')}>Duyệt</button>
      <button className={b + 'bg-slate-200 dark:bg-slate-700'} onClick={() => act('reject')}>Từ chối</button></>)}
  </span>);
}
