// To'garaklar UI: telefon niqobi va tekshiruvi, ariza formasi (validatsiya, yuborish, server xatolari), karta.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ClubApplicationForm from '../src/components/ClubApplicationForm';
import ClubCard from '../src/components/ClubCard';
import { clubsApi } from '../src/services/clubsApi';
import { formatPhone, isValidPhone, maskUzPhone } from '../src/utils/clubs';

vi.mock('../src/services/clubsApi', () => ({ clubsApi: { apply: vi.fn() } }));
let mockUser = null;
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
vi.mock('../src/components/AiWidget', () => ({ openAiTutor: vi.fn() }));

const CLUB = { id: 5, slug: 'robototexnika', title: 'Robototexnika', shortDescription: 'Arduino bilan robotlar', mode: 'OFFLINE', minAge: 10, maxAge: 16, capacity: 12, seatsLeft: 4, enrollment: 'OPEN', isDemo: true };

describe('telefon raqami yordamchilari', () => {
  it('niqob: har qanday yozuvni "+998 XX XXX XX XX" ga keltiradi', () => {
    expect(maskUzPhone('901234567')).toBe('+998 90 123 45 67');
    expect(maskUzPhone('+998901234567999')).toBe('+998 90 123 45 67');
    expect(maskUzPhone('+998 9')).toBe('+998 9');
    expect(maskUzPhone('abc')).toBe('+998 ');
    expect(maskUzPhone('998901234567')).toBe('+998 90 123 45 67'); // joylashtirilgan
    expect(maskUzPhone('9+998 ')).toBe('+998 9'); // kursor prefiks oldida edi
    expect(maskUzPhone('+998 998123456')).toBe('+998 99 812 34 56'); // 99 operator kodi + 8
    expect(maskUzPhone('998123456')).toBe('+998 99 812 34 56');
    expect(maskUzPhone('+971 50 123 4567')).toBe('+971 50 123 4567'); // xalqaro — tegilmaydi
  });
  it('tekshiruv server qoidasi bilan bir xil', () => {
    expect(isValidPhone('+998 90 123 45 67')).toBe(true);
    expect(isValidPhone('90 123 45 67')).toBe(true);
    expect(isValidPhone('+7 912 345 67 89')).toBe(true);
    expect(isValidPhone('+998 90 123')).toBe(false);
    expect(isValidPhone('+998 ')).toBe(false);
    expect(isValidPhone('12345')).toBe(false);
    expect(formatPhone('+998901234567')).toBe('+998 90 123 45 67');
  });
});

describe('ClubApplicationForm', () => {
  beforeEach(() => { mockUser = null; clubsApi.apply.mockReset(); });
  const renderForm = () => render(<MemoryRouter><ClubApplicationForm club={CLUB} /></MemoryRouter>);

  it("bo'sh yuborilsa — har bir majburiy maydon uchun o'zbekcha xato, so'rov ketmaydi", async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /Ariza yuborish/ }));
    expect(await screen.findByText('Ismni kiriting')).toBeInTheDocument();
    expect(screen.getByText('Familiyani kiriting')).toBeInTheDocument();
    expect(screen.getByText(/Telefon raqami noto'g'ri/)).toBeInTheDocument();
    expect(screen.getByText('Rozilikni tasdiqlang')).toBeInTheDocument();
    expect(clubsApi.apply).not.toHaveBeenCalled();
  });

