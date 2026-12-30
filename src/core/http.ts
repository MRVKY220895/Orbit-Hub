/**
 * Safe HTTP fetch wrapper with AbortController timeouts and bounded retries
 * for idempotent GET/HEAD requests only.
 */

export interface FetchTimeoutOptions extends RequestInit {
  /** Timeout in milliseconds (default 10_000ms). */
  timeoutMs?: number;
  /** Number of retries for safe GET/HEAD network/5xx errors (default 0). */
  retries?: number;
  /** Base delay between retries in milliseconds (exponential backoff). */
  retryDelayMs?: number;
}

function isRetryableMethod(method?: string): boolean {
  const m = (method || 'GET').toUpperCase();
  return m === 'GET' || m === 'HEAD';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  options: FetchTimeoutOptions = {}
): Promise<Response> {
  const { timeoutMs = 10_000, retries = 0, retryDelayMs = 400, signal: outerSignal, ...init } = options;
  const maxAttempts = isRetryableMethod(init.method) ? Math.max(1, 1 + retries) : 1;

  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    let timedOut = false;
    const onOuterAbort = () => controller.abort();
    if (outerSignal) {
      if (outerSignal.aborted) controller.abort();
      else outerSignal.addEventListener('abort', onOuterAbort, { once: true });
    }
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const res = await fetch(input, { ...init, signal: controller.signal });
      if (res.status >= 500 && attempt + 1 < maxAttempts) {
        await sleep(retryDelayMs * Math.pow(2, attempt));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = timedOut ? new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`) : err;
      if (outerSignal?.aborted || attempt + 1 >= maxAttempts) {
        throw lastErr;
      }
      await sleep(retryDelayMs * Math.pow(2, attempt));
    } finally {
      clearTimeout(timer);
      if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Network request failed.');
}
