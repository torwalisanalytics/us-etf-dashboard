import { Clock } from 'lucide-react';
import { ETF_META } from '../config';
import type { NavRecord, ParsedDashboardData, ViewScope } from '../types';
import {
  formatFullDate,
  formatNav,
  formatNumber,
  formatTimestamp,
} from '../utils/formatters';
import { ChangeBadge } from './SignalBadges';

interface KpiSectionProps {
  data: ParsedDashboardData;
  scope: ViewScope;
}

function getLatestValue<K extends keyof NavRecord>(
  nav: NavRecord[],
  key: K
): NavRecord[K] | null {
  for (let i = nav.length - 1; i >= 0; i--) {
    const val = nav[i][key];
    if (val !== null && val !== undefined) return val;
  }
  return null;
}

export function KpiSection({ data, scope }: KpiSectionProps) {
  const { nav } = data;
  const latest = nav.length > 0 ? nav[nav.length - 1] : null;

  const newNav9406 = getLatestValue(nav, 'newNav9406');
  const oldNav9406 = getLatestValue(nav, 'oldNav9406');
  const chng9406 = getLatestValue(nav, 'chng9406Pct');
  const wp9406 = getLatestValue(nav, 'wp9406') ?? data.totalWp9406;
  const mean9406 = getLatestValue(nav, 'weightedMean9406');

  const newNav9407 = getLatestValue(nav, 'newNav9407');
  const oldNav9407 = getLatestValue(nav, 'oldNav9407');
  const chng9407 = getLatestValue(nav, 'chng9407Pct');
  const wp9407 = getLatestValue(nav, 'wp9407') ?? data.totalWp9407;
  const mean9407 = getLatestValue(nav, 'weightedMean9407');

  const show9406 = scope === 'both' || scope === '9406';
  const show9407 = scope === 'both' || scope === '9407';

  const combinedWp =
    wp9406 !== null || wp9407 !== null ? (wp9406 ?? 0) + (wp9407 ?? 0) : null;

  const navDelta = (newVal: number | null, oldVal: number | null) => {
    if (newVal === null || oldVal === null) return '—';
    const diff = newVal - oldVal;
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff.toFixed(4)}`;
  };

  return (
    <section
      id="overview"
      aria-label="Key Performance Indicators"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* 9406 NEW NAV Card */}
      {show9406 && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[144px]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                style={{ backgroundColor: ETF_META['9406'].color }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-slate-700 truncate">
                9406 · US ETF
              </span>
            </div>
            <ChangeBadge value={chng9406} size="md" />
          </div>

          <div className="mt-3">
            <div className="text-[11px] font-medium text-slate-500">NEW NAV</div>
            <div className="text-2xl lg:text-[28px] font-semibold tracking-tight text-slate-900 font-mono tabular-nums leading-tight mt-0.5">
              {formatNav(newNav9406, 4)}
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 gap-2">
            <span className="tabular-nums truncate">
              Prev <span className="font-mono text-slate-700">{formatNav(oldNav9406, 4)}</span>
            </span>
            <span className="font-mono tabular-nums text-slate-600 shrink-0">
              Δ {navDelta(newNav9406, oldNav9406)}
            </span>
          </div>
        </div>
      )}

      {/* 9407 NEW NAV Card */}
      {show9407 && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[144px]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                style={{ backgroundColor: ETF_META['9407'].color }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-slate-700 truncate">
                9407 · US Tech ETF
              </span>
            </div>
            <ChangeBadge value={chng9407} size="md" />
          </div>

          <div className="mt-3">
            <div className="text-[11px] font-medium text-slate-500">NEW NAV</div>
            <div className="text-2xl lg:text-[28px] font-semibold tracking-tight text-slate-900 font-mono tabular-nums leading-tight mt-0.5">
              {formatNav(newNav9407, 4)}
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 gap-2">
            <span className="tabular-nums truncate">
              Prev <span className="font-mono text-slate-700">{formatNav(oldNav9407, 4)}</span>
            </span>
            <span className="font-mono tabular-nums text-slate-600 shrink-0">
              Δ {navDelta(newNav9407, oldNav9407)}
            </span>
          </div>
        </div>
      )}

      {/* Single-ETF focused extra card: WP & Mean when filtered */}
      {scope !== 'both' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[144px]">
          <div className="text-xs font-semibold text-slate-700">
            Total WP · {scope}
          </div>
          <div className="mt-3">
            <div className="text-[11px] font-medium text-slate-500">Latest Snapshot</div>
            <div className="text-2xl lg:text-[28px] font-semibold tracking-tight text-slate-900 font-mono tabular-nums leading-tight mt-0.5">
              {formatNumber(scope === '9406' ? wp9406 : wp9407, 2)}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Holdings Count</span>
            <span className="font-mono text-slate-700 tabular-nums">
              {scope === '9406' ? data.holdings9406.length : data.holdings9407.length} tickers
            </span>
          </div>
        </div>
      )}

      {/* Total WP + Weighted Mean Snapshot */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[144px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            {scope === 'both' ? 'Total WP & Weighted Mean' : `Weighted Mean · ${scope}`}
          </span>
          {scope === 'both' && (
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              9406 / 9407
            </span>
          )}
        </div>

        {scope === 'both' ? (
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-slate-500">Total WP</span>
              <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                {formatNumber(combinedWp, 2)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <div className="text-[11px] text-slate-500">9406 WP / Mean</div>
                <div className="text-xs font-mono font-medium tabular-nums text-slate-900 mt-0.5">
                  {formatNumber(wp9406, 2)}
                  <span className="text-slate-400 mx-1">/</span>
                  {formatNumber(mean9406, 2)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-500">9407 WP / Mean</div>
                <div className="text-xs font-mono font-medium tabular-nums text-slate-900 mt-0.5">
                  {formatNumber(wp9407, 2)}
                  <span className="text-slate-400 mx-1">/</span>
                  {formatNumber(mean9407, 2)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-3">
              <div className="text-[11px] font-medium text-slate-500">Weighted Mean</div>
              <div className="text-2xl lg:text-[28px] font-semibold tracking-tight text-slate-900 font-mono tabular-nums leading-tight mt-0.5">
                {formatNumber(scope === '9406' ? mean9406 : mean9407, 2)}
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>NAV Date</span>
              <span className="font-mono text-slate-700 tabular-nums">
                {formatFullDate(latest?.dateKey)}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Last Updated Snapshot Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[144px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">Snapshot Freshness</span>
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        </div>

        <div className="mt-3">
          <div className="text-[11px] font-medium text-slate-500">Last Updated</div>
          <div className="text-base font-semibold text-slate-900 font-mono tabular-nums leading-snug mt-0.5">
            {formatTimestamp(data.updatedAt)}
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 gap-2">
          <span className="truncate">
            NAV Date <span className="font-mono text-slate-700">{formatFullDate(data.latestNavDate)}</span>
          </span>
          <span className="font-mono tabular-nums text-slate-500 shrink-0">
            {nav.length} rows
          </span>
        </div>
      </div>
    </section>
  );
}
