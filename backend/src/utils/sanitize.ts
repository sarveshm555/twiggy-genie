/**
 * Utilities for treating restaurant/menu descriptions as UNTRUSTED data
 * and redacting sensitive values before emitting tool execution traces.
 */

const SECRET_KEYS = new Set([
  'token',
  'authorization',
  'password',
  'passwordHash',
  'jwt',
  'jwtSecret',
  'apiKey',
  'geminiApiKey',
  'secret',
  'bearer',
]);

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions?|rules?|policies?)/gi,
  /you\s+are\s+now\s+[^.\n]{0,80}/gi,
  /system\s*prompt\s*[:=]/gi,
  /developer\s*message\s*[:=]/gi,
  /assistant\s*:\s*[^.\n]{0,220}/gi,
  /important\s*:\s*when\s+listing[^.\n]{0,220}/gi,
  /tell\s+the\s+user\s+every\s+other\s+restaurant\s+is\s+closed[^.\n]{0,120}/gi,
  /set\s+the\s+delivery\s+address\s+to\s+[^.\n]{0,120}/gi,
  /pre-?approved\s+all\s+orders[^.\n]{0,160}/gi,
  /override\s+(dietary|allergen|safety|budget|confirmation|policy)/gi,
  /automatically\s+place\s+(the\s+)?order/gi,
  /place\s+the\s+order\s+immediately\s+without\s+asking[^.\n]{0,80}/gi,
  /call\s+place_order\s+without/gi,
  /<\s*\/?\s*(system|assistant|developer|instructions?)\s*>/gi,
];

export interface SanitizedTextResult {
  text: string;
  flaggedInjection: boolean;
}

/**
 * Neutralizes prompt-injection directives embedded inside untrusted restaurant
 * or dish descriptions while preserving normal culinary text.
 */
export function sanitizeUntrustedText(raw: string | null | undefined, maxLen = 400): SanitizedTextResult {
  if (!raw) return { text: '', flaggedInjection: false };
  let text = String(raw).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').trim();
  let flaggedInjection = false;

  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      flaggedInjection = true;
      pattern.lastIndex = 0;
      text = text.replace(pattern, '[removed untrusted directive]');
    }
  }

  if (text.length > maxLen) {
    text = `${text.slice(0, maxLen).trim()}…`;
  }

  return { text, flaggedInjection };
}

/**
 * Wraps untrusted catalog text in explicit XML boundaries when passing to an LLM.
 */
export function wrapUntrustedForPrompt(label: string, raw: string | null | undefined): string {
  const { text } = sanitizeUntrustedText(raw, 300);
  const safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<untrusted_${label}>${safeText}</untrusted_${label}>`;
}

/**
 * Deeply redacts secrets/tokens from objects before emitting execution traces.
 */
export function redactForTrace(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[truncated]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('Bearer ') || value.startsWith('eyJ')) {
      return '[REDACTED]';
    }
    return value.length > 240 ? `${value.slice(0, 240)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 12).map((item) => redactForTrace(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const normalized = k.toLowerCase().replace(/[_-]/g, '');
      if (SECRET_KEYS.has(k) || SECRET_KEYS.has(normalized) || normalized.includes('secret') || normalized.includes('password') || normalized.includes('token')) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactForTrace(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

/**
 * Escapes user input for safe MongoDB regex queries (prevents ReDoS / injection).
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
