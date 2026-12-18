/**
 * Client-side image compression helper for Orbit Hub uploads.
 * Keeps IndexedDB, JSON backups, and E2EE cloud sync payloads lean by resizing
 * oversized photos (preserving aspect ratio) while passing PDFs, SVGs, and
 * non-image files through untouched.
 */

export interface ImageCompressOptions {
  maxDim?: number;
  quality?: number;
  /** Prefer WebP when canvas supports it (falls back to JPEG automatically). */
  preferWebP?: boolean;
}

export interface CompressedUploadResult {
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  compressed: boolean;
}

const COMPRESSIBLE_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/bmp',
]);

export function isCompressibleImage(mimeType: string): boolean {
  return COMPRESSIBLE_IMAGE_TYPES.has((mimeType || '').toLowerCase());
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  preferWebP: boolean,
  quality: number
): { dataUrl: string; mimeType: string } {
  if (preferWebP) {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return { dataUrl: webp, mimeType: 'image/webp' };
    }
  }
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), mimeType: 'image/jpeg' };
}

export async function compressImageFileToDataUrl(
  file: File,
  options: ImageCompressOptions = {}
): Promise<CompressedUploadResult> {
  const { maxDim = 1280, quality = 0.8, preferWebP = true } = options;
  const originalDataUrl = await readFileAsDataUrl(file);
  const fallback: CompressedUploadResult = {
    dataUrl: originalDataUrl,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size || estimateDataUrlBytes(originalDataUrl),
    compressed: false,
  };

  if (!isCompressibleImage(file.type)) {
    return fallback;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = originalDataUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallback;

    ctx.drawImage(img, 0, 0, width, height);
    const encoded = encodeCanvas(canvas, preferWebP, quality);
    const nextSize = estimateDataUrlBytes(encoded.dataUrl);

    // Never keep a re-encoded image that is larger than the original file
    if (nextSize > 0 && (scale < 1 || nextSize < fallback.sizeBytes)) {
      return {
        dataUrl: encoded.dataUrl,
        mimeType: encoded.mimeType,
        sizeBytes: nextSize,
        compressed: true,
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}
