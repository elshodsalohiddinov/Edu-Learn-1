// Barcha sahifalar va ularga kim kira olishi (marshrutlar xaritasi).
import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { FavoritesProvider } from '../contexts/FavoritesContext';
import { ConfirmProvider } from '../components/Modal';
import ProtectedRoute, { GuestOnly } from '../components/ProtectedRoute';
import PublicLayout from '../layouts/PublicLayout';

// Birinchi ochilishda faqat bosh sahifa va katalog kodi yuklanadi (eng ko'p ochiladigan sahifalar).
import Home from '../pages/public/Home';
import Courses from '../pages/public/Courses';
import NotFound from '../pages/public/NotFound';
import { PageLoader } from '../components/ui';

// Qolgan sahifalar alohida fayllarga bo'linadi (code splitting) va faqat ochilganda yuklanadi:
// mehmon admin panel kodini, bosh sahifani ochgan odam esa login formalari (zod) kodini yuklamaydi — sayt tezroq ochiladi.
const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const DashboardLayout = lazy(() => import('../layouts/DashboardLayout'));
const CourseDetail = lazy(() => import('../pages/public/CourseDetail'));
const Teachers = lazy(() => import('../pages/public/Teachers'));
const TeacherProfile = named(() => import('../pages/public/Teachers'), 'TeacherProfile');
const About = named(() => import('../pages/public/Static'), 'About');
const Contact = named(() => import('../pages/public/Static'), 'Contact');
const Privacy = named(() => import('../pages/public/Static'), 'Privacy');
const Login = named(() => import('../pages/auth/AuthPages'), 'Login');
const Register = named(() => import('../pages/auth/AuthPages'), 'Register');
const ForgotPassword = named(() => import('../pages/auth/AuthPages'), 'ForgotPassword');
const ResetPassword = named(() => import('../pages/auth/AuthPages'), 'ResetPassword');
const AdminLogin = named(() => import('../pages/auth/AuthPages'), 'AdminLogin');
const TeacherLogin = named(() => import('../pages/auth/AuthPages'), 'TeacherLogin');
const VerifyEmail = lazy(() => import('../pages/auth/VerifyEmail'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const StudentDashboard = named(() => import('../pages/student/StudentPages'), 'StudentDashboard');
const StudentCourses = named(() => import('../pages/student/StudentPages'), 'StudentCourses');
const MyCourses = named(() => import('../pages/student/StudentPages'), 'MyCourses');
const FavoritesPage = lazy(() => import('../pages/student/Favorites'));
const StudentProgress = named(() => import('../pages/student/StudentPages'), 'StudentProgress');
const Learn = lazy(() => import('../pages/student/Learn'));
const TeacherDashboard = named(() => import('../pages/teacher/TeacherPages'), 'TeacherDashboard');
const TeacherCourses = named(() => import('../pages/teacher/TeacherPages'), 'TeacherCourses');
const CourseForm = named(() => import('../pages/teacher/TeacherPages'), 'CourseForm');
const CourseLessons = named(() => import('../pages/teacher/CourseLessons'), 'CourseLessons');
const CourseStudents = named(() => import('../pages/teacher/CourseLessons'), 'CourseStudents');
const TeacherQuizzes = lazy(() => import('../pages/teacher/TeacherQuizzes'));
const StudentQuizzes = named(() => import('../pages/student/StudentQuizzes'), 'StudentQuizzes');
const QuizTake = named(() => import('../pages/student/StudentQuizzes'), 'QuizTake');
const StudentCertificates = lazy(() => import('../pages/student/StudentCertificates'));
const VerifyCertificate = lazy(() => import('../pages/public/VerifyCertificate'));
const SystemStatus = lazy(() => import('../pages/admin/SystemStatus'));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'));
const AiPage = lazy(() => import('../pages/AiPage'));
const AiWidget = lazy(() => import('../components/AiWidget'));
const TeacherStats = lazy(() => import('../pages/teacher/TeacherStats'));
const TeacherStudents = named(() => import('../pages/teacher/CourseLessons'), 'TeacherStudents');
const TeacherQuestions = lazy(() => import('../pages/teacher/TeacherQuestions'));
const AdminOverview = lazy(() => import('../pages/admin/AdminOverview'));
const AdminStats = lazy(() => import('../pages/admin/AdminDashboard'));
const AdminTeacherRequests = named(() => import('../pages/admin/AdminPages'), 'AdminTeacherRequests');
const AdminUsers = named(() => import('../pages/admin/AdminPages'), 'AdminUsers');
const AdminCourses = named(() => import('../pages/admin/AdminPages'), 'AdminCourses');
const AdminCategories = named(() => import('../pages/admin/AdminPages'), 'AdminCategories');
const AdminMessages = named(() => import('../pages/admin/AdminPages'), 'AdminMessages');
const AdminTeachers = named(() => import('../pages/admin/AdminPages'), 'AdminTeachers');
const ClubsCatalog = named(() => import('../pages/public/Clubs'), 'ClubsCatalog');
const ClubDetail = named(() => import('../pages/public/Clubs'), 'ClubDetail');
const MyClubApplications = lazy(() => import('../pages/student/MyClubApplications'));
const TeacherClubs = named(() => import('../pages/teacher/TeacherClubs'), 'TeacherClubs');
const TeacherClubApplications = named(() => import('../pages/teacher/TeacherClubs'), 'TeacherClubApplications');
const AdminClubs = named(() => import('../pages/admin/AdminClubs'), 'AdminClubs');
const AdminClubApplications = named(() => import('../pages/admin/AdminClubs'), 'AdminClubApplications');
const AdminAuditLog = named(() => import('../pages/admin/AdminPages'), 'AdminAuditLog');

export default function App() {
  return (
    <ThemeProvider>
    <BrowserRouter>
      <AuthProvider>
        <FavoritesProvider>
        <ConfirmProvider>
          <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* ---------- Ommaviy sahifalar (login shart emas) ---------- */}
            <Route element={<PublicLayout />}>
              <Route index element={<Home />} />
              <Route path="courses" element={<Courses />} />
              <Route path="courses/:slug" element={<CourseDetail />} />
              <Route path="clubs" element={<ClubsCatalog />} />
              <Route path="clubs/:slug" element={<ClubDetail />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="certificates/verify" element={<VerifyCertificate />} />
              <Route path="certificates/verify/:code" element={<VerifyCertificate />} />
              <Route path="teachers" element={<Teachers />} />
              <Route path="teachers/:id" element={<TeacherProfile />} />
              <Route path="about" element={<About />} />
              <Route path="contact" element={<Contact />} />
              {/* Qisqa manzil: /favorites -> talaba kabinetidagi sevimlilar */}
              <Route path="favorites" element={<Navigate to="/student/favorites" replace />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Email tasdiqlash havolasi — kirgan yoki kirmagan holda ham ochiladi */}
            <Route path="verify-email" element={<VerifyEmail />} />

            {/* ---------- Faqat kirmaganlar uchun ---------- */}
            <Route element={<GuestOnly />}>
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="reset-password" element={<ResetPassword />} />
              {/* Administrator uchun alohida kirish sahifasi */}
              <Route path="admin/login" element={<AdminLogin />} />
              {/* O'qituvchilar uchun alohida kirish sahifasi (faqat TEACHER) */}
              <Route path="teacher/login" element={<TeacherLogin />} />
            </Route>

            {/* ---------- Talaba ---------- */}
            <Route path="student" element={<ProtectedRoute roles={['STUDENT']} />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<StudentDashboard />} />
                <Route path="courses" element={<StudentCourses />} />
                <Route path="my-courses" element={<MyCourses />} />
                <Route path="favorites" element={<FavoritesPage />} />
                <Route path="progress" element={<StudentProgress />} />
                <Route path="quizzes" element={<StudentQuizzes />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="quizzes/:quizId" element={<QuizTake />} />
                <Route path="certificates" element={<StudentCertificates />} />
                <Route path="club-applications" element={<MyClubApplications />} />
                <Route path="ai" element={<AiPage />} />
                <Route path="learn/:courseId/:lessonId?" element={<Learn />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* ---------- O'qituvchi ---------- */}
            <Route path="teacher" element={<ProtectedRoute roles={['TEACHER']} />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<TeacherDashboard />} />
                <Route path="courses" element={<TeacherCourses />} />
                <Route path="courses/new" element={<CourseForm />} />
                <Route path="courses/:id/edit" element={<CourseForm />} />
                <Route path="courses/:id/lessons" element={<CourseLessons />} />
                <Route path="courses/:id/students" element={<CourseStudents />} />
                <Route path="students" element={<TeacherStudents />} />
                <Route path="stats" element={<TeacherStats />} />
                <Route path="quizzes" element={<TeacherQuizzes />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="ai" element={<AiPage />} />
                <Route path="questions" element={<TeacherQuestions />} />
                <Route path="clubs" element={<TeacherClubs />} />
                <Route path="club-applications" element={<TeacherClubApplications />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* ---------- Super admin ---------- */}
            <Route path="admin" element={<ProtectedRoute roles={['SUPER_ADMIN']} />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<AdminOverview />} />
                <Route path="stats" element={<AdminStats />} />
                <Route path="system" element={<SystemStatus />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="teacher-requests" element={<AdminTeacherRequests />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="teachers" element={<AdminTeachers />} />
                <Route path="audit-log" element={<AdminAuditLog />} />
                <Route path="courses" element={<AdminCourses />} />
                <Route path="categories" element={<AdminCategories />} />
                <Route path="clubs" element={<AdminClubs />} />
                <Route path="club-applications" element={<AdminClubApplications />} />
                <Route path="messages" element={<AdminMessages />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>
          </Routes>
          </Suspense>
          {/* EduLearn AI ustoz — sayt bo'ylab o'ng pastki burchakda */}
          <Suspense fallback={null}><AiWidget /></Suspense>
          <Toaster position="top-right" toastOptions={{ duration: 3500, style: { borderRadius: '12px', fontSize: '14px', background: 'var(--color-surface)', color: 'var(--color-ink)', border: '1px solid var(--color-line)' } }} />
        </ConfirmProvider>
        </FavoritesProvider>
      </AuthProvider>
    </BrowserRouter>
    </ThemeProvider>
  );
}
