import { ArrowDownRight, ArrowUpRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { CrossoverSignal, TrendSlope } from '../types';
import { formatSignedPct } from '../utils/formatters';

export function ChangeBadge({
  value,
  decimals = 2,
  size = 'sm',
}: {
  value: number | null | undefined;
  decimals?: number;
  size?: 'sm' | 'md';
}) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="font-mono text-xs text-slate-400 tabular-nums">—</span>;
  }

  const isPos = value > 0;
  const isNeg = value < 0;
  const colorClass = isPos
    ? 'text-emerald-700 bg-emerald-50 border-emerald-200/80'
    : isNeg
      ? 'text-red-700 bg-red-50 border-red-200/80'
      : 'text-slate-600 bg-slate-100 border-slate-200';

  const pad = size === 'md' ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-0.5 font-mono font-medium tabular-nums border rounded whitespace-nowrap shrink-0 ${pad} ${colorClass}`}
    >
      {isPos && <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {isNeg && <ArrowDownRight className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {!isPos && !isNeg && <Minus className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {formatSignedPct(value, decimals)}
    </span>
  );
}

export function CrossoverBadge({
  signal,
  title,
}: {
  signal: CrossoverSignal;
  title?: string;
}) {
  const styles =
    signal === 'Bullish Cross'
      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
      : signal === 'Bearish Cross'
        ? 'text-red-800 bg-red-50 border-red-200'
        : 'text-slate-600 bg-slate-100/80 border-slate-200';

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium border rounded whitespace-nowrap shrink-0 ${styles}`}
    >
      {signal === 'Bullish Cross' && <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {signal === 'Bearish Cross' && <TrendingDown className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {signal === 'Neutral' && <Minus className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {signal}
    </span>
  );
}

export function TrendBadge({
  trend,
  title,
}: {
  trend: TrendSlope;
  title?: string;
}) {
  if (trend === 'N/A') {
    return <span className="text-[11px] font-mono text-slate-400">N/A</span>;
  }

  const isUp = trend === 'Uptrend';
  const styles = isUp
    ? 'text-emerald-700 bg-transparent border-emerald-200/90'
    : 'text-red-700 bg-transparent border-red-200/90';

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium border rounded whitespace-nowrap shrink-0 ${styles}`}
    >
      {isUp ? (
        <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <ArrowDownRight className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      {trend}
    </span>
  );
}
