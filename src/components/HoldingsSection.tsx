import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ETF_META, MA_CONFIG } from '../config';
import type { EtfCode, HoldingRecord, MaMode, TechnicalSummary } from '../types';
import { formatCurrency, formatNumber, formatShares } from '../utils/formatters';
import { CrossoverBadge, TrendBadge } from './SignalBadges';
import { Sparkline } from './Sparkline';

interface HoldingsSectionProps {
  activeEtf: EtfCode;
  onEtfChange: (etf: EtfCode) => void;
  holdings9406: HoldingRecord[];
  holdings9407: HoldingRecord[];
  technicalsByTicker: Record<string, TechnicalSummary>;
  maMode: MaMode;
  onSelectTicker: (ticker: string) => void;
}

type SortKey = 'ticker' | 'name' | 'shares' | 'price' | 'wp' | 'signal';
type SortDir = 'asc' | 'desc';

interface BarTooltipProps {
  active?: boolean;
  payload?: {
    payload: {
      ticker: string;
      name: string;
      wp: number;
      sharePct: number;
      price: number | null;
    };
  }[];
}

function WpBarTooltip({ active, payload }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-md shadow-sm px-3 py-2.5 text-xs max-w-[240px]">
      <div className="font-semibold text-slate-900">
        {item.ticker}{' '}
        <span className="font-normal text-slate-500">· {item.name}</span>
      </div>
      <div className="mt-1.5 pt-1.5 border-t border-slate-100 space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-500">WP</span>
          <span className="text-slate-900 font-medium">{formatNumber(item.wp, 2)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-500">Share of Total WP</span>
          <span className="text-slate-900">{item.sharePct.toFixed(1)}%</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-500">Price</span>
          <span className="text-slate-900">{formatCurrency(item.price)}</span>
        </div>
      </div>
    </div>
  );
}

const SIGNAL_RANK: Record<string, number> = {
  'Bullish Cross': 3,
  Neutral: 2,
  'Bearish Cross': 1,
};

export function HoldingsSection({
  activeEtf,
  onEtfChange,
  holdings9406,
  holdings9407,
  technicalsByTicker,
  maMode,
  onSelectTicker,
}: HoldingsSectionProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('wp');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const rawHoldings = activeEtf === '9406' ? holdings9406 : holdings9407;
  const meta = ETF_META[activeEtf];

  const totalWp = useMemo(
    () => rawHoldings.reduce((sum, h) => sum + (h.wp ?? 0), 0),
    [rawHoldings]
  );

  const top10Data = useMemo(() => {
    return [...rawHoldings]
      .filter((h) => h.wp !== null && h.wp > 0)
      .sort((a, b) => (b.wp ?? 0) - (a.wp ?? 0))
      .slice(0, 10)
      .map((h) => ({
        ticker: h.ticker,
        name: h.name,
        wp: h.wp ?? 0,
        price: h.price,
        sharePct: totalWp > 0 ? ((h.wp ?? 0) / totalWp) * 100 : 0,
      }));
  }, [rawHoldings, totalWp]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? rawHoldings.filter(
          (h) =>
            h.ticker.toLowerCase().includes(q) ||
            h.name.toLowerCase().includes(q)
        )
      : rawHoldings;

    const copy = [...filtered];
    copy.sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'ticker') {
        return a.ticker.localeCompare(b.ticker) * dir;
      }
      if (sortKey === 'name') {
        return a.name.localeCompare(b.name) * dir;
      }
      if (sortKey === 'signal') {
        const ta = technicalsByTicker[a.ticker];
        const tb = technicalsByTicker[b.ticker];
        const sa = ta ? (maMode === 'EMA' ? ta.emaCrossover : ta.smaCrossover) : 'Neutral';
        const sb = tb ? (maMode === 'EMA' ? tb.emaCrossover : tb.smaCrossover) : 'Neutral';
        return ((SIGNAL_RANK[sa] ?? 0) - (SIGNAL_RANK[sb] ?? 0)) * dir;
      }
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return (av - bv) * dir;
    });
    return copy;
  }, [rawHoldings, search, sortKey, sortDir, technicalsByTicker, maMode]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'ticker' || key === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-slate-800 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-slate-800 shrink-0" aria-hidden="true" />
    );
  };

  return (
    <section id="holdings" aria-label="Holdings Breakdown" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Holdings Breakdown
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Source: <span className="font-mono">USETF DB</span> · {rawHoldings.length} constituents ·
            Total WP <span className="font-mono tabular-nums text-slate-700">{formatNumber(totalWp, 2)}</span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Select ETF holdings"
          className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md"
        >
          {(['9406', '9407'] as EtfCode[]).map((code) => {
            const active = activeEtf === code;
            return (
              <button
                key={code}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onEtfChange(code)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-[2px] shrink-0"
                  style={{ backgroundColor: ETF_META[code].color }}
                  aria-hidden="true"
                />
                {code} {code === '9406' ? 'US ETF' : 'US Tech'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top 10 WP Horizontal Bar Chart */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Top 10 Constituents by WP · {activeEtf}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Click any bar to inspect full historical price and moving averages
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            Top 10 share:{' '}
            {totalWp > 0
              ? `${((top10Data.reduce((s, d) => s + d.wp, 0) / totalWp) * 100).toFixed(1)}%`
              : '—'}
          </span>
        </div>

        {top10Data.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No valid WP data available for {activeEtf}.
          </div>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top10Data}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tickFormatter={(v) => formatNumber(v, 0)}
                />
                <YAxis
                  type="category"
                  dataKey="ticker"
                  tick={{ fontSize: 12, fill: '#0F172A', fontFamily: 'IBM Plex Mono', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip content={<WpBarTooltip />} cursor={{ fill: '#F1F5F9' }} />
                <Bar
                  dataKey="wp"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as { ticker?: string } | undefined;
                    if (payload?.ticker) onSelectTicker(String(payload.ticker));
                  }}
                >
                  {top10Data.map((entry, idx) => (
                    <Cell
                      key={entry.ticker}
                      fill={meta.color}
                      fillOpacity={Math.max(0.45, 1 - idx * 0.055)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Searchable & Sortable Holdings Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-900">
            All Holdings · {activeEtf}
            <span className="ml-2 text-xs font-normal text-slate-500 font-mono tabular-nums">
              ({filteredAndSorted.length}/{rawHoldings.length})
            </span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticker or stock name..."
                aria-label="Search holdings"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => handleSort('ticker')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    Ticker {renderSortIcon('ticker')}
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    Stock Name {renderSortIcon('name')}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('shares')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Shares {renderSortIcon('shares')}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Price {renderSortIcon('price')}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('wp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    WP {renderSortIcon('wp')}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap">
                  Sparkline
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('signal')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    MA Signal ({maMode} {MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}){' '}
                    {renderSortIcon('signal')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No holdings match “{search}”.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((row) => {
                  const tech = technicalsByTicker[row.ticker];
                  const crossover = tech
                    ? maMode === 'EMA'
                      ? tech.emaCrossover
                      : tech.smaCrossover
                    : 'Neutral';
                  const trend = tech
                    ? maMode === 'EMA'
                      ? tech.emaTrend
                      : tech.smaTrend
                    : 'N/A';

                  return (
                    <tr
                      key={row.ticker}
                      onClick={() => onSelectTicker(row.ticker)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 pl-5 pr-3 font-mono font-semibold text-slate-900 group-hover:text-blue-700 whitespace-nowrap">
                        {row.ticker}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 max-w-[240px] truncate">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatShares(row.shares)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(row.price)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium tabular-nums text-slate-900 whitespace-nowrap">
                        {formatNumber(row.wp, 2)}
                      </td>
                      <td className="py-1.5 px-3 text-center">
                        <div className="inline-flex justify-center">
                          <Sparkline data={tech?.sparkline ?? []} width={86} height={26} />
                        </div>
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <CrossoverBadge
                            signal={crossover}
                            title={`${maMode} ${MA_CONFIG.fastPeriod}/${MA_CONFIG.slowPeriod} crossover (${MA_CONFIG.crossoverLookbackDays}D window)`}
                          />
                          <TrendBadge
                            trend={trend}
                            title={`Price vs ${maMode}-${MA_CONFIG.slowPeriod} & ${MA_CONFIG.slopeLookbackDays}D slope`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
