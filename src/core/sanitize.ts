import DOMPurify from 'dompurify';

/**
 * Sanitizes rich-text HTML (e.g. from NotesPanel) to completely block Stored XSS
 * (`<script>`, `onerror`, `javascript:` URLs, `<iframe>`, `<object>`, etc.)
 * while preserving safe formatting, tables, and task checkboxes.
 */
export function sanitizeRichHtml(dirty: string): string {
  if (!dirty) return '';
  return DOMPurify.sanitize(dirty, {
    USE_PROFILES: { html: true },
    ADD_TAGS: ['input'],
    ADD_ATTR: ['type', 'checked', 'class', 'style'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'meta', 'link', 'base'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'action'],
  });
}

/**
 * Safely extracts plain text from HTML without executing any markup or scripts.
 */
export function stripHtmlSafely(html: string): string {
  if (!html) return '';
  const clean = DOMPurify.sanitize(html, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
  return clean.trim();
}
