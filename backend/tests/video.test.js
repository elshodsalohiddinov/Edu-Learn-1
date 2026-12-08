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

