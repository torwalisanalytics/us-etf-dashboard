import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Search } from 'lucide-react';
import { ETF_META, MA_CONFIG } from '../config';
import type {
  EtfCode,
  HoldingRecord,
  MaMode,
  TechnicalSummary,
  ViewScope,
} from '../types';
import { formatCurrency, formatSignedPct } from '../utils/formatters';
import { ChangeBadge, CrossoverBadge, TrendBadge } from './SignalBadges';
import { Sparkline } from './Sparkline';

interface MomentumSectionProps {
  scope: ViewScope;
  maMode: MaMode;
  onMaModeChange: (mode: MaMode) => void;
  holdings9406: HoldingRecord[];
  holdings9407: HoldingRecord[];
  technicalsByTicker: Record<string, TechnicalSummary>;
  onSelectTicker: (ticker: string) => void;
}

type SignalFilter = 'ALL' | 'BULLISH' | 'BEARISH' | 'UPTREND' | 'DOWNTREND';

interface MoverListProps {
  title: string;
  items: { tech: TechnicalSummary; name: string }[];
  kind: 'gainer' | 'loser';
  onSelectTicker: (ticker: string) => void;
}

function MoverList({ title, items, kind, onSelectTicker }: MoverListProps) {
  const isGain = kind === 'gainer';
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 mb-2">
        {isGain ? (
          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
        ) : (
          <ArrowDownRight className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
        )}
        <span>{title}</span>
      </div>
      {items.length === 0 ? (
        <div className="text-xs text-slate-400 py-4 border border-dashed border-slate-200 rounded-md text-center">
          Insufficient data
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-md bg-slate-50/40">
          {items.map(({ tech, name }) => (
            <button
              key={tech.ticker}
              type="button"
              onClick={() => onSelectTicker(tech.ticker)}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white transition-colors cursor-pointer first:rounded-t-md last:rounded-b-md"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {tech.ticker}
                  </span>
                  <span className="text-[11px] text-slate-500 truncate max-w-[110px]">
                    {name}
                  </span>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                  {formatCurrency(tech.latestPrice)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Sparkline data={tech.sparkline.slice(-14)} width={48} height={22} />
                <ChangeBadge value={tech.dailyChangePct} />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function getMoversForEtf(
  holdings: HoldingRecord[],
  technicalsByTicker: Record<string, TechnicalSummary>
) {
  const withChange = holdings
    .map((h) => ({
      tech: technicalsByTicker[h.ticker],
      name: h.name,
    }))
    .filter(
      (entry): entry is { tech: TechnicalSummary; name: string } =>
        Boolean(entry.tech) &&
        entry.tech.dailyChangePct !== null &&
        Number.isFinite(entry.tech.dailyChangePct)
    );

  const sortedDesc = [...withChange].sort(
    (a, b) => (b.tech.dailyChangePct ?? 0) - (a.tech.dailyChangePct ?? 0)
  );
  const gainers = sortedDesc.filter((e) => (e.tech.dailyChangePct ?? 0) > 0).slice(0, 3);
  const losers = [...sortedDesc]
    .reverse()
    .filter((e) => (e.tech.dailyChangePct ?? 0) < 0)
    .slice(0, 3);

  return { gainers, losers };
}

export function MomentumSection({
  scope,
  maMode,
  onMaModeChange,
  holdings9406,
  holdings9407,
  technicalsByTicker,
  onSelectTicker,
}: MomentumSectionProps) {
  const [search, setSearch] = useState('');
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('ALL');

  const movers9406 = useMemo(
    () => getMoversForEtf(holdings9406, technicalsByTicker),
    [holdings9406, technicalsByTicker]
  );
  const movers9407 = useMemo(
    () => getMoversForEtf(holdings9407, technicalsByTicker),
    [holdings9407, technicalsByTicker]
  );

  // Membership map across both ETFs
  const membership = useMemo(() => {
    const map: Record<string, { etfs: EtfCode[]; name: string }> = {};
    for (const h of holdings9406) {
      map[h.ticker] = { etfs: ['9406'], name: h.name };
    }
    for (const h of holdings9407) {
      if (map[h.ticker]) {
        if (!map[h.ticker].etfs.includes('9407')) map[h.ticker].etfs.push('9407');
      } else {
        map[h.ticker] = { etfs: ['9407'], name: h.name };
      }
    }
    return map;
  }, [holdings9406, holdings9407]);

  const universeRows = useMemo(() => {
    const tickers = Object.keys(technicalsByTicker).filter((t) => {
      if (scope === 'both') return true;
      return membership[t]?.etfs.includes(scope);
    });

    const enriched = tickers.map((ticker) => {
      const tech = technicalsByTicker[ticker];
      const crossover = maMode === 'EMA' ? tech.emaCrossover : tech.smaCrossover;
      const trend = maMode === 'EMA' ? tech.emaTrend : tech.smaTrend;
      const priceVsMa = maMode === 'EMA' ? tech.priceVsEmaSlowPct : tech.priceVsSmaSlowPct;
      const slopePct = maMode === 'EMA' ? tech.emaSlowSlopePct : tech.smaSlowSlopePct;
      return {
        ticker,
        name: membership[ticker]?.name ?? ticker,
        etfs: membership[ticker]?.etfs ?? [],
        tech,
        crossover,
        trend,
        priceVsMa,
        slopePct,
      };
    });

    const q = search.trim().toLowerCase();
    return enriched
      .filter((row) => {
        if (q && !row.ticker.toLowerCase().includes(q) && !row.name.toLowerCase().includes(q)) {
          return false;
        }
        if (signalFilter === 'BULLISH') return row.crossover === 'Bullish Cross';
        if (signalFilter === 'BEARISH') return row.crossover === 'Bearish Cross';
        if (signalFilter === 'UPTREND') return row.trend === 'Uptrend';
        if (signalFilter === 'DOWNTREND') return row.trend === 'Downtrend';
        return true;
      })
      .sort((a, b) => (b.tech.dailyChangePct ?? -999) - (a.tech.dailyChangePct ?? -999));
  }, [technicalsByTicker, scope, membership, maMode, search, signalFilter]);

  const signalCounts = useMemo(() => {
    const all = Object.keys(technicalsByTicker).filter((t) =>
      scope === 'both' ? true : membership[t]?.etfs.includes(scope)
    );
    let bullish = 0;
    let bearish = 0;
    let uptrend = 0;
    let downtrend = 0;
    for (const t of all) {
      const tech = technicalsByTicker[t];
      const cross = maMode === 'EMA' ? tech.emaCrossover : tech.smaCrossover;
      const trend = maMode === 'EMA' ? tech.emaTrend : tech.smaTrend;
      if (cross === 'Bullish Cross') bullish++;
      if (cross === 'Bearish Cross') bearish++;
      if (trend === 'Uptrend') uptrend++;
      if (trend === 'Downtrend') downtrend++;
    }
    return { total: all.length, bullish, bearish, uptrend, downtrend };
  }, [technicalsByTicker, scope, membership, maMode]);

  const filterButtons: { key: SignalFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'All', count: signalCounts.total },
    { key: 'BULLISH', label: 'Bullish Cross', count: signalCounts.bullish },
    { key: 'BEARISH', label: 'Bearish Cross', count: signalCounts.bearish },
    { key: 'UPTREND', label: 'Uptrend', count: signalCounts.uptrend },
    { key: 'DOWNTREND', label: 'Downtrend', count: signalCounts.downtrend },
  ];

  return (
    <section id="momentum" aria-label="Performance and Moving Averages" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Performance &amp; Moving Averages
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Source: <span className="font-mono">HD USETF</span> · Daily Top 3 movers &amp;{' '}
            {maMode} ({MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}) crossover diagnostics
          </p>
        </div>

        <div
          role="group"
          aria-label="Moving average method"
          className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md"
        >
          {(['EMA', 'SMA'] as MaMode[]).map((mode) => {
            const active = maMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onMaModeChange(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode} {MA_CONFIG.fastPeriod}/{MA_CONFIG.slowPeriod}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Top 3 Gainers & Top 3 Losers */}
      {scope === 'both' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {(['9406', '9407'] as EtfCode[]).map((code) => {
            const movers = code === '9406' ? movers9406 : movers9407;
            return (
              <div key={code} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: ETF_META[code].color }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Daily Movers · {ETF_META[code].code} {ETF_META[code].name}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">vs prev session</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <MoverList
                    title="Top 3 Gainers"
                    items={movers.gainers}
                    kind="gainer"
                    onSelectTicker={onSelectTicker}
                  />
                  <MoverList
                    title="Top 3 Losers"
                    items={movers.losers}
                    kind="loser"
                    onSelectTicker={onSelectTicker}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                style={{ backgroundColor: ETF_META[scope].color }}
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-slate-900">
                Daily Top 3 Gainers &amp; Losers · {ETF_META[scope].code} {ETF_META[scope].name}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">latest vs previous row</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MoverList
              title="Top 3 Gainers"
              items={(scope === '9406' ? movers9406 : movers9407).gainers}
              kind="gainer"
              onSelectTicker={onSelectTicker}
            />
            <MoverList
              title="Top 3 Losers"
              items={(scope === '9406' ? movers9406 : movers9407).losers}
              kind="loser"
              onSelectTicker={onSelectTicker}
            />
          </div>
        </div>
      )}

      {/* Technical Signals Matrix */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {filterButtons.map((btn) => {
              const active = signalFilter === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setSignalFilter(btn.key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {btn.label}{' '}
                  <span className={active ? 'text-slate-300' : 'text-slate-400'}>
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tickers..."
              aria-label="Filter momentum tickers"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 pl-5 pr-3">Ticker</th>
                <th className="py-2.5 px-3">ETF</th>
                <th className="py-2.5 px-3 text-right">Last Price</th>
                <th className="py-2.5 px-3 text-right">1D Chng</th>
                <th className="py-2.5 px-3 text-center">Trend Sparkline</th>
                <th className="py-2.5 px-3 text-right">
                  vs {maMode}-{MA_CONFIG.slowPeriod}
                </th>
                <th className="py-2.5 px-3 text-right">
                  {MA_CONFIG.slopeLookbackDays}D Slope
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right">Crossover &amp; Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {universeRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No tickers match the active filter.
                  </td>
                </tr>
              ) : (
                universeRows.map((row) => {
                  return (
                    <tr
                      key={row.ticker}
                      onClick={() => onSelectTicker(row.ticker)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 pl-5 pr-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 group-hover:text-blue-700">
                          {row.ticker}
                        </div>
                        <div className="text-[11px] text-slate-500 max-w-[160px] truncate">
                          {row.name}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                        {row.etfs.length === 2 ? '9406 / 9407' : row.etfs[0] || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(row.tech.latestPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <ChangeBadge value={row.tech.dailyChangePct} />
                      </td>
                      <td className="py-1.5 px-3 text-center">
                        <div className="inline-flex justify-center">
                          <Sparkline data={row.tech.sparkline} width={88} height={26} />
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          row.priceVsMa === null
                            ? 'text-slate-400'
                            : row.priceVsMa >= 0
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {formatSignedPct(row.priceVsMa)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          row.slopePct === null
                            ? 'text-slate-400'
                            : row.slopePct >= 0
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {formatSignedPct(row.slopePct)}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <CrossoverBadge signal={row.crossover} />
                          <TrendBadge trend={row.trend} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            Crossover checks {maMode} {MA_CONFIG.fastPeriod} crossing {maMode}{' '}
            {MA_CONFIG.slowPeriod} within the last {MA_CONFIG.crossoverLookbackDays} trading sessions.
          </span>
          <span>Click any row to open price &amp; moving average chart.</span>
        </div>
      </div>
    </section>
  );
}
