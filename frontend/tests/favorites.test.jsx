// Sevimlilar: yurakcha tugmasi, optimistic UI va xatoda orqaga qaytish, sahifa holatlari.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';

let mockAuth = { user: null, loading: false };
vi.mock('../src/contexts/AuthContext', () => ({
  useAuth: () => ({ ...mockAuth, homePath: '/' }),
  HOME_BY_ROLE: { STUDENT: '/student/dashboard', TEACHER: '/teacher/dashboard', SUPER_ADMIN: '/admin/dashboard' },
}));

// API soxtalashtiriladi — testda haqiqiy serverga so'rov ketmaydi
const api = { add: vi.fn(), remove: vi.fn(), list: vi.fn() };
vi.mock('../src/services/coursesApi', () => ({ favoritesApi: api }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const { FavoritesProvider } = await import('../src/contexts/FavoritesContext');
const { default: CourseCard } = await import('../src/components/CourseCard');
const { default: Favorites } = await import('../src/pages/student/Favorites');

const course = {
  id: 7, slug: 'react', title: 'React asoslari', shortDescription: 'Tavsif', level: 'BEGINNER',
  lessonCount: 6, studentCount: 3, category: { name: 'Dasturlash', slug: 'dasturlash' },
  teacher: { firstName: 'Sardor', lastName: 'Jo\'rayev' }, isFavorite: false,
};

function renderCard(c = course) {
  return render(
    <MemoryRouter initialEntries={['/courses']}>
      <FavoritesProvider>
        <Routes>
          <Route path="/courses" element={<CourseCard course={c} />} />
          <Route path="/login" element={<p>LOGIN SAHIFASI</p>} />
        </Routes>
      </FavoritesProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  api.add.mockReset(); api.remove.mockReset(); api.list.mockReset();
});

describe('FavoriteButton', () => {
  it('mehmonni kirish sahifasiga yuboradi', () => {
    mockAuth = { user: null, loading: false };
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Sevimlilarga qo\'shish' }));
    expect(screen.getByText('LOGIN SAHIFASI')).toBeInTheDocument();
    expect(api.add).not.toHaveBeenCalled();
  });

  it('o\'qituvchiga yurakcha ko\'rsatilmaydi', () => {
    mockAuth = { user: { id: 2, role: 'TEACHER' }, loading: false };
    renderCard();
    expect(screen.queryByRole('button', { name: /Sevimli/ })).not.toBeInTheDocument();
  });

  it('talaba bosganda darhol to\'ladi va API chaqiriladi', async () => {
    mockAuth = { user: { id: 1, role: 'STUDENT' }, loading: false };
    api.add.mockResolvedValue({ courseId: 7, isFavorite: true });
    renderCard();
    const btn = screen.getByRole('button', { name: 'Sevimlilarga qo\'shish' });
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true'); // optimistic — javobni kutmasdan
    await waitFor(() => expect(api.add).toHaveBeenCalledWith(7));
    expect(screen.getByRole('button', { name: 'Sevimlilardan olib tashlash' })).toBeInTheDocument();
  });

  it('server xato qaytarsa holat orqaga qaytadi', async () => {
    mockAuth = { user: { id: 1, role: 'STUDENT' }, loading: false };
    api.add.mockRejectedValue(new Error('Server xatosi'));
    renderCard();
    const btn = screen.getByRole('button', { name: 'Sevimlilarga qo\'shish' });
    await act(async () => { fireEvent.click(btn); });
    await waitFor(() => expect(btn).toHaveAttribute('aria-pressed', 'false'));
  });

  it('saqlangan kursni olib tashlaydi', async () => {
    mockAuth = { user: { id: 1, role: 'STUDENT' }, loading: false };
    api.remove.mockResolvedValue({});
    renderCard({ ...course, isFavorite: true });
    fireEvent.click(screen.getByRole('button', { name: 'Sevimlilardan olib tashlash' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(7));
  });
});

describe('Sevimlilar sahifasi', () => {
  const renderPage = () => render(<MemoryRouter><FavoritesProvider><Favorites /></FavoritesProvider></MemoryRouter>);

  it('bo\'sh holatda tushuntirish va havola ko\'rsatadi', async () => {
    mockAuth = { user: { id: 1, role: 'STUDENT' }, loading: false };
    api.list.mockResolvedValue({ data: [], meta: { page: 1, limit: 12, total: 0, totalPages: 0 } });
    renderPage();
    expect(await screen.findByText('Hozircha saqlangan kurslar yo\'q')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Kurslarni ko'rish/ })).toHaveAttribute('href', '/student/courses');
  });

  it('saqlangan kurslarni chiqaradi', async () => {
    mockAuth = { user: { id: 1, role: 'STUDENT' }, loading: false };
    api.list.mockResolvedValue({ data: [{ ...course, isFavorite: true }], meta: { page: 1, limit: 12, total: 1, totalPages: 1 } });
    renderPage();
    expect(await screen.findByText('React asoslari')).toBeInTheDocument();
    expect(screen.getByText('1 ta saqlangan kurs')).toBeInTheDocument();
  });

  it('xatoda qayta urinish tugmasi bor', async () => {
    mockAuth = { user: { id: 1, role: 'STUDENT' }, loading: false };
    api.list.mockRejectedValue(Object.assign(new Error('Server bilan aloqa yo\'q'), { status: 0 }));
    renderPage();
    expect(await screen.findByText(/Server bilan aloqa/)).toBeInTheDocument();
  });
});
