/**
 * Direct Social Sharing helpers for Orbit Hub.
 * Every outbound share carries a clickable link back into Orbit Hub (or its live
 * share page, which itself links back to Orbit Hub) to maximize reachability.
 */

export const ORBIT_APP_URL = 'https://orbit-hub-66a1c.web.app';

export type SocialPlatformId =
  | 'whatsapp'
  | 'instagram'
  | 'x'
  | 'linkedin'
  | 'telegram'
  | 'threads'
  | 'facebook';

export interface SocialSharePayload {
  title: string;
  text: string;
  /** Target URL clicked on social platforms; defaults to Orbit Hub web app */
  url?: string;
  /** Optional hashtags without leading "#" */
  hashtags?: string[];
  /** Referral source tag (e.g. "shelf", "recipe", "receipt", "community") */
  ref?: string;
  /** Optional Orbit micro-app ID to open when the recipient clicks the link */
  app?: 'finance' | 'tasks' | 'habits' | 'travel' | 'arcade' | 'community';
}

export function buildOrbitDeepLink(opts?: {
  ref?: string;
  app?: SocialSharePayload['app'];
}): string {
  const params = new URLSearchParams();
  if (opts?.app) params.set('app', opts.app);
  if (opts?.ref) params.set('ref', opts.ref);
  const qs = params.toString();
  return qs ? `${ORBIT_APP_URL}/?${qs}` : ORBIT_APP_URL;
}

function ensureLinkInText(text: string, url: string): string {
  if (!url) return text.trim();
  if (text.includes(url)) return text.trim();
  return `${text.trim()}\n\n${url}`.trim();
}

export function buildSocialShareUrls(payload: SocialSharePayload): Record<
  Exclude<SocialPlatformId, 'instagram'>,
  string
> {
  const url = payload.url || buildOrbitDeepLink({ ref: payload.ref, app: payload.app });
  const textWithUrl = ensureLinkInText(payload.text, url);
  const cleanTags = (payload.hashtags || [])
    .map((t) => t.replace(/^#/, '').replace(/[^a-zA-Z0-9_]/g, ''))
    .filter(Boolean)
    .slice(0, 5);
  const xText = payload.text.includes(url)
    ? payload.text.replace(url, '').trim()
    : payload.text.trim();
  const xParams = new URLSearchParams({
    text: xText.slice(0, 220),
    url,
  });
  if (cleanTags.length > 0) xParams.set('hashtags', cleanTags.join(','));

  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(textWithUrl)}`,
    x: `https://x.com/intent/tweet?${xParams.toString()}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(
      xText.slice(0, 260)
    )}`,
    threads: `https://www.threads.net/intent/post?text=${encodeURIComponent(textWithUrl)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
      url
    )}&quote=${encodeURIComponent(xText.slice(0, 220))}`,
  };
}

export function openExternalShareUrl(url: string): void {
  if (typeof window === 'undefined') return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function downloadBlobAsFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function shareViaNativeSheet(opts: {
  title: string;
  text: string;
  url: string;
  getFile?: () => Promise<File | null>;
}): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  const textWithUrl = ensureLinkInText(opts.text, opts.url);
  try {
    if (opts.getFile) {
      const file = await opts.getFile();
      if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: opts.title,
          text: textWithUrl,
        });
        return 'shared';
      }
    }
    await navigator.share({
      title: opts.title,
      text: opts.text.includes(opts.url) ? opts.text : opts.text.trim(),
      url: opts.url,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export async function shareToInstagramFlow(opts: {
  title: string;
  text: string;
  url: string;
  getFile?: () => Promise<File | null>;
  onNotify: (msg: string) => void;
}): Promise<void> {
  const caption = ensureLinkInText(opts.text, opts.url);
  await navigator.clipboard?.writeText(caption).catch(() => {});

  // Mobile native share lets the user pick Instagram Story/Feed with the PNG attached directly.
  const file = opts.getFile ? await opts.getFile().catch(() => null) : null;
  if (
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: opts.title,
        text: caption,
      });
      opts.onNotify('Shared card + caption! Link copied too.');
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }

  // Fallback for desktop browsers (Instagram web has no URL composer)
  if (file) {
    downloadBlobAsFile(file, file.name);
    opts.onNotify('PNG saved & caption with Orbit link copied — paste into Instagram!');
  } else {
    opts.onNotify('Caption with Orbit link copied — paste into Instagram!');
  }
  openExternalShareUrl('https://www.instagram.com/');
}
