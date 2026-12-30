import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MA_CONFIG } from '../config';
import type { HoldingRecord, MaMode, TechnicalSummary } from '../types';
import {
  formatCurrency,
  formatFullDate,
  formatNumber,
  formatShares,
  formatShortDate,
  formatSignedPct,
} from '../utils/formatters';
import { ChangeBadge, CrossoverBadge, TrendBadge } from './SignalBadges';

interface TickerDrawerProps {
  ticker: string | null;
  tech: TechnicalSummary | null;
  holding9406: HoldingRecord | null;
  holding9407: HoldingRecord | null;
  defaultMaMode: MaMode;
  onClose: () => void;
}

export function TickerDrawer({
  ticker,
  tech,
  holding9406,
  holding9407,
  defaultMaMode,
  onClose,
}: TickerDrawerProps) {
  const [showSma, setShowSma] = useState(defaultMaMode === 'SMA');
  const [showEma, setShowEma] = useState(defaultMaMode === 'EMA');

  useEffect(() => {
    setShowSma(defaultMaMode === 'SMA');
    setShowEma(defaultMaMode === 'EMA');
  }, [defaultMaMode, ticker]);

  useEffect(() => {
    if (!ticker) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ticker, onClose]);

  if (!ticker) return null;

  const displayName = holding9406?.name || holding9407?.name || ticker;
  const prices = tech?.history.map((p) => p.price) ?? [];
  const minP = prices.length ? Math.min(...prices) : 0;
  const maxP = prices.length ? Math.max(...prices) : 1;
  const pad = Math.max((maxP - minP) * 0.12, minP * 0.01 || 1);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${ticker} technical detail`}
    >
      <div
        className="w-full max-w-xl bg-white h-full shadow-xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold font-mono text-slate-900">{ticker}</h2>
              <ChangeBadge value={tech?.dailyChangePct} size="md" />
            </div>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {displayName}
              {tech?.latestDate ? ` · As of ${formatFullDate(tech.latestDate)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticker details"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Price & Signal Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Latest Price</div>
              <div className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatCurrency(tech?.latestPrice ?? holding9406?.price ?? holding9407?.price)}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Prev Session</div>
              <div className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatCurrency(tech?.prevPrice)}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">EMA {MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}</div>
              <div className="text-xs font-mono tabular-nums text-slate-800 mt-1">
                {formatCurrency(tech?.emaFast)} / {formatCurrency(tech?.emaSlow)}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">SMA {MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}</div>
              <div className="text-xs font-mono tabular-nums text-slate-800 mt-1">
                {formatCurrency(tech?.smaFast)} / {formatCurrency(tech?.smaSlow)}
              </div>
            </div>
          </div>

          {/* Interactive Price + MA Overlay Chart */}
          <div className="border border-slate-200 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs font-semibold text-slate-800">
                Historical Close &amp; Moving Averages ({tech?.dataPoints ?? 0} sessions)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowEma((v) => !v)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                    showEma
                      ? 'bg-teal-50 text-teal-800 border-teal-300'
                      : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800'
                  }`}
                >
                  EMA {MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSma((v) => !v)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                    showSma
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800'
                  }`}
                >
                  SMA {MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}
                </button>
              </div>
            </div>

            {!tech || tech.history.length < 2 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Not enough historical price data in <span className="font-mono">HD USETF</span> for{' '}
                {ticker}.
              </div>
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={tech.history} margin={{ top: 6, right: 8, left: 0, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDate}
                      tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={[minP - pad, maxP + pad]}
                      tickFormatter={(v) => `$${Number(v).toFixed(0)}`}
                      tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="bg-white border border-slate-200 rounded shadow-sm px-2.5 py-2 text-[11px]">
                            <div className="font-mono text-slate-500 pb-1 mb-1 border-b border-slate-100">
                              {formatFullDate(String(label))}
                            </div>
                            {payload.map((entry) =>
                              entry.value != null ? (
                                <div key={String(entry.dataKey)} className="flex justify-between gap-3">
                                  <span style={{ color: entry.color }}>{entry.name}</span>
                                  <span className="font-mono tabular-nums text-slate-900">
                                    {formatCurrency(Number(entry.value))}
                                  </span>
                                </div>
                              ) : null
                            )}
                          </div>
                        );
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="price"
                      name="Close"
                      stroke="#0F172A"
                      strokeWidth={2}
                      dot={false}
                    />
                    {showEma && (
                      <>
                        <Line
                          type="monotone"
                          dataKey="emaFast"
                          name={`EMA ${MA_CONFIG.fastPeriod}`}
                          stroke="#0D9488"
                          strokeWidth={1.5}
                          dot={false}
                          connectNulls
                        />
                        <Line
                          type="monotone"
                          dataKey="emaSlow"
                          name={`EMA ${MA_CONFIG.slowPeriod}`}
                          stroke="#2563EB"
                          strokeWidth={1.5}
                          strokeDasharray="4 3"
                          dot={false}
                          connectNulls
                        />
                      </>
                    )}
                    {showSma && (
                      <>
                        <Line
                          type="monotone"
                          dataKey="smaFast"
                          name={`SMA ${MA_CONFIG.fastPeriod}`}
                          stroke="#D97706"
                          strokeWidth={1.5}
                          dot={false}
                          connectNulls
                        />
                        <Line
                          type="monotone"
                          dataKey="smaSlow"
                          name={`SMA ${MA_CONFIG.slowPeriod}`}
                          stroke="#9333EA"
                          strokeWidth={1.5}
                          strokeDasharray="4 3"
                          dot={false}
                          connectNulls
                        />
                      </>
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Signal Comparison Table */}
          {tech && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-700">Moving Average Diagnostics</h3>
              <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-800">
                      EMA ({MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod})
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                      Price vs EMA-{MA_CONFIG.slowPeriod}: {formatSignedPct(tech.priceVsEmaSlowPct)} ·
                      Slope: {formatSignedPct(tech.emaSlowSlopePct)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CrossoverBadge signal={tech.emaCrossover} />
                    <TrendBadge trend={tech.emaTrend} />
                  </div>
                </div>
                <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-800">
                      SMA ({MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod})
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                      Price vs SMA-{MA_CONFIG.slowPeriod}: {formatSignedPct(tech.priceVsSmaSlowPct)} ·
                      Slope: {formatSignedPct(tech.smaSlowSlopePct)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CrossoverBadge signal={tech.smaCrossover} />
                    <TrendBadge trend={tech.smaTrend} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ETF Membership Positions */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-700">ETF Holdings Exposure</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { code: '9406 · US ETF', h: holding9406 },
                { code: '9407 · US Tech ETF', h: holding9407 },
              ].map(({ code, h }) => (
                <div
                  key={code}
                  className={`border rounded-md p-3 ${
                    h ? 'border-slate-200 bg-white' : 'border-dashed border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-600">{code}</div>
                  {h ? (
                    <div className="mt-2 space-y-1 text-xs font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-500">Shares</span>
                        <span className="text-slate-900">{formatShares(h.shares)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-500">WP</span>
                        <span className="text-slate-900 font-medium">{formatNumber(h.wp, 2)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-[11px] text-slate-400">Not held in this ETF</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
