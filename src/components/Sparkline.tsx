import { useId } from 'react';

interface SparklineProps {
  data: { date: string; price: number }[];
  width?: number;
  height?: number;
  className?: string;
}

export function Sparkline({
  data,
  width = 88,
  height = 28,
  className = '',
}: SparklineProps) {
  const gradId = useId();

  if (!data || data.length < 2) {
    return (
      <span
        className={`inline-flex items-center justify-center text-[11px] font-mono text-slate-400 ${className}`}
        style={{ width, height }}
      >
        —
      </span>
    );
  }

  const values = data.map((d) => d.price);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(Math.abs(min) * 0.01, 0.01);

  const padX = 2;
  const padY = 3;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * plotW;
    const y = padY + plotH - ((v - min) / span) * plotH;
    return [x, y] as const;
  });

  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;

  const first = values[0];
  const last = values[values.length - 1];
  const isUp = last > first;
  const isDown = last < first;

  const stroke = isUp ? '#059669' : isDown ? '#DC2626' : '#64748B';
  const fill = isUp ? '#059669' : isDown ? '#DC2626' : '#64748B';
  const pct = first !== 0 ? ((last - first) / first) * 100 : 0;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible shrink-0 ${className}`}
      role="img"
      aria-label={`Price trend ${pct >= 0 ? 'up' : 'down'} ${Math.abs(pct).toFixed(2)}% over ${data.length} sessions`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity="0.16" />
          <stop offset="100%" stopColor={fill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <title>
        {data[0].date} to {data[data.length - 1].date} ({pct >= 0 ? '+' : ''}
        {pct.toFixed(2)}%)
      </title>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={coords[coords.length - 1][0]}
        cy={coords[coords.length - 1][1]}
        r="2"
        fill={stroke}
      />
    </svg>
  );
}
