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

