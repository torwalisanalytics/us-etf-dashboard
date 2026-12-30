import type {
  EtfCode,
  HoldingRecord,
  NavRecord,
  ParsedDashboardData,
  RawCell,
  RawSnapshot,
  TechnicalSummary,
  TickerSeries,
} from '../types';
import {
  cleanText,
  isValidTicker,
  parseDateCell,
  parseNumber,
  parsePercentPoints,
} from './formatters';
import { buildTechnicalSummary } from './technicals';

function normalizeHeader(cell: RawCell): string {
  return cleanText(cell).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h === cand);
    if (idx !== -1) return idx;
  }
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseNavSheet(rows: RawCell[][] | undefined, warnings: string[]): NavRecord[] {
  if (!Array.isArray(rows) || rows.length < 2) {
    warnings.push('NAV sheet is missing or contains no data rows.');
    return [];
  }

  const headers = (rows[0] ?? []).map(normalizeHeader);
  const idx = {
    date: findColumnIndex(headers, ['date']),
    oldNav9406: findColumnIndex(headers, ['oldnav9406']),
    oldNav9407: findColumnIndex(headers, ['oldnav9407']),
    wp9406: findColumnIndex(headers, ['wp9406']),
    weightedMean9406: findColumnIndex(headers, ['weightedmean9406', 'wmean9406']),
    wp9407: findColumnIndex(headers, ['wp9407']),
    weightedMean9407: findColumnIndex(headers, ['weightedmean9407', 'wmean9407']),
    chng9406: findColumnIndex(headers, ['chng9406', 'chg9406', 'change9406']),
    chng9407: findColumnIndex(headers, ['chng9407', 'chg9407', 'change9407']),
    newNav9406: findColumnIndex(headers, ['newnav9406']),
    newNav9407: findColumnIndex(headers, ['newnav9407']),
  };

  // Fallback to exact spec column order if header names differ unexpectedly
  const col = (found: number, fallback: number) => (found !== -1 ? found : fallback);

  const records: NavRecord[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || row.every((c) => cleanText(c) === '')) continue;
    const dateInfo = parseDateCell(row[col(idx.date, 0)], r);

    const oldNav9406 = parseNumber(row[col(idx.oldNav9406, 1)]);
    const oldNav9407 = parseNumber(row[col(idx.oldNav9407, 2)]);
    const wp9406 = parseNumber(row[col(idx.wp9406, 3)]);
    const weightedMean9406 = parseNumber(row[col(idx.weightedMean9406, 4)]);
    const wp9407 = parseNumber(row[col(idx.wp9407, 5)]);
    const weightedMean9407 = parseNumber(row[col(idx.weightedMean9407, 6)]);
    const chng9406Pct = parsePercentPoints(row[col(idx.chng9406, 7)]);
    const chng9407Pct = parsePercentPoints(row[col(idx.chng9407, 8)]);
    const newNav9406 = parseNumber(row[col(idx.newNav9406, 9)]);
    const newNav9407 = parseNumber(row[col(idx.newNav9407, 10)]);

    // Skip rows where every numeric NAV field is empty/#N/A
    const hasAnyValue = [
      oldNav9406,
      oldNav9407,
      wp9406,
      weightedMean9406,
      wp9407,
      weightedMean9407,
      newNav9406,
      newNav9407,
    ].some((v) => v !== null);
    if (!hasAnyValue) continue;

    records.push({
      dateRaw: dateInfo.dateRaw,
      dateKey: dateInfo.dateKey,
      timestamp: dateInfo.timestamp,
      oldNav9406,
      oldNav9407,
      wp9406,
      weightedMean9406,
      wp9407,
      weightedMean9407,
      chng9406Pct,
      chng9407Pct,
      newNav9406,
      newNav9407,
    });
  }

  // Ensure chronological order oldest -> newest
  records.sort((a, b) => a.timestamp - b.timestamp);
  return records;
}

interface BlockCols {
  ticker: number;
  name: number;
  shares: number;
  price: number;
  wp: number;
}

function detectHoldingsHeaderRow(rows: RawCell[][]): number {
  const maxScan = Math.min(rows.length, 4);
  for (let r = 0; r < maxScan; r++) {
    const normalized = (rows[r] ?? []).map(normalizeHeader);
    const tickerMatches = normalized.filter(
      (h) => h.includes('ticker') || h.includes('symbol') || h === 'stock'
    ).length;
    if (tickerMatches >= 1) return r;
  }
  return 0;
}

function extractBlock(
  headers: string[],
  startCol: number,
  endCol: number
): BlockCols {
  const slice = headers.slice(startCol, endCol);
  const rel = (candidates: string[], fallback: number): number => {
    for (const c of candidates) {
      const i = slice.findIndex((h) => h === c);
      if (i !== -1) return startCol + i;
    }
    for (const c of candidates) {
      const i = slice.findIndex((h) => h.includes(c));
      if (i !== -1) return startCol + i;
    }
    const fb = startCol + fallback;
    return fb < endCol ? fb : -1;
  };

  return {
    ticker: rel(['ticker', 'symbol', 'code', 'stock'], 0),
    name: rel(['stockname', 'companyname', 'company', 'name', 'security', 'description'], 1),
    shares: rel(['shares', 'qty', 'quantity', 'units', 'share'], 2),
    price: rel(['price', 'lastprice', 'close', 'marketprice', 'mktprice'], 3),
    wp: rel(['wp', 'wp9406', 'wp9407', 'weightedprice', 'weight', 'weightedvalue'], 4),
  };
}

function parseHoldingsBlock(
  rows: RawCell[][],
  headerRowIdx: number,
  cols: BlockCols,
  etf: EtfCode
): HoldingRecord[] {
  const list: HoldingRecord[] = [];
  const seen = new Set<string>();

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const rawTicker = cols.ticker >= 0 ? cleanText(row[cols.ticker]) : '';
    const ticker = rawTicker.toUpperCase();
    if (!isValidTicker(ticker) || seen.has(ticker)) continue;

    const name = cols.name >= 0 ? cleanText(row[cols.name]) : '';
    const shares = cols.shares >= 0 ? parseNumber(row[cols.shares]) : null;
    const price = cols.price >= 0 ? parseNumber(row[cols.price]) : null;
    const wp = cols.wp >= 0 ? parseNumber(row[cols.wp]) : null;

    if (shares === null && price === null && wp === null) continue;
    seen.add(ticker);
    list.push({
      ticker,
      name: name || ticker,
      shares,
      price,
      wp,
      etf,
    });
  }
  return list;
}

function parseUsEtfDb(
  rows: RawCell[][] | undefined,
  warnings: string[]
): { holdings9406: HoldingRecord[]; holdings9407: HoldingRecord[] } {
  if (!Array.isArray(rows) || rows.length < 2) {
    warnings.push('USETF DB sheet is missing or contains no holdings rows.');
    return { holdings9406: [], holdings9407: [] };
  }

  const headerRowIdx = detectHoldingsHeaderRow(rows);
  const rawHeaders = rows[headerRowIdx] ?? [];
  const normHeaders = rawHeaders.map(normalizeHeader);
  const maxCols = Math.max(
    rawHeaders.length,
    ...rows.slice(headerRowIdx, headerRowIdx + 10).map((r) => (Array.isArray(r) ? r.length : 0))
  );

  // Locate repeating ticker columns (9406 left, 9407 further right)
  const tickerStarts: number[] = [];
  normHeaders.forEach((h, i) => {
    if (h.includes('ticker') || h.includes('symbol')) {
      tickerStarts.push(i);
    }
  });

  let cols9406: BlockCols;
  let cols9407: BlockCols;

  if (tickerStarts.length >= 2) {
    const first = tickerStarts[0];
    const second = tickerStarts[1];
    cols9406 = extractBlock(normHeaders, first, second);
    cols9407 = extractBlock(normHeaders, second, maxCols);
  } else {
    // Check if there is a blank separator column splitting left and right halves
    const blankIdx = normHeaders.findIndex((h, i) => i >= 3 && h === '');
    if (blankIdx !== -1 && blankIdx < maxCols - 2) {
      cols9406 = extractBlock(normHeaders, 0, blankIdx);
      cols9407 = extractBlock(normHeaders, blankIdx + 1, maxCols);
    } else {
      const midpoint = Math.floor(maxCols / 2);
      cols9406 = extractBlock(normHeaders, 0, midpoint);
      cols9407 = extractBlock(normHeaders, midpoint, maxCols);
    }
  }

  const holdings9406 = parseHoldingsBlock(rows, headerRowIdx, cols9406, '9406');
  const holdings9407 = parseHoldingsBlock(rows, headerRowIdx, cols9407, '9407');

  return { holdings9406, holdings9407 };
}

function parseHdUsEtf(
  rows: RawCell[][] | undefined,
  warnings: string[]
): { dates: string[]; seriesByTicker: Record<string, TickerSeries> } {
  if (!Array.isArray(rows) || rows.length < 2) {
    warnings.push('HD USETF sheet is missing or contains no historical prices.');
    return { dates: [], seriesByTicker: {} };
  }

  const headerRow = rows[0] ?? [];
  const normHeaders = headerRow.map(normalizeHeader);
  const dateIdx = findColumnIndex(normHeaders, ['date']);
  const actualDateIdx = dateIdx !== -1 ? dateIdx : 0;

  const tickerColumns: { idx: number; ticker: string }[] = [];
  for (let c = 0; c < headerRow.length; c++) {
    if (c === actualDateIdx) continue;
    const raw = cleanText(headerRow[c]).toUpperCase();
    if (isValidTicker(raw)) {
      tickerColumns.push({ idx: c, ticker: raw });
    }
  }

  const parsedRows: {
    dateRaw: string;
    dateKey: string;
    timestamp: number;
    row: RawCell[];
  }[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || row.every((c) => cleanText(c) === '')) continue;
    const d = parseDateCell(row[actualDateIdx], r);
    parsedRows.push({ ...d, row });
  }

  // Sort chronologically oldest -> newest
  parsedRows.sort((a, b) => a.timestamp - b.timestamp);

  const seriesByTicker: Record<string, TickerSeries> = {};
  for (const { ticker, idx } of tickerColumns) {
    seriesByTicker[ticker] = {
      ticker,
      points: parsedRows.map((pr) => ({
        dateRaw: pr.dateRaw,
        dateKey: pr.dateKey,
        timestamp: pr.timestamp,
        price: parseNumber(pr.row[idx]),
      })),
    };
  }

  return {
    dates: parsedRows.map((pr) => pr.dateKey),
    seriesByTicker,
  };
}

function sumWp(holdings: HoldingRecord[]): number | null {
  const valid = holdings.map((h) => h.wp).filter((v): v is number => v !== null);
  if (valid.length === 0) return null;
  return valid.reduce((acc, v) => acc + v, 0);
}

export function parseSnapshot(raw: unknown): ParsedDashboardData {
  const warnings: string[] = [];
  if (!raw || typeof raw !== 'object') {
    throw new Error('Dashboard JSON is not a valid object.');
  }

  const snap = raw as RawSnapshot;
  const updatedAt = typeof snap.updatedAt === 'string' && snap.updatedAt.trim() ? snap.updatedAt.trim() : null;

  const nav = parseNavSheet(snap.nav, warnings);
  const { holdings9406, holdings9407 } = parseUsEtfDb(snap.usEtfDb, warnings);
  const { dates: hdDates, seriesByTicker } = parseHdUsEtf(snap.hdUsEtf, warnings);

  const technicalsByTicker: Record<string, TechnicalSummary> = {};
  for (const [ticker, series] of Object.entries(seriesByTicker)) {
    technicalsByTicker[ticker] = buildTechnicalSummary(ticker, series.points);
  }

  // Fill missing live prices in holdings from latest HD USETF close if blank/#N/A
  const hydrateHolding = (h: HoldingRecord): HoldingRecord => {
    if (h.price !== null) return h;
    const latest = technicalsByTicker[h.ticker]?.latestPrice ?? null;
    return latest !== null ? { ...h, price: latest } : h;
  };

  const hydrated9406 = holdings9406.map(hydrateHolding);
  const hydrated9407 = holdings9407.map(hydrateHolding);

  const latestNavDate = nav.length > 0 ? nav[nav.length - 1].dateKey : null;

  return {
    updatedAt,
    latestNavDate,
    nav,
    holdings9406: hydrated9406,
    holdings9407: hydrated9407,
    totalWp9406: sumWp(hydrated9406),
    totalWp9407: sumWp(hydrated9407),
    hdDates,
    seriesByTicker,
    technicalsByTicker,
    warnings,
  };
}
