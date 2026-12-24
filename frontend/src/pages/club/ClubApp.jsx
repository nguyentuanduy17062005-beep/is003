import { Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Users } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import Dashboard from './Dashboard';
import EventsPage from './EventsPage';
import Members from './Members';
import Live from './Live';

const NAV = [
  { to: '/club', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/club/events', label: 'Sự kiện', icon: CalendarDays },
  { to: '/club/members', label: 'Thành viên CLB', icon: Users },
];

export default function ClubApp() {
  return (
    <Routes>
      {/* Màn hình trình chiếu QR dùng toàn trang riêng, không có sidebar */}
      <Route path="events/:maSK/live" element={<Live />} />
      <Route path="*" element={
        <AdminLayout title="Admin CLB" nav={NAV}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="members" element={<Members />} />
            <Route path="*" element={<Navigate to="/club" replace />} />
          </Routes>
        </AdminLayout>
      } />
    </Routes>
  );
}
