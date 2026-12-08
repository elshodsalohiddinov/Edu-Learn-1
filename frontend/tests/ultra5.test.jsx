// ULTRA 5: xavfsiz markdown (XSS yo'q), AI sozlanmagan holati, mavzu almashtirgich
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import SafeMarkdown from '../src/components/SafeMarkdown';
import ThemeToggle from '../src/components/ThemeToggle';
import AiAssistant from '../src/components/AiAssistant';
import AiWidget, { openAiTutor } from '../src/components/AiWidget';
import { aiApi } from '../src/services/ultraApi';
import { ThemeProvider } from '../src/contexts/ThemeContext';

// chat va chatStream — bitta soxta funksiya (vidjet oqimli chatStream ni ishlatadi)
vi.mock('../src/services/ultraApi', () => {
  const chat = vi.fn();
  return { aiApi: { status: vi.fn(() => Promise.resolve({ configured: false })), chat, chatStream: chat } };
});
let mockUser = null;
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }), HOME_BY_ROLE: {} }));

describe('SafeMarkdown', () => {
  it('HTML ni bajarmaydi — matn sifatida ko\'rsatadi', () => {
    const { container } = render(<SafeMarkdown text={'<img src=x onerror="alert(1)"> **qalin** va `kod`\n- bir\n- ikki\n```\n<script>x</script>\n```'} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(container.querySelector('strong').textContent).toBe('qalin');
    expect(container.querySelector('code').textContent).toBe('kod');
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('pre').textContent).toBe('<script>x</script>');
  });
  it('havolalarni bosiladigan qilmaydi', () => {
    const { container } = render(<SafeMarkdown text="[bosing](javascript:alert(1)) https://evil.example" />);
    expect(container.querySelector('a')).toBeNull();
  });
});

describe('SafeMarkdown — ichki havolalar (AI ustoz)', () => {
  it('faqat sayt ichidagi kurs/dars manzili bosiladi; tashqi va javascript: — oddiy matn', () => {
    const { container } = render(
      <MemoryRouter>
        <SafeMarkdown internalLinks text={'[Python](/courses/python-asoslari) [1-dars](/student/learn/3/12) [yomon](javascript:alert(1)) [tashqi](https://evil.example) [aldov](//evil.example)'} />
      </MemoryRouter>,
    );
    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/courses/python-asoslari', '/student/learn/3/12']);
    expect(container.textContent).toContain('yomon');
    expect(container.textContent).not.toContain('javascript:');
  });
});

const ON = { loading: false, data: { configured: true } };

describe('AiAssistant', () => {
  beforeEach(() => { sessionStorage.clear(); mockUser = null; aiApi.chat.mockReset(); });
  it('AI sozlanmagan — halol xabar, o\'qituvchiga yozish taklifi yo\'q, yuborish maydoni yo\'q', async () => {
    const { container } = render(<MemoryRouter><AiAssistant status={{ loading: false, data: { configured: false } }} /></MemoryRouter>);
    expect(await screen.findByText('AI ustoz hozircha sozlanmagan')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/o'qituvchiga yozing/i);
    expect(screen.queryByPlaceholderText('Xabar yozing...')).toBeNull();
  });

  it('savol yuboradi: kurs sahifasi konteksti, javobdagi havola va topilgan kurs kartasi', async () => {
    aiApi.chat.mockResolvedValueOnce({
      reply: 'Boshlash uchun: [Python asoslari](/courses/python-asoslari)',
      courses: [{ id: 7, slug: 'python-asoslari', title: 'Python asoslari', lessonCount: 12, rating: { average: 4.8, count: 5 } }],
    });
    render(<MemoryRouter><AiAssistant status={ON} ctx={{ courseSlug: 'python-asoslari', page: '/courses/python-asoslari' }} /></MemoryRouter>);
    const box = await screen.findByPlaceholderText('Xabar yozing...');
    fireEvent.change(box, { target: { value: 'Qayerdan boshlay?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yuborish' }));
    await waitFor(() => expect(aiApi.chat).toHaveBeenCalled());
    const body = aiApi.chat.mock.calls[0][0];
    expect(body).toMatchObject({ action: 'chat', message: 'Qayerdan boshlay?', courseSlug: 'python-asoslari', page: '/courses/python-asoslari' });
    expect(body.lessonId).toBeUndefined();
    const links = await screen.findAllByRole('link', { name: /Python asoslari/ });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/courses/python-asoslari', '/courses/python-asoslari']); // matndagi havola + karta
    expect(JSON.parse(sessionStorage.getItem('edulearn-ai-chat'))).toHaveLength(2); // suhbat oyna yopilsa ham saqlanadi
  });

  it('xato bo\'lsa — xabar va "Qayta urinish"', async () => {
    aiApi.chat.mockRejectedValueOnce(Object.assign(new Error('AI xizmati band'), { code: 'AI_RATE_LIMITED', status: 429 }));
    render(<MemoryRouter><AiAssistant status={ON} /></MemoryRouter>);
    fireEvent.change(await screen.findByPlaceholderText('Xabar yozing...'), { target: { value: 'salom' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yuborish' }));
    expect(await screen.findByText('AI xizmati band')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Qayta urinish/ })).toBeInTheDocument();
  });
});

describe('AiAssistant — oqimli javob va suhbat uslubi', () => {
  beforeEach(() => { sessionStorage.clear(); mockUser = null; aiApi.chat.mockReset(); });

  it("javob bo'laklari kelgan sari ko'rinadi, oxirida yakuniy matn; 12 tagacha oldingi xabar yuboriladi", async () => {
    let release;
    aiApi.chat.mockImplementationOnce(async (_body, { onDelta }) => {
      onDelta('Assalomu ');
      onDelta('alaykum!');
      await new Promise((r) => { release = r; });
      return { reply: 'Assalomu alaykum! Qanday yordam beray?', courses: [] };
    });
    const old = Array.from({ length: 16 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `eski ${i}` }));
    sessionStorage.setItem('edulearn-ai-chat', JSON.stringify(old));
    render(<MemoryRouter><AiAssistant status={ON} /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Xabar yozing...'), { target: { value: 'salom' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yuborish' }));
    expect(await screen.findByText('Assalomu alaykum!')).toBeInTheDocument(); // hali tugamagan javob
    expect(screen.getByRole('button', { name: "To'xtatish" })).toBeInTheDocument();
    expect(aiApi.chat.mock.calls[0][0].history).toHaveLength(12);
    release();
    expect(await screen.findByText('Assalomu alaykum! Qanday yordam beray?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "To'xtatish" })).toBeNull();
  });

  it("javob o'rtasida xato bo'lsa — yozilgan qism qoladi, ostida xato va \"Qayta urinish\"", async () => {
    aiApi.chat.mockImplementationOnce(async (_b, { onDelta }) => {
      onDelta('Yarim javob');
      throw Object.assign(new Error("Aloqa uzilib qoldi. Qayta urinib ko'ring."), { code: 'STREAM_CUT', status: 0 });
    });
    render(<MemoryRouter><AiAssistant status={ON} /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Xabar yozing...'), { target: { value: 'savol' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yuborish' }));
    expect(await screen.findByText(/Aloqa uzilib qoldi/)).toBeInTheDocument();
    expect(screen.getByText('Yarim javob')).toBeInTheDocument();
    aiApi.chat.mockResolvedValueOnce({ reply: 'Toʻliq javob', courses: [] });
    fireEvent.click(screen.getByRole('button', { name: /Qayta urinish/ }));
    expect(await screen.findByText('Toʻliq javob')).toBeInTheDocument();
    expect(screen.getAllByText('savol')).toHaveLength(1); // savol ikki marta chiqmaydi
    expect(screen.queryByText('Yarim javob')).toBeNull();
  });

  it("bosh sahifada — suhbatni boshlovchi takliflar (kurs sotish emas); mehmonga ro'yxatdan o'tish", () => {
    render(<MemoryRouter><AiAssistant status={ON} /></MemoryRouter>);
    expect(screen.getByText(/platformadagi yo'nalishlar .* bo'yicha istalgan savolingizga javob beraman/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /EduLearn nima\?/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Qanday yo'nalishlar bor\?/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Qanday ro'yxatdan o'taman\?/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Kurs tavsiya qiling/ })).toBeNull();
  });

  it("AI bergan sayt sahifalari havolasi bosiladi (/register, /contact), boshqa ichki sahifa — yo'q", () => {
    const { container } = render(<MemoryRouter><SafeMarkdown internalLinks text={"[Ro'yxatdan o'tish](/register) [Aloqa](/contact) [admin](/admin/users) [Tekshirish](/certificates/verify) [Ustoz](/teachers/16) [yomon](/teachers/abc) [Dizayn](/courses?category=dizayn) [yomon2](/courses?category=../admin) [yomon3](/courses?role=admin)"} /></MemoryRouter>);
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/register', '/contact', '/certificates/verify', '/teachers/16', '/courses?category=dizayn']);
  });
});

describe('AiAssistant — to\'garaklar', () => {
  beforeEach(() => { sessionStorage.clear(); mockUser = null; aiApi.chat.mockReset(); });
  it('to\'garak sahifasida clubSlug yuboradi va topilgan to\'garak kartasini ko\'rsatadi', async () => {
    aiApi.chat.mockResolvedValueOnce({
      reply: 'Sizga mos: [Robototexnika](/clubs/robototexnika)',
      courses: [],
      clubs: [{ id: 3, slug: 'robototexnika', title: 'Robototexnika', scheduleText: 'Du, Chor — 16:00', enrollment: 'OPEN' }],
    });
    render(<MemoryRouter><AiAssistant status={ON} ctx={{ clubSlug: 'robototexnika', page: '/clubs/robototexnika' }} /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /Bu to'garak menga mosmi/ })).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Xabar yozing...'), { target: { value: 'Mosmi?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yuborish' }));
    await waitFor(() => expect(aiApi.chat).toHaveBeenCalled());
    expect(aiApi.chat.mock.calls[0][0]).toMatchObject({ clubSlug: 'robototexnika', page: '/clubs/robototexnika' });
    const links = await screen.findAllByRole('link', { name: /Robototexnika/ });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/clubs/robototexnika', '/clubs/robototexnika']);
    expect(screen.getByText('Qabul ochiq')).toBeInTheDocument();
  });
  it('server bilan aloqa bo\'lmasa — "Qayta urinish"', () => {
    const reload = vi.fn();
    render(<MemoryRouter><AiAssistant status={{ loading: false, error: new Error('x'), reload }} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Qayta urinish/ }));
    expect(reload).toHaveBeenCalled();
  });
});

describe('SafeMarkdown — to\'garak havolasi va kodni nusxalash', () => {
  it('/clubs/<slug> bosiladi, /clubs/../admin — yo\'q; kod blokida nusxa tugmasi', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { container } = render(<MemoryRouter><SafeMarkdown internalLinks text={'[Shaxmat](/clubs/shaxmat) [yomon](/clubs/../admin)\n```\nprint(1)\n```'} /></MemoryRouter>);
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/clubs/shaxmat']);
    fireEvent.click(screen.getByRole('button', { name: 'Kodni nusxalash' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('print(1)'));
    expect(await screen.findByRole('button', { name: 'Nusxa olindi' })).toBeInTheDocument();
  });
});

describe('AiWidget (o\'ng burchakdagi AI ustoz)', () => {
  beforeEach(() => { sessionStorage.clear(); localStorage.setItem('edulearn-ai-hint-seen', '1'); aiApi.chat.mockReset(); });
  it('tugma bosilsa panel ochiladi, Esc bilan yopiladi; admin panelida ko\'rinmaydi', async () => {
    aiApi.status.mockResolvedValue({ configured: true });
    const { unmount } = render(<MemoryRouter initialEntries={['/courses']}><AiWidget /></MemoryRouter>);
    const btn = screen.getByRole('button', { name: 'AI ustozni ochish' });
    fireEvent.click(btn);
    expect(await screen.findByRole('dialog', { name: 'EduLearn AI ustoz' })).toBeInTheDocument();
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(btn).toHaveAttribute('aria-expanded', 'false'));
    unmount();
    render(<MemoryRouter initialEntries={['/admin/dashboard']}><AiWidget /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'AI ustozni ochish' })).toBeNull();
  });

  it('telefonda — pastdan chiquvchi panel (to\'liq ekran emas), fon bosilsa yopiladi', async () => {
    const orig = window.matchMedia;
    window.matchMedia = (q) => ({ matches: q.includes('max-width: 639'), addEventListener() {}, removeEventListener() {} });
    aiApi.status.mockResolvedValue({ configured: true });
    const { container } = render(<MemoryRouter initialEntries={['/clubs']}><AiWidget /></MemoryRouter>);
    const btn = screen.getByRole('button', { name: 'AI ustozni ochish' });
    fireEvent.click(btn);
    const panel = await screen.findByRole('dialog', { name: 'EduLearn AI ustoz' });
    expect(panel).toHaveAttribute('aria-modal', 'true');
    const h = parseInt(panel.style.height, 10);
    expect(h).toBeGreaterThan(0);
    expect(h).toBeLessThan(window.innerHeight); // ekranni to'liq egallamaydi — tepada sahifa ko'rinadi
    expect(document.body.style.overflow).toBe('hidden');
    expect(await screen.findByRole('button', { name: /Menga mos to'garak/ })).toBeInTheDocument();
    fireEvent.click(container.querySelector('button[aria-hidden="true"]')); // qoraytirilgan fon
    await waitFor(() => expect(btn).toHaveAttribute('aria-expanded', 'false'));
    expect(document.body.style.overflow).toBe('');
    window.matchMedia = orig;
  });

  it('openAiTutor({ message }) — panelni ochib, savolni darhol yuboradi', async () => {
    aiApi.status.mockResolvedValue({ configured: true });
    aiApi.chat.mockResolvedValueOnce({ reply: 'Tushuntiraman', courses: [] });
    render(<MemoryRouter initialEntries={['/']}><AiWidget /></MemoryRouter>);
    openAiTutor({ action: 'explain', message: 'Shu darsni tushuntirib bering' });
    expect(await screen.findByText('Tushuntiraman')).toBeInTheDocument();
    expect(aiApi.chat.mock.calls[0][0]).toMatchObject({ action: 'explain', message: 'Shu darsni tushuntirib bering', page: '/' });
  });
});

describe('ThemeToggle', () => {
  beforeEach(() => { localStorage.clear(); document.documentElement.className = ''; });
  it('Qorong\'i tanlansa <html> ga dark klassi qo\'yiladi va saqlanadi', async () => {
    if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>);
    fireEvent.click(screen.getByRole('radio', { name: /Qorong'i/ }));
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(true));
    expect(localStorage.getItem('edulearn-theme')).toBe('dark');
    fireEvent.click(screen.getByRole('radio', { name: /Yorug'/ }));
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(false));
  });
});
