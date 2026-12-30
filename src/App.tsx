/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { HoldingsSection } from './components/HoldingsSection';
import { KpiSection } from './components/KpiSection';
import { MomentumSection } from './components/MomentumSection';
import { NavChartsSection } from './components/NavChartsSection';
import { TickerDrawer } from './components/TickerDrawer';
import { DASHBOARD_JSON_URL, ETF_META } from './config';
import type {
  DateRange,
  EtfCode,
  MaMode,
  ParsedDashboardData,
  ViewScope,
} from './types';
import { formatFullDate, formatTimestamp } from './utils/formatters';
import { parseSnapshot } from './utils/parseSnapshot';

// Override here (or in src/config.ts) to point to a different static JSON snapshot URL
const SNAPSHOT_URL = DASHBOARD_JSON_URL;

function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-label="Loading dashboard data">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-slate-200 rounded-lg p-5 h-[144px] flex flex-col justify-between"
          >
            <div className="h-3.5 w-28 bg-slate-200 rounded" />
            <div className="h-8 w-36 bg-slate-200 rounded" />
            <div className="h-3 w-full bg-slate-100 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg h-[350px]" />
        <div className="bg-white border border-slate-200 rounded-lg h-[350px]" />
      </div>
      <div className="bg-white border border-slate-200 rounded-lg h-[360px]" />
    </div>
  );
}

export default function App() {
  const [data, setData] = useState<ParsedDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scope, setScope] = useState<ViewScope>('both');
  const [navRange, setNavRange] = useState<DateRange>('ALL');
  const [holdingsEtf, setHoldingsEtf] = useState<EtfCode>('9406');
  const [maMode, setMaMode] = useState<MaMode>('EMA');
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const separator = SNAPSHOT_URL.includes('?') ? '&' : '?';
      const url = `${SNAPSHOT_URL}${separator}t=${Date.now()}`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Failed to fetch snapshot (HTTP ${response.status}).`);
      }
      const rawJson = await response.json();
      const parsed = parseSnapshot(rawJson);
      setData(parsed);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load the dashboard JSON snapshot.';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard(false);
  }, [fetchDashboard]);

  const handleScopeChange = (next: ViewScope) => {
    setScope(next);
    if (next === '9406' || next === '9407') {
      setHoldingsEtf(next);
    }
  };

  const selectedContext = useMemo(() => {
    if (!selectedTicker || !data) {
      return { tech: null, holding9406: null, holding9407: null };
    }
    return {
      tech: data.technicalsByTicker[selectedTicker] ?? null,
      holding9406: data.holdings9406.find((h) => h.ticker === selectedTicker) ?? null,
      holding9407: data.holdings9407.find((h) => h.ticker === selectedTicker) ?? null,
    };
  }, [selectedTicker, data]);

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-slate-900 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
          <a
            href="#overview"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            US ETF Monitor
          </a>

          <nav
            aria-label="Dashboard sections"
            className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#charts"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              NAV Charts
            </a>
            <a
              href="#holdings"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Holdings
            </a>
            <a
              href="#momentum"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Momentum
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void fetchDashboard(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {refreshing ? 'Refreshing' : 'Refresh Data'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* Workspace Toolbar: Metadata + Both / 9406 / 9407 Comparison Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
              US ETF Snapshot Dashboard
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span>9406 (US ETF) &amp; 9407 (US Tech ETF)</span>
              {data?.updatedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Updated <span className="font-mono text-slate-700">{formatTimestamp(data.updatedAt)}</span>
                  </span>
                </>
              )}
              {data?.latestNavDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Latest NAV <span className="font-mono text-slate-700">{formatFullDate(data.latestNavDate)}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div
            role="group"
            aria-label="Compare ETF view"
            className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-md self-start sm:self-auto"
          >
            {(
              [
                { key: 'both', label: 'Both' },
                { key: '9406', label: '9406' },
                { key: '9407', label: '9407' },
              ] as { key: ViewScope; label: string }[]
            ).map((opt) => {
              const active = scope === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleScopeChange(opt.key)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {(opt.key === '9406' || opt.key === '9407') && (
                    <span
                      className="w-2 h-2 rounded-[2px] shrink-0"
                      style={{ backgroundColor: ETF_META[opt.key].color }}
                      aria-hidden="true"
                    />
                  )}
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-red-900">
                  Could not load dashboard snapshot
                </h2>
                <p className="text-xs text-red-700 mt-0.5">
                  {error} Verify that <span className="font-mono">{SNAPSHOT_URL}</span> is accessible
                  and returns valid JSON.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchDashboard(Boolean(data))}
              className="px-3.5 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-300 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              Retry Fetch
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && !data ? (
          <DashboardSkeleton />
        ) : data ? (
          <>
            {data.warnings.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-2.5 text-xs text-amber-800">
                {data.warnings.join(' ')}
              </div>
            )}

            {/* 1. Top KPI Cards */}
            <KpiSection data={data} scope={scope} />

            {/* 2. NAV & Weighted Mean Charts */}
            <NavChartsSection
              nav={data.nav}
              scope={scope}
              range={navRange}
              onRangeChange={setNavRange}
            />

            {/* 3. Holdings Breakdown */}
            <HoldingsSection
              activeEtf={holdingsEtf}
              onEtfChange={setHoldingsEtf}
              holdings9406={data.holdings9406}
              holdings9407={data.holdings9407}
              technicalsByTicker={data.technicalsByTicker}
              maMode={maMode}
              onSelectTicker={setSelectedTicker}
            />

            {/* 4. Performance & Moving Averages */}
            <MomentumSection
              scope={scope}
              maMode={maMode}
              onMaModeChange={setMaMode}
              holdings9406={data.holdings9406}
              holdings9407={data.holdings9407}
              technicalsByTicker={data.technicalsByTicker}
              onSelectTicker={setSelectedTicker}
            />
          </>
        ) : null}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            US ETF Monitor · 9406 &amp; 9407 Snapshot Analytics
          </span>
          <span className="font-mono tabular-nums text-[11px] text-slate-400">
            Data source: {SNAPSHOT_URL}
          </span>
        </div>
      </footer>

      {/* Interactive Ticker Detail Drawer */}
      <TickerDrawer
        ticker={selectedTicker}
        tech={selectedContext.tech}
        holding9406={selectedContext.holding9406}
        holding9407={selectedContext.holding9407}
        defaultMaMode={maMode}
        onClose={() => setSelectedTicker(null)}
      />
    </div>
  );
}
