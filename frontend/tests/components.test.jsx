// Frontend testlari: route guard, kurs kartasi, progress, video havolasi xavfsizligi.
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import CourseCard from '../src/components/CourseCard';
import { FavoritesProvider } from '../src/contexts/FavoritesContext';
import { Pagination, ProgressBar } from '../src/components/ui';
import VideoPlayer from '../src/components/VideoPlayer';
import { embedUrl, parseVideoUrl } from '../src/utils/format';

// AuthContext ni soxtalashtiramiz — har bir testda foydalanuvchini o'zimiz beramiz
let mockAuth = { user: null, loading: false };
vi.mock('../src/contexts/AuthContext', () => ({
  useAuth: () => ({ ...mockAuth, homePath: '/' }),
  HOME_BY_ROLE: { STUDENT: '/student/dashboard', TEACHER: '/teacher/dashboard', SUPER_ADMIN: '/admin/dashboard' },
}));

// ProtectedRoute ni mock'dan keyin import qilamiz
const { default: ProtectedRoute } = await import('../src/components/ProtectedRoute');

function renderGuard(path, roles) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>LOGIN SAHIFASI</p>} />
        <Route path="/admin/login" element={<p>ADMIN LOGIN</p>} />
        <Route path="/teacher/login" element={<p>TEACHER LOGIN</p>} />
        <Route element={<ProtectedRoute roles={roles} />}>
          <Route path="/admin/dashboard" element={<p>ADMIN PANEL</p>} />
          <Route path="/student/dashboard" element={<p>TALABA PANEL</p>} />
          <Route path="/teacher/dashboard" element={<p>TEACHER PANEL</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('kirmagan foydalanuvchini /login ga yuboradi', () => {
    mockAuth = { user: null, loading: false };
    renderGuard('/student/dashboard', ['STUDENT']);
    expect(screen.getByText('LOGIN SAHIFASI')).toBeInTheDocument();
  });

  it('admin bo\'limiga kirmagan holda kelganni /admin/login ga yuboradi', () => {
    mockAuth = { user: null, loading: false };
    renderGuard('/admin/dashboard', ['SUPER_ADMIN']);
    expect(screen.getByText('ADMIN LOGIN')).toBeInTheDocument();
  });

  it("o'qituvchi bo'limiga kirmagan holda kelganni /teacher/login ga yuboradi", () => {
    mockAuth = { user: null, loading: false };
    renderGuard('/teacher/dashboard', ['TEACHER']);
    expect(screen.getByText('TEACHER LOGIN')).toBeInTheDocument();
  });

  it('roli mos kelmasa 403 sahifasini ko\'rsatadi', () => {
    mockAuth = { user: { role: 'STUDENT', firstName: 'A', lastName: 'B' }, loading: false };
    renderGuard('/admin/dashboard', ['SUPER_ADMIN']);
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.queryByText('ADMIN PANEL')).not.toBeInTheDocument();
  });

  it('to\'g\'ri rol bilan sahifani ochadi', () => {
    mockAuth = { user: { role: 'SUPER_ADMIN', firstName: 'A', lastName: 'B' }, loading: false };
    renderGuard('/admin/dashboard', ['SUPER_ADMIN']);
    expect(screen.getByText('ADMIN PANEL')).toBeInTheDocument();
  });
});

describe('CourseCard', () => {
  const course = {
    id: 1, slug: 'react', title: 'React asoslari', description: 'Tavsif', level: 'BEGINNER',
    lessonCount: 6, studentCount: 3, category: { name: 'Dasturlash', slug: 'dasturlash' },
    teacher: { firstName: 'Sardor', lastName: 'Jo\'rayev' },
  };
  it('nom, o\'qituvchi va darslar sonini ko\'rsatadi, kurs sahifasiga havola', () => {
    render(<MemoryRouter><FavoritesProvider><CourseCard course={course} /></FavoritesProvider></MemoryRouter>);
    expect(screen.getByText('React asoslari')).toBeInTheDocument();
    expect(screen.getByText('Sardor Jo\'rayev')).toBeInTheDocument();
    expect(screen.getByText('6 dars')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/courses/react');
  });
});

describe('ProgressBar', () => {
  it('foizni 0..100 oralig\'ida cheklaydi', () => {
    render(<ProgressBar value={140} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
});

describe('Video havolalar', () => {
  it('YouTube (watch, youtu.be, shorts) va Vimeo havolalarini taniydi', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://youtu.be/dQw4w9WgXcQ')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://youtube.com/shorts/dQw4w9WgXcQ')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://vimeo.com/76979871')).toEqual({ provider: 'VIMEO', videoId: '76979871' });
  });
  it('begona saytlar va noto\'g\'ri ID rad etiladi', () => {
    expect(parseVideoUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseVideoUrl('javascript:alert(1)')).toBeNull();
    expect(parseVideoUrl('https://www.youtube.com/watch?v=abc')).toBeNull();
  });
  it('iframe manzili faqat provider + ID dan yasaladi', () => {
    expect(embedUrl('YOUTUBE', 'dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1&enablejsapi=1');
    expect(embedUrl('VIMEO', '76979871')).toBe('https://player.vimeo.com/video/76979871?dnt=1');
    expect(embedUrl('YOUTUBE', '"><script>')).toBeNull();
    expect(embedUrl('OTHER', 'dQw4w9WgXcQ')).toBeNull();
  });
  it('VideoPlayer xavfsiz iframe chiqaradi', () => {
    // autoLoad — muqovasiz, darhol iframe (o'qituvchi ko'rinishi va testlar uchun)
    const { container } = render(<VideoPlayer provider="YOUTUBE" videoId="dQw4w9WgXcQ" title="Test" autoLoad />);
    const iframe = container.querySelector('iframe');
    expect(iframe.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?rel=0/);
    expect(iframe.getAttribute('sandbox')).toContain('allow-scripts');
  });
});

describe('Pagination', () => {
  it('faqat 1 sahifa bo\'lsa ko\'rinmaydi', () => {
    const { container } = render(<Pagination meta={{ page: 1, totalPages: 1 }} onPage={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('1-sahifada "Oldingi" o\'chiq, "Keyingi" bosilsa 2-sahifa so\'raladi', () => {
    const onPage = vi.fn();
    render(<Pagination meta={{ page: 1, totalPages: 5 }} onPage={onPage} />);
    expect(screen.getByRole('button', { name: 'Oldingi sahifa' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Keyingi sahifa' }));
    expect(onPage).toHaveBeenCalledWith(2);
  });

  it('joriy sahifa tugmasini belgilaydi', () => {
    render(<Pagination meta={{ page: 3, totalPages: 5 }} onPage={() => {}} />);
    expect(screen.getByRole('button', { name: '3' })).toHaveAttribute('aria-current', 'page');
  });
});
