// VideoPlayer: muqova -> bosilganda xavfsiz iframe; pleer xatosida halol xabar va "Manbada ochish"
import { act, fireEvent, render, screen } from '@testing-library/react';
import VideoPlayer, { VideoAttribution } from '../src/components/VideoPlayer';
import { embedUrl, parseVideoUrl, sourceUrl } from '../src/utils/format';

describe('video yordamchilari', () => {
  it('iframe manzili faqat ID dan yasaladi', () => {
    expect(embedUrl('YOUTUBE', 'PkZNo7MFNFg', { autoplay: true })).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/PkZNo7MFNFg\?.*autoplay=1/);
    expect(embedUrl('VIMEO', '420282499')).toBe('https://player.vimeo.com/video/420282499?dnt=1');
    expect(embedUrl('YOUTUBE', '"><script>')).toBeNull();
    expect(sourceUrl('YOUTUBE', 'PkZNo7MFNFg')).toBe('https://www.youtube.com/watch?v=PkZNo7MFNFg');
    expect(parseVideoUrl('https://www.youtube.com/live/PkZNo7MFNFg')).toEqual({ provider: 'YOUTUBE', videoId: 'PkZNo7MFNFg' });
    expect(parseVideoUrl('https://evil.com/watch?v=PkZNo7MFNFg')).toBeNull();
  });
});

describe('VideoPlayer', () => {
  it('avval muqova, bosilgach iframe (sandbox bilan) yuklanadi', () => {
    render(<VideoPlayer provider="YOUTUBE" videoId="PkZNo7MFNFg" title="JS darsi" />);
    expect(document.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Videoni ko'rish/ }));
    const iframe = document.querySelector('iframe');
    expect(iframe.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/PkZNo7MFNFg\?/);
    expect(iframe.getAttribute('sandbox')).toContain('allow-scripts');
    expect(iframe.getAttribute('title')).toBe('JS darsi');
  });

  it('pleer "joylashtirish taqiqlangan" xatosini yuborsa — xabar va manba havolasi', () => {
    render(<VideoPlayer provider="YOUTUBE" videoId="G3e-cpL7ofc" title="Dars" autoLoad />);
    const iframe = document.querySelector('iframe');
    act(() => {
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.youtube-nocookie.com', source: iframe.contentWindow, data: JSON.stringify({ event: 'onError', info: 150 }),
      }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Video ishlamadi');
    expect(screen.getByRole('alert')).toHaveTextContent('taqiqlagan');
    expect(screen.getByRole('link', { name: /Manbada ochish/ })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=G3e-cpL7ofc');
  });

  it('begona saytdan kelgan soxta xabar e\'tiborga olinmaydi', () => {
    render(<VideoPlayer provider="YOUTUBE" videoId="PkZNo7MFNFg" autoLoad />);
    const iframe = document.querySelector('iframe');
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://evil.com', source: iframe.contentWindow, data: JSON.stringify({ event: 'onError', info: 150 }) }));
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('video yo\'q bo\'lsa soxta pleer emas, "Video mavjud emas"', () => {
    render(<VideoPlayer provider={null} videoId={null} />);
    expect(screen.getByText('Video mavjud emas')).toBeInTheDocument();
  });

  it('atributsiya: muallif va video tili', () => {
    render(<VideoAttribution provider="YOUTUBE" videoId="PkZNo7MFNFg" videoTitle="Learn JavaScript" videoAuthor="freeCodeCamp.org" videoLanguage="en" />);
    expect(screen.getByText(/freeCodeCamp\.org/)).toBeInTheDocument();
    expect(screen.getByText('Video tili: Inglizcha')).toBeInTheDocument();
  });
});
