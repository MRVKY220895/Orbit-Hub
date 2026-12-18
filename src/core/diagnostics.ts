/**
 * Lightweight bounded in-memory diagnostic ring buffer for non-fatal background errors.
 * Replaces silent `catch {}` blocks so failures remain inspectable without noisy UI alerts.
 */

export interface DiagnosticEntry {
  at: string;
  scope: string;
  message: string;
}

const MAX_DIAGNOSTICS = 50;
const entries: DiagnosticEntry[] = [];

export function logDiagnostic(scope: string, error: unknown): void {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : String(error ?? 'Unknown error');

  entries.push({
    at: new Date().toISOString(),
    scope,
    message,
  });
  if (entries.length > MAX_DIAGNOSTICS) {
    entries.splice(0, entries.length - MAX_DIAGNOSTICS);
  }
}

export function getDiagnostics(): DiagnosticEntry[] {
  return entries.slice();
}

export function clearDiagnostics(): void {
  entries.length = 0;
}
