// Sessiya tekshiruvi: faqat 401 — "kirmagan". 429/5xx/aloqa yo'q — login sahifasiga otilmaydi.
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../src/contexts/AuthContext';
import ProtectedRoute from '../src/components/ProtectedRoute';
import { ApiError } from '../src/services/api';
import { authApi } from '../src/services/authApi';

vi.mock('../src/services/authApi', () => ({ authApi: { me: vi.fn(), login: vi.fn(), logout: vi.fn() } }));

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/student/dashboard']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute roles={['STUDENT']} />}>
            <Route path="/student/dashboard" element={<p>Talaba paneli</p>} />
          </Route>
          <Route path="/login" element={<p>Kirish sahifasi</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute + AuthContext', () => {
  beforeEach(() => authApi.me.mockReset());

  it('401 — login sahifasiga yo\'naltiradi', async () => {
    authApi.me.mockRejectedValueOnce(new ApiError(401, 'Avtorizatsiya talab qilinadi'));
    renderApp();
    expect(await screen.findByText('Kirish sahifasi')).toBeInTheDocument();
  });

  it('429 — sessiyani o\'chirmaydi, xato va "Qayta urinish" ko\'rsatadi', async () => {
    authApi.me
      .mockRejectedValueOnce(new ApiError(429, "So'rovlar juda ko'p. Biroz kuting."))
      .mockResolvedValueOnce({ user: { id: 1, role: 'STUDENT', firstName: 'Ali' } });
    renderApp();
    expect(await screen.findByText("So'rovlar juda ko'p. Biroz kuting.")).toBeInTheDocument();
    expect(screen.queryByText('Kirish sahifasi')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Qayta urinish/ }));
    expect(await screen.findByText('Talaba paneli')).toBeInTheDocument();
  });

  it('server bilan aloqa yo\'q (status 0) — login sahifasiga otmaydi', async () => {
    authApi.me.mockRejectedValueOnce(new ApiError(0, "Server bilan aloqa yo'q. Internetni tekshiring."));
    renderApp();
    expect(await screen.findByText(/Server bilan aloqa yo'q/)).toBeInTheDocument();
    expect(screen.queryByText('Kirish sahifasi')).toBeNull();
  });
});
