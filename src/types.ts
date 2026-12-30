export type ViewScope = 'both' | '9406' | '9407';
export type EtfCode = '9406' | '9407';
export type DateRange = '7D' | '14D' | 'ALL';
export type MaMode = 'EMA' | 'SMA';

export type CrossoverSignal = 'Bullish Cross' | 'Bearish Cross' | 'Neutral';
export type TrendSlope = 'Uptrend' | 'Downtrend' | 'N/A';

export type RawCell = string | number | boolean | null | undefined;

export interface RawSnapshot {
  updatedAt?: string;
  nav?: RawCell[][];
  usEtfDb?: RawCell[][];
  hdUsEtf?: RawCell[][];
}

export interface NavRecord {
  dateRaw: string;
  dateKey: string; // YYYY-MM-DD when parseable
  timestamp: number; // ms epoch for sorting, or index fallback
  oldNav9406: number | null;
  oldNav9407: number | null;
  wp9406: number | null;
  weightedMean9406: number | null;
  wp9407: number | null;
  weightedMean9407: number | null;
  chng9406Pct: number | null; // percentage points, e.g., 1.24 means +1.24%
  chng9407Pct: number | null;
  newNav9406: number | null;
  newNav9407: number | null;
}

export interface HoldingRecord {
  ticker: string;
  name: string;
  shares: number | null;
  price: number | null;
  wp: number | null;
  etf: EtfCode;
}

export interface PricePoint {
  dateRaw: string;
  dateKey: string;
  timestamp: number;
  price: number | null;
}

export interface TickerSeries {
  ticker: string;
  points: PricePoint[];
}

export interface TechnicalSummary {
  ticker: string;
  latestPrice: number | null;
  prevPrice: number | null;
  latestDate: string | null;
  dailyChangeAbs: number | null;
  dailyChangePct: number | null;
  sparkline: { date: string; price: number }[];
  smaFast: number | null;
  smaSlow: number | null;
  emaFast: number | null;
  emaSlow: number | null;
  smaCrossover: CrossoverSignal;
  emaCrossover: CrossoverSignal;
  smaTrend: TrendSlope;
  emaTrend: TrendSlope;
  smaSlowSlopePct: number | null;
  emaSlowSlopePct: number | null;
  priceVsSmaSlowPct: number | null;
  priceVsEmaSlowPct: number | null;
  /** Enriched full history for ticker detail chart */
  history: {
    date: string;
    price: number;
    smaFast: number | null;
    smaSlow: number | null;
    emaFast: number | null;
    emaSlow: number | null;
  }[];
  dataPoints: number;
}

export interface ParsedDashboardData {
  updatedAt: string | null;
  latestNavDate: string | null;
  nav: NavRecord[];
  holdings9406: HoldingRecord[];
  holdings9407: HoldingRecord[];
  totalWp9406: number | null;
  totalWp9407: number | null;
  hdDates: string[];
  seriesByTicker: Record<string, TickerSeries>;
  technicalsByTicker: Record<string, TechnicalSummary>;
  warnings: string[];
}
