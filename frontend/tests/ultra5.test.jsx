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

