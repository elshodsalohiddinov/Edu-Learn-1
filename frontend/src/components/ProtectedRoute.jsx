// Himoyalangan sahifalar: kirmagan -> /login (admin bo'limi uchun /admin/login), roli mos kelmasa -> 403 sahifa.
// Eslatma: bu faqat qulaylik uchun. Haqiqiy himoya backenddagi requireRole middleware'da.
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { ErrorState, PageLoader } from './ui';
import Forbidden from '../pages/public/Forbidden';

export default function ProtectedRoute({ roles }) {
  const { user, loading, authError, retryAuth } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  // Server vaqtincha javob bermadi (429, 5xx, aloqa yo'q) — sessiya bor bo'lishi mumkin, login sahifasiga otmaymiz
  if (!user && authError) {
    return (
      <div className="container-page grid min-h-[60vh] place-items-center py-10">
        <div className="w-full max-w-md"><ErrorState error={authError} onRetry={retryAuth} /></div>
      </div>
    );
  }
  // Kirmagan holda kelgan: admin bo'limi -> /admin/login, o'qituvchi bo'limi -> /teacher/login, qolganlar -> /login
  const only = roles?.length === 1 ? roles[0] : null;
  const loginPath = only === 'SUPER_ADMIN' ? '/admin/login' : only === 'TEACHER' ? '/teacher/login' : '/login';
  if (!user) return <Navigate to={loginPath} replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Forbidden />;
  return <Outlet />;
}

// Kirgan foydalanuvchi /login yoki /register ga kirsa — o'z paneliga
export function GuestOnly() {
  const { user, loading, homePath } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to={homePath} replace />;
  return <Outlet />;
}
