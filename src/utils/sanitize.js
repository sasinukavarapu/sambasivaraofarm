/**
 * Frontend input sanitization & XSS defense helpers.
 * Never trust raw form input before rendering, persisting, or exporting.
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const SCRIPT_STYLE_BLOCK_RE = /<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const HTML_TAG_RE = /<[^>]*>?/g;
const DANGEROUS_URI_RE = /\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;
const EVENT_HANDLER_RE = /\bon\w+\s*=/gi;

export function sanitizeText(value, maxLength = 120) {
  return String(value ?? '')
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(SCRIPT_STYLE_BLOCK_RE, '')
    .replace(HTML_TAG_RE, '')
    .replace(/[<>`]/g, '')
    .replace(DANGEROUS_URI_RE, '')
    .replace(EVENT_HANDLER_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeIdentifier(value, maxLength = 80) {
  return sanitizeText(value, maxLength).replace(/['";\\]/g, '');
}

export function sanitizePhone(value) {
  return String(value ?? '')
    .replace(/[^\d+\-\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

export function sanitizeNumber(
  value,
  { min = 0, max = 100000, decimals = 2, fallback = 0 } = {}
) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

export function isValidDateKey(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''));
}

/**
 * Prevents CSV / Excel formula injection (DDE / =CMD / + / - / @ payloads).
 */
export function sanitizeSpreadsheetCell(value) {
  const clean = sanitizeText(value, 200);
  if (/^[=+\-@\t\r]/.test(clean)) {
    return `'${clean}`;
  }
  return clean;
}

/**
 * Derive a customer's read-only viewer login email from their name: name@SDviewer
 */
export function buildCustomerViewerEmail(name, fallbackId = 'customer') {
  const slug = String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  return `${slug || String(fallbackId || 'customer').toLowerCase()}@SDviewer`;
}
