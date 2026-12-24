import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth, HOME } from './auth';
import { Spinner } from './components/ui';
import { lazy, Suspense } from 'react';
import Login from './pages/Login';
// Tách mã theo không gian làm việc: người dùng chỉ tải phần mình cần
const Register = lazy(() => import('./pages/Register'));
const Forgot = lazy(() => import('./pages/Forgot'));
const StudentApp = lazy(() => import('./pages/student/StudentApp'));
const ClubApp = lazy(() => import('./pages/club/ClubApp'));
const UnionApp = lazy(() => import('./pages/union/UnionApp'));

// Guard UI: mỗi role chỉ vào đúng không gian của mình (Backend vẫn chặn lại bằng middleware RBAC)
function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/login" element={loading ? <Spinner /> : user ? <Navigate to={HOME[user.role]} replace /> : <Login />} />
      <Route path="/register" element={loading ? <Spinner /> : user ? <Navigate to={HOME[user.role]} replace /> : <Register />} />
      <Route path="/forgot" element={loading ? <Spinner /> : user ? <Navigate to={HOME[user.role]} replace /> : <Forgot />} />
      <Route path="/student/*" element={<Guard role="STUDENT"><StudentApp /></Guard>} />
      <Route path="/club/*" element={<Guard role="CLUB_ADMIN"><ClubApp /></Guard>} />
      <Route path="/union/*" element={<Guard role="UNION_ADMIN"><UnionApp /></Guard>} />
      <Route path="*" element={<Navigate to={user ? HOME[user.role] : '/login'} replace />} />
    </Routes>
    </Suspense>
  );
}
