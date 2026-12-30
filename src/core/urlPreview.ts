import { fetchWithTimeout } from './http';

export interface UrlPreviewMetadata {
  title?: string;
  image?: string;
  description?: string;
  publisher?: string;
}

/**
 * Fetches OpenGraph title & image thumbnail for any product/recipe URL
 * via Microlink's free public metadata endpoint (CORS-safe on Web & Electron).
 */
export async function fetchUrlPreview(rawUrl: string): Promise<UrlPreviewMetadata | null> {
  const url = rawUrl.trim();
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return null;
  }
  try {
    const res = await fetchWithTimeout(`https://api.microlink.io/?url=${encodeURIComponent(url)}`, {
      timeoutMs: 6000,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      status?: string;
      data?: {
        title?: string;
        description?: string;
        publisher?: string;
        image?: { url?: string };
        logo?: { url?: string };
      };
    };
    if (json?.status !== 'success' || !json.data) return null;
    return {
      title: json.data.title || undefined,
      image: json.data.image?.url || json.data.logo?.url || undefined,
      description: json.data.description || undefined,
      publisher: json.data.publisher || undefined,
    };
  } catch {
    return null;
  }
}
