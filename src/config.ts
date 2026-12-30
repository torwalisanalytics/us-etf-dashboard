/**
 * Override this URL to point the dashboard at any static JSON snapshot
 * (e.g., hosted on GitHub Pages, Cloud Storage, CDN, or another relative path).
 */
export const DASHBOARD_JSON_URL = './data/dashboard.json';

/**
 * Technical indicator parameters used for sparklines, crossovers, and trend badges.
 */
export const MA_CONFIG = {
  fastPeriod: 5,
  slowPeriod: 20,
  crossoverLookbackDays: 3,
  slopeLookbackDays: 5,
} as const;

export const ETF_META = {
  '9406': {
    code: '9406',
    name: 'US ETF',
    fullName: '9406 · US Broad Market ETF',
    color: '#1E40AF',
    lightBg: '#EFF6FF',
    border: '#BFDBFE',
  },
  '9407': {
    code: '9407',
    name: 'US Tech ETF',
    fullName: '9407 · US Technology ETF',
    color: '#0F766E',
    lightBg: '#F0FDFA',
    border: '#99F6E4',
  },
} as const;
