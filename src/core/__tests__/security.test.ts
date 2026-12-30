import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAppLockGuardState,
  disableAppLock,
  enableAppLock,
  getAppLockGuardState,
  getAppLockRemainingSeconds,
  getLockoutDurationMs,
  verifyAppLockPin,
} from '../appLock';
import { fetchWithTimeout } from '../http';
import { restoreCompleteOrbitSnapshot } from '../db';

const store = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, v);
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => {
    store.clear();
  },
};

beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', mockLocalStorage);
  vi.restoreAllMocks();
});

describe('appLock brute-force protection', () => {
  it('computes progressive lockout durations', () => {
    expect(getLockoutDurationMs(0)).toBe(0);
    expect(getLockoutDurationMs(4)).toBe(0);
    expect(getLockoutDurationMs(5)).toBe(30_000);
    expect(getLockoutDurationMs(8)).toBe(5 * 60_000);
    expect(getLockoutDurationMs(11)).toBe(15 * 60_000);
  });

  it('locks after 5 wrong PINs and resets cleanly after a valid unlock', async () => {
    await enableAppLock('2580', 0);
    for (let i = 0; i < 4; i++) {
      expect(await verifyAppLockPin('0000')).toBe(false);
      expect(getAppLockRemainingSeconds()).toBe(0);
    }
    expect(await verifyAppLockPin('0000')).toBe(false);
    expect(getAppLockGuardState().failedAttempts).toBe(5);
    expect(getAppLockRemainingSeconds()).toBeGreaterThan(20);

    // Even right PIN is refused while active lockout holds
    expect(await verifyAppLockPin('2580')).toBe(false);

    // Clearing expired guard lets valid PIN unlock and clear counter
    clearAppLockGuardState();
    expect(await verifyAppLockPin('2580')).toBe(true);
    expect(getAppLockGuardState().failedAttempts).toBe(0);
    disableAppLock();
  });
});

describe('fetchWithTimeout', () => {
  it('retries safe GET on 503 and succeeds on second attempt', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchWithTimeout('https://example.com/data', {
      timeoutMs: 2000,
      retries: 1,
      retryDelayMs: 5,
    });
    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does NOT retry POST requests on 503', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('busy', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchWithTimeout('https://example.com/pay', {
      method: 'POST',
      timeoutMs: 2000,
      retries: 3,
      retryDelayMs: 5,
    });
    expect(res.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('aborts hung requests after timeoutMs', async () => {
    const fetchMock = vi.fn((_url: unknown, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchWithTimeout('https://example.com/slow', { timeoutMs: 30, retries: 0 })
    ).rejects.toThrow(/timed out/i);
  });
});

describe('backup restore validation', () => {
  it('rejects malformed or wrong-format backup payloads before touching storage', async () => {
    await expect(restoreCompleteOrbitSnapshot('not json')).rejects.toThrow();
    await expect(restoreCompleteOrbitSnapshot(JSON.stringify({ format: 'wrong', microApps: [] }))).rejects.toThrow(
      /Invalid Orbit Hub full backup file/i
    );
    await expect(
      restoreCompleteOrbitSnapshot(JSON.stringify({ format: 'orbit-hub-complete-backup-v1' }))
    ).rejects.toThrow(/Invalid Orbit Hub full backup file/i);
  });
});
