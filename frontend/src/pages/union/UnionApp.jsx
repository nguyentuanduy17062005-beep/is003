import { Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, KeyRound, School, GraduationCap, Flag, Settings, CalendarDays } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import Dashboard from './Dashboard';
import Crud from '../../components/Crud';
import Students from './Students';
import SettingsPage from './SettingsPage';
import EventsPage from './EventsPage';
import { Badge } from '../../components/ui';
import { fmtDate } from '../../api';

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
      { key: 'maSV', label: 'MSSV (cho Sinh viên)', hideWhen: (r) => r.role !== 'STUDENT', required: true, placeholder: '2280600101' },
      { key: 'maCLB', label: 'Mã CLB (cho Admin CLB)', hideWhen: (r) => r.role !== 'CLUB_ADMIN', required: true, placeholder: 'CLBTH' }]} />;
}
