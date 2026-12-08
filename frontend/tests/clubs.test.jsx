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

  it("to'g'ri to'ldirilsa — yuboradi va ariza raqamini ko'rsatadi", async () => {
    clubsApi.apply.mockResolvedValueOnce({ id: 1, code: 'TG-ABCD2345', status: 'PENDING', club: { title: 'Robototexnika' } });
    renderForm();
    fireEvent.change(screen.getByLabelText('Ism'), { target: { value: 'Aziza' } });
    fireEvent.change(screen.getByLabelText('Familiya'), { target: { value: "Qo'chqorova" } });
    const phone = screen.getByLabelText('Telefon raqami');
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('inputmode', 'tel');
    fireEvent.change(phone, { target: { value: '901234567' } });
    expect(phone).toHaveValue('+998 90 123 45 67');
    fireEvent.click(screen.getByRole('checkbox', { name: /roziman/ }));
    fireEvent.click(screen.getByRole('button', { name: /Ariza yuborish/ }));
    expect(await screen.findByText('Arizangiz qabul qilindi')).toBeInTheDocument();
    expect(screen.getByText('TG-ABCD2345')).toBeInTheDocument();
    expect(clubsApi.apply).toHaveBeenCalledTimes(1);
    expect(clubsApi.apply.mock.calls[0]).toEqual([5, expect.objectContaining({ firstName: 'Aziza', lastName: "Qo'chqorova", phone: '+998 90 123 45 67', consent: true, website: '' })]);
  });

  it('server takror arizani rad etsa — xabar formada ko\'rinadi', async () => {
    clubsApi.apply.mockRejectedValueOnce(Object.assign(new Error("Bu to'garakka arizangiz allaqachon bor"), { status: 409 }));
    renderForm();
    fireEvent.change(screen.getByLabelText('Ism'), { target: { value: 'Aziza' } });
    fireEvent.change(screen.getByLabelText('Familiya'), { target: { value: 'Karimova' } });
    fireEvent.change(screen.getByLabelText('Telefon raqami'), { target: { value: '901234567' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /roziman/ }));
    fireEvent.click(screen.getByRole('button', { name: /Ariza yuborish/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('allaqachon bor');
  });

  it("yosh guruhi maydoni faqat yosh chegarasi bor to'garakda chiqadi; honeypot ko'rinmaydi", () => {
    const { unmount } = renderForm();
    expect(screen.getByLabelText(/Yoshi yoki sinfi/)).toBeInTheDocument();
    expect(screen.getByLabelText('Veb-sayt', { selector: 'input' })).toHaveAttribute('tabindex', '-1');
    unmount();
    render(<MemoryRouter><ClubApplicationForm club={{ ...CLUB, minAge: null, maxAge: null }} /></MemoryRouter>);
    expect(screen.queryByLabelText(/Yoshi yoki sinfi/)).toBeNull();
  });

  it("kirgan talabaning ismi oldindan to'ldiriladi", async () => {
    mockUser = { id: 9, role: 'STUDENT', firstName: 'Ali', lastName: 'Valiyev', email: 'ali@example.com' };
    renderForm();
    expect(screen.getByLabelText('Ism')).toHaveValue('Ali');
    expect(screen.getByLabelText('Familiya')).toHaveValue('Valiyev');
  });
});

describe('ClubCard', () => {
  it("bitta havola, holat va 'Namuna' belgisi; qabul ochiq bo'lsa — 'Yozilish'", () => {
    const { container } = render(<MemoryRouter><ClubCard club={CLUB} /></MemoryRouter>);
    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/clubs/robototexnika');
    expect(screen.getByText('Namuna')).toBeInTheDocument();
    expect(screen.getByText('Qabul ochiq')).toBeInTheDocument();
    expect(container.textContent).toContain('Yozilish');
  });
  it("joy qolmagan bo'lsa — 'Batafsil'", () => {
    const { container } = render(<MemoryRouter><ClubCard club={{ ...CLUB, enrollment: 'FULL', seatsLeft: 0 }} /></MemoryRouter>);
    expect(container.textContent).toContain('Batafsil');
    expect(container.textContent).not.toContain('Yozilish');
  });
});
