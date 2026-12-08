// Videodarslar: havolani ajratish (unit), video API (ko'rinish/qidiruv) va dars ko'rinishi qoidalari
const { API, guest, asStudent, asTeacher, asTeacher2 } = require('./helpers');
const prisma = require('../src/lib/prisma');
const { parseVideoUrl } = require('../src/utils/video');
const { isoDuration, _cache } = require('../src/services/videoMeta');

describe('parseVideoUrl (unit)', () => {
  const yt = (videoId) => ({ provider: 'YOUTUBE', videoId });
  it.each([
    ['https://www.youtube.com/watch?v=PkZNo7MFNFg', yt('PkZNo7MFNFg')],
    ['https://www.youtube.com/watch?v=PkZNo7MFNFg&list=PL123&t=42s', yt('PkZNo7MFNFg')],
    ['https://youtu.be/PkZNo7MFNFg?si=abc', yt('PkZNo7MFNFg')],
    ['https://m.youtube.com/watch?v=PkZNo7MFNFg', yt('PkZNo7MFNFg')],
    ['https://www.youtube.com/shorts/PkZNo7MFNFg', yt('PkZNo7MFNFg')],
    ['https://www.youtube.com/live/PkZNo7MFNFg?feature=share', yt('PkZNo7MFNFg')],
    ['https://www.youtube.com/embed/PkZNo7MFNFg', yt('PkZNo7MFNFg')],
    ['https://www.youtube-nocookie.com/embed/PkZNo7MFNFg', yt('PkZNo7MFNFg')],
    ['  https://youtu.be/PkZNo7MFNFg  ', yt('PkZNo7MFNFg')],
    ['https://vimeo.com/420282499', { provider: 'VIMEO', videoId: '420282499' }],
    ['https://player.vimeo.com/video/420282499?h=abc', { provider: 'VIMEO', videoId: '420282499' }],
  ])('%s', (url, expected) => expect(parseVideoUrl(url)).toEqual(expected));

  it.each([
    'javascript:alert(1)//youtube.com/watch?v=PkZNo7MFNFg',
    'https://evil.com/watch?v=PkZNo7MFNFg',
    'https://youtube.com.evil.com/watch?v=PkZNo7MFNFg',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/watch?v=<script>x</script>',
    'https://www.youtube.com/channel/UC8butISFwT-Wl7EV0hUK0BQ',
    'data:text/html,<iframe src=https://youtube.com>',
    'ftp://youtu.be/PkZNo7MFNFg',
    'https://vimeo.com/abc',
    '<iframe src="https://www.youtube.com/embed/PkZNo7MFNFg"></iframe>',
    '',
  ])('rad etiladi: %s', (url) => expect(parseVideoUrl(url)).toBeNull());

  it('ISO davomiylik soniyaga aylanadi', () => {
    expect(isoDuration('PT1H2M3S')).toBe(3723);
    expect(isoDuration('PT15M')).toBe(900);
    expect(isoDuration('xato')).toBeNull();
  });
});

describe('Video API', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; _cache.clear(); });

  it('mehmon 401, talaba 403', async () => {
    expect((await guest().get(`${API}/videos/preview?url=https://youtu.be/PkZNo7MFNFg`)).status).toBe(401);
    const s = await asStudent();
    expect((await s.get(`${API}/videos/preview?url=https://youtu.be/PkZNo7MFNFg`)).status).toBe(403);
  });

  it('noto\'g\'ri havola 422 va server tashqariga so\'rov yubormaydi', async () => {
    global.fetch = vi.fn();
    const t = await asTeacher();
    const r = await t.get(`${API}/videos/preview`).query({ url: 'https://evil.com/video.mp4' });
    expect(r.status).toBe(422);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  // Tashqi xizmat javobi testda almashtiriladi (internet talab qilinmasin) — faqat bizning
  // ishlov berishimiz tekshiriladi. Haqiqiy videolar brauzerda alohida tekshirilgan (docs/video-sources.md).
  it('oEmbed 200 — nom va muallif qaytadi; so\'rov faqat rasmiy oEmbed manziliga ketadi', async () => {
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ title: 'Learn JavaScript', author_name: 'freeCodeCamp.org' }), { status: 200 }));
    const t = await asTeacher();
    const r = await t.get(`${API}/videos/preview`).query({ url: 'https://youtu.be/PkZNo7MFNFg?si=x' });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ provider: 'YOUTUBE', videoId: 'PkZNo7MFNFg', embeddable: true, title: 'Learn JavaScript', author: 'freeCodeCamp.org' });
    expect(String(global.fetch.mock.calls[0][0])).toMatch(/^https:\/\/www\.youtube\.com\/oembed\?format=json&url=https%3A%2F%2Fwww\.youtube\.com%2Fwatch%3Fv%3DPkZNo7MFNFg$/);
  });

  it('joylashtirish taqiqlangan video — embeddable:false va tushuntirish', async () => {
    global.fetch = vi.fn(async () => new Response('Unauthorized', { status: 401 }));
    const t = await asTeacher();
    const r = await t.get(`${API}/videos/preview`).query({ url: 'https://www.youtube.com/watch?v=G3e-cpL7ofc' });
    expect(r.status).toBe(200);
    expect(r.body.data.embeddable).toBe(false);
    expect(r.body.data.message).toMatch(/taqiqlagan/);
  });

  it('YOUTUBE_API_KEY yo\'q — qidiruv 503 va aniq kod', async () => {
    const t = await asTeacher();
    const r = await t.get(`${API}/videos/search`).query({ q: 'html css' });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('YOUTUBE_SEARCH_NOT_CONFIGURED');
  });
});

