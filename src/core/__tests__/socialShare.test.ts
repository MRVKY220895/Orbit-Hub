import { describe, expect, it } from 'vitest';
import {
  buildOrbitDeepLink,
  buildSocialShareUrls,
  ORBIT_APP_URL,
} from '../socialShare';

describe('socialShare helpers', () => {
  it('builds deep links back to Orbit Hub with optional app and ref params', () => {
    expect(buildOrbitDeepLink()).toBe(ORBIT_APP_URL);
    expect(buildOrbitDeepLink({ ref: 'shelf' })).toBe(`${ORBIT_APP_URL}/?ref=shelf`);
    expect(buildOrbitDeepLink({ app: 'community', ref: 'community' })).toBe(
      `${ORBIT_APP_URL}/?app=community&ref=community`
    );
  });

  it('builds direct 1-tap share composer URLs carrying the clickable app URL', () => {
    const urls = buildSocialShareUrls({
      title: 'Zero to One',
      text: 'Loved this book — 4.5/5!',
      ref: 'shelf',
      app: 'tasks',
      hashtags: ['#books', 'OrbitHub'],
    });
    const expectedLink = `${ORBIT_APP_URL}/?app=tasks&ref=shelf`;
    expect(urls.whatsapp).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(urls.whatsapp)).toContain(expectedLink);
    expect(urls.x).toContain('https://x.com/intent/tweet?');
    expect(urls.x).toContain(encodeURIComponent(expectedLink));
    expect(urls.x).toContain('hashtags=books%2COrbitHub');
    expect(urls.linkedin).toBe(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(expectedLink)}`
    );
    expect(urls.telegram).toContain('https://t.me/share/url?');
    expect(urls.threads).toContain('https://www.threads.net/intent/post?');
    expect(decodeURIComponent(urls.threads)).toContain(expectedLink);
    expect(urls.facebook).toContain('https://www.facebook.com/sharer/sharer.php?');
  });
});
