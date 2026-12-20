/**
 * Detects Vite / ESM dynamic import errors caused when a new Orbit Hub version
 * is deployed while a browser tab is still running the previous build's HTML/JS.
 */
const STALE_CHUNK_RE =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk \d+ failed|not a valid JavaScript MIME type/i;

const RELOAD_GUARD_KEY = 'orbitChunkReloadAt';
const RELOAD_COOLDOWN_MS = 15_000;

export function isStaleChunkError(errorOrMessage: unknown): boolean {
  const msg =
    typeof errorOrMessage === 'string'
      ? errorOrMessage
      : errorOrMessage instanceof Error
      ? errorOrMessage.message
      : String(errorOrMessage || '');
  return STALE_CHUNK_RE.test(msg);
}

/**
 * Triggers at most one automatic hard reload per 15s when a stale hashed chunk is detected.
 * Returns true if a reload was initiated.
 */
export function attemptStaleChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (Date.now() - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // proceed with reload even if sessionStorage is unavailable
  }

  // Ask waiting service worker to take over cleanly before reload
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update().catch(() => {}))
      .catch(() => {})
      .finally(() => window.location.reload());
    return true;
  }

  window.location.reload();
  return true;
}

/**
 * Wraps React.lazy dynamic imports so stale hashed chunks trigger a safe one-shot reload
 * rather than crashing into a dead ErrorBoundary screen.
 */
export function lazyWithRetry<T>(
  importer: () => Promise<{ default: T }>
): Promise<{ default: T }> {
  return importer().catch((err) => {
    if (isStaleChunkError(err) && attemptStaleChunkReload()) {
      // Keep Suspense fallback mounted while the page reloads cleanly
      return new Promise<{ default: T }>(() => {});
    }
    throw err;
  });
}
