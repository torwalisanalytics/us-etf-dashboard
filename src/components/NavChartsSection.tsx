import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ETF_META } from '../config';
import type { DateRange, NavRecord, ViewScope } from '../types';
import { formatFullDate, formatNav, formatNumber, formatShortDate } from '../utils/formatters';

interface NavChartsSectionProps {
  nav: NavRecord[];
  scope: ViewScope;
  range: DateRange;
  onRangeChange: (next: DateRange) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: {
    dataKey: string;
    name: string;
    value: number | null;
    color: string;
  }[];
  label?: string;
  decimals?: number;
}

function ChartTooltip({ active, payload, label, decimals = 4 }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const validItems = payload.filter((p) => p.value !== null && Number.isFinite(p.value));
  if (validItems.length === 0) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-md shadow-sm px-3 py-2.5 text-xs min-w-[176px]">
      <div className="font-mono text-[11px] font-medium text-slate-500 pb-1.5 mb-1.5 border-b border-slate-100">
        {formatFullDate(label)}
      </div>
      <div className="space-y-1">
        {validItems.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-700">
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium tabular-nums text-slate-900">
              {decimals === 4 ? formatNav(entry.value, 4) : formatNumber(entry.value, 2)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function computeDomain(values: (number | null)[]): [number, number] | ['auto', 'auto'] {
  const nums = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (nums.length === 0) return ['auto', 'auto'];
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min;
  const pad = span > 0 ? span * 0.14 : Math.max(Math.abs(min) * 0.02, 0.5);
  return [Number((min - pad).toFixed(4)), Number((max + pad).toFixed(4))];
}

const RANGES: { key: DateRange; label: string }[] = [
  { key: '7D', label: '7D' },
  { key: '14D', label: '14D' },
  { key: 'ALL', label: 'All' },
];

export function NavChartsSection({
  nav,
  scope,
  range,
  onRangeChange,
}: NavChartsSectionProps) {
  const filteredNav = useMemo(() => {
    if (range === '7D') return nav.slice(-7);
    if (range === '14D') return nav.slice(-14);
    return nav;
  }, [nav, range]);

  const show9406 = scope === 'both' || scope === '9406';
  const show9407 = scope === 'both' || scope === '9407';

  const oldNavDomain = useMemo(() => {
    const vals: (number | null)[] = [];
    for (const r of filteredNav) {
      if (show9406) vals.push(r.oldNav9406);
      if (show9407) vals.push(r.oldNav9407);
    }
    return computeDomain(vals);
  }, [filteredNav, show9406, show9407]);

  const meanDomain = useMemo(() => {
    const vals: (number | null)[] = [];
    for (const r of filteredNav) {
      if (show9406) vals.push(r.weightedMean9406);
      if (show9407) vals.push(r.weightedMean9407);
    }
    return computeDomain(vals);
  }, [filteredNav, show9406, show9407]);

  const rangeLabel =
    range === 'ALL' ? `All ${nav.length} sessions` : `Last ${Math.min(filteredNav.length, range === '7D' ? 7 : 14)} sessions`;

  return (
    <section id="charts" aria-label="NAV and Weighted Mean Charts" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            NAV &amp; Weighted Mean History
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Source: <span className="font-mono">NAV</span> sheet · {rangeLabel}
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart timeframe"
          className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md"
        >
          {RANGES.map((opt) => {
            const active = range === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onRangeChange(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredNav.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          No valid NAV rows available for the selected range.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Dual Line Chart: OLD NAV 9406 vs 9407 */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">OLD NAV Comparison</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Daily opening reference NAV series
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                {show9406 && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-0.5 rounded-full"
                      style={{ backgroundColor: ETF_META['9406'].color }}
                      aria-hidden="true"
                    />
                    9406
                  </span>
                )}
                {show9407 && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-0.5 rounded-full"
                      style={{ backgroundColor: ETF_META['9407'].color }}
                      aria-hidden="true"
                    />
                    9407
                  </span>
                )}
              </div>
            </div>

            <div className="h-[268px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={filteredNav} margin={{ top: 6, right: 12, left: 0, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="dateKey"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    minTickGap={26}
                  />
                  <YAxis
                    domain={oldNavDomain}
                    tickFormatter={(v) => Number(v).toFixed(2)}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip content={<ChartTooltip decimals={4} />} />
                  {show9406 && (
                    <Line
                      type="monotone"
                      dataKey="oldNav9406"
                      name="OLD NAV 9406"
                      stroke={ETF_META['9406'].color}
                      strokeWidth={2}
                      dot={filteredNav.length <= 14 ? { r: 3, strokeWidth: 0 } : false}
                      activeDot={{ r: 4.5, strokeWidth: 0 }}
                      connectNulls
                    />
                  )}
                  {show9407 && (
                    <Line
                      type="monotone"
                      dataKey="oldNav9407"
                      name="OLD NAV 9407"
                      stroke={ETF_META['9407'].color}
                      strokeWidth={2}
                      dot={filteredNav.length <= 14 ? { r: 3, strokeWidth: 0 } : false}
                      activeDot={{ r: 4.5, strokeWidth: 0 }}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Separate Line Chart: Weighted Mean 9406 vs 9407 */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Weighted Mean Comparison</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Share-weighted mean basket price
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                {show9406 && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-0.5 rounded-full"
                      style={{ backgroundColor: ETF_META['9406'].color }}
                      aria-hidden="true"
                    />
                    9406
                  </span>
                )}
                {show9407 && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-0.5 rounded-full"
                      style={{ backgroundColor: ETF_META['9407'].color }}
                      aria-hidden="true"
                    />
                    9407
                  </span>
                )}
              </div>
            </div>

            <div className="h-[268px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={filteredNav} margin={{ top: 6, right: 12, left: 0, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="dateKey"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    minTickGap={26}
                  />
                  <YAxis
                    domain={meanDomain}
                    tickFormatter={(v) => Number(v).toFixed(1)}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip content={<ChartTooltip decimals={2} />} />
                  {show9406 && (
                    <Line
                      type="monotone"
                      dataKey="weightedMean9406"
                      name="Weighted Mean 9406"
                      stroke={ETF_META['9406'].color}
                      strokeWidth={2}
                      dot={filteredNav.length <= 14 ? { r: 3, strokeWidth: 0 } : false}
                      activeDot={{ r: 4.5, strokeWidth: 0 }}
                      connectNulls
                    />
                  )}
                  {show9407 && (
                    <Line
                      type="monotone"
                      dataKey="weightedMean9407"
                      name="Weighted Mean 9407"
                      stroke={ETF_META['9407'].color}
                      strokeWidth={2}
                      dot={filteredNav.length <= 14 ? { r: 3, strokeWidth: 0 } : false}
                      activeDot={{ r: 4.5, strokeWidth: 0 }}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
