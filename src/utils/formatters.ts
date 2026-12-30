const INVALID_TOKENS = new Set([
  '',
  '-',
  '--',
  '—',
  'n/a',
  'na',
  '#n/a',
  '#na',
  '#div/0!',
  '#value!',
  '#ref!',
  '#name?',
  '#num!',
  '#null!',
  '#error!',
  'err',
  'error',
  'null',
  'undefined',
  'nan',
  'infinity',
  '-infinity',
]);

/**
 * Safely parse numeric cells from spreadsheets/JSON, stripping $, commas, %, whitespace.
 * Returns null instead of NaN for missing cells or spreadsheet error tokens.
 */
export function parseNumber(value: unknown): number | null {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const str = String(value).trim();
  if (INVALID_TOKENS.has(str.toLowerCase())) {
    return null;
  }
  const isParenNegative = str.startsWith('(') && str.endsWith(')');
  const cleaned = str
    .replace(/[()$,\s]/g, '')
    .replace(/%$/, '')
    .replace(/^\+/, '');
  if (!cleaned || INVALID_TOKENS.has(cleaned.toLowerCase())) {
    return null;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return null;
  }
  return isParenNegative ? -num : num;
}

/**
 * Parse a change/percentage cell into percentage points (e.g., "1.25%" -> 1.25, 0.0125 -> 1.25).
 * When no "%" symbol is present: if abs(value) <= 0.35 (typical Excel decimal return),
 * treat as decimal ratio only if it looks like a small fraction; otherwise treat as percent points.
 */
export function parsePercentPoints(value: unknown): number | null {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    // In Google Sheets exports, raw unformatted percent cells are often decimals like 0.0124
    // whereas human-entered percent points might be 1.24. Values strictly between -0.25 and 0.25
    // excluding 0 are ambiguous; preserve exact sign and inspect heuristic carefully.
    if (value !== 0 && Math.abs(value) < 0.25) {
      return value * 100;
    }
    return value;
  }
  const str = String(value).trim();
  if (INVALID_TOKENS.has(str.toLowerCase())) return null;
  const hasPercentSign = str.includes('%');
  const num = parseNumber(str);
  if (num === null) return null;
  if (hasPercentSign) return num;
  if (num !== 0 && Math.abs(num) < 0.25) {
    return num * 100;
  }
  return num;
}

export function cleanText(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (INVALID_TOKENS.has(str.toLowerCase())) return '';
  return str;
}

export function isValidTicker(value: string): boolean {
  const cleaned = value.trim().toUpperCase();
  if (!cleaned || INVALID_TOKENS.has(cleaned.toLowerCase())) return false;
  if (['TOTAL', 'SUBTOTAL', 'SUM', 'GRAND TOTAL', 'CASH', 'TICKER', 'SYMBOL'].includes(cleaned)) {
    return false;
  }
  return /^[A-Z0-9.\-^/]{1,12}$/.test(cleaned);
}

/**
 * Parse a date string or Excel serial number into a sortable timestamp and short key.
 */
export function parseDateCell(value: unknown, fallbackIndex = 0): {
  dateRaw: string;
  dateKey: string;
  timestamp: number;
} {
  if (typeof value === 'number' && value > 25000 && value < 80000) {
    // Excel/Sheets serial date (epoch 1899-12-30)
    const ms = Math.round((value - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const iso = d.toISOString().slice(0, 10);
      return { dateRaw: iso, dateKey: iso, timestamp: d.getTime() };
    }
  }
  const raw = cleanText(value);
  if (!raw) {
    return { dateRaw: '—', dateKey: `Row ${fallbackIndex + 1}`, timestamp: fallbackIndex };
  }
  // Handle YYYY-MM-DD directly to avoid timezone shifting
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const dateKey = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    const ts = Date.UTC(Number(y), Number(m) - 1, Number(d));
    return { dateRaw: raw, dateKey, timestamp: ts };
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    const dateKey = d.toISOString().slice(0, 10);
    return { dateRaw: raw, dateKey, timestamp: parsed };
  }
  return { dateRaw: raw, dateKey: raw, timestamp: fallbackIndex };
}

export function formatNav(value: number | null | undefined, decimals = 4): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return '$' + value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatShares(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const isWhole = Math.abs(value - Math.round(value)) < 0.001;
  return value.toLocaleString('en-US', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
}

export function formatSignedPct(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatShortDate(dateKey: string | null | undefined): string {
  if (!dateKey || dateKey === '—') return '—';
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatFullDate(dateKey: string | null | undefined): string {
  if (!dateKey || dateKey === '—') return '—';
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
