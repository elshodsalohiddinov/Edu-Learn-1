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

