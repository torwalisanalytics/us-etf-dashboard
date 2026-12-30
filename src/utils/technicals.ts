import { MA_CONFIG } from '../config';
import type { CrossoverSignal, PricePoint, TechnicalSummary, TrendSlope } from '../types';

function computeSMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) {
      sum -= values[i - period];
    }
    if (i >= period - 1) {
      out[i] = sum / period;
    }
  }
  return out;
}

function computeEMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let seedSum = 0;
  for (let i = 0; i < period; i++) {
    seedSum += values[i];
  }
  let prev = seedSum / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function detectCrossover(
  fast: (number | null)[],
  slow: (number | null)[],
  lookbackDays: number
): CrossoverSignal {
  const lastIdx = fast.length - 1;
  if (lastIdx < 1) return 'Neutral';
  const curFast = fast[lastIdx];
  const curSlow = slow[lastIdx];
  if (curFast === null || curSlow === null) return 'Neutral';

  const startIdx = Math.max(1, lastIdx - lookbackDays + 1);
  for (let i = lastIdx; i >= startIdx; i--) {
    const f = fast[i];
    const s = slow[i];
    const fPrev = fast[i - 1];
    const sPrev = slow[i - 1];
    if (f === null || s === null || fPrev === null || sPrev === null) continue;
    const prevDiff = fPrev - sPrev;
    const curDiff = f - s;
    if (prevDiff <= 0 && curDiff > 0 && curFast > curSlow) {
      return 'Bullish Cross';
    }
    if (prevDiff >= 0 && curDiff < 0 && curFast < curSlow) {
      return 'Bearish Cross';
    }
  }
  return 'Neutral';
}

function computeTrendAndSlope(
  prices: number[],
  ma: (number | null)[],
  slopeLookback: number
): { trend: TrendSlope; slopePct: number | null; priceVsMaPct: number | null } {
  const lastIdx = prices.length - 1;
  if (lastIdx < 0) return { trend: 'N/A', slopePct: null, priceVsMaPct: null };
  const latestPrice = prices[lastIdx];
  const latestMa = ma[lastIdx];
  if (latestMa === null || latestMa === 0) {
    return { trend: 'N/A', slopePct: null, priceVsMaPct: null };
  }

  const priceVsMaPct = ((latestPrice - latestMa) / latestMa) * 100;
  const prevIdx = Math.max(0, lastIdx - slopeLookback);
  const priorMa = ma[prevIdx];
  const slopePct =
    priorMa !== null && priorMa !== 0 ? ((latestMa - priorMa) / priorMa) * 100 : null;

  // Combined Price vs MA slope decision
  if (latestPrice >= latestMa && (slopePct === null || slopePct >= -0.05)) {
    return { trend: 'Uptrend', slopePct, priceVsMaPct };
  }
  if (latestPrice < latestMa && (slopePct === null || slopePct <= 0.05)) {
    return { trend: 'Downtrend', slopePct, priceVsMaPct };
  }
  // When price and slope temporarily disagree, use MA slope sign as primary trend
  if (slopePct !== null) {
    return { trend: slopePct >= 0 ? 'Uptrend' : 'Downtrend', slopePct, priceVsMaPct };
  }
  return { trend: latestPrice >= latestMa ? 'Uptrend' : 'Downtrend', slopePct, priceVsMaPct };
}

export function buildTechnicalSummary(
  ticker: string,
  points: PricePoint[],
  sparklineLimit = 24
): TechnicalSummary {
  const valid = points.filter(
    (p): p is PricePoint & { price: number } => p.price !== null && Number.isFinite(p.price) && p.price > 0
  );

  if (valid.length === 0) {
    return {
      ticker,
      latestPrice: null,
      prevPrice: null,
      latestDate: null,
      dailyChangeAbs: null,
      dailyChangePct: null,
      sparkline: [],
      smaFast: null,
      smaSlow: null,
      emaFast: null,
      emaSlow: null,
      smaCrossover: 'Neutral',
      emaCrossover: 'Neutral',
      smaTrend: 'N/A',
      emaTrend: 'N/A',
      smaSlowSlopePct: null,
      emaSlowSlopePct: null,
      priceVsSmaSlowPct: null,
      priceVsEmaSlowPct: null,
      history: [],
      dataPoints: 0,
    };
  }

  const prices = valid.map((p) => p.price);
  const lastIdx = prices.length - 1;
  const latestPrice = prices[lastIdx];
  const prevPrice = lastIdx >= 1 ? prices[lastIdx - 1] : null;
  const dailyChangeAbs = prevPrice !== null ? latestPrice - prevPrice : null;
  const dailyChangePct =
    prevPrice !== null && prevPrice !== 0 ? ((latestPrice - prevPrice) / prevPrice) * 100 : null;

  const smaFastArr = computeSMA(prices, MA_CONFIG.fastPeriod);
  const smaSlowArr = computeSMA(prices, MA_CONFIG.slowPeriod);
  const emaFastArr = computeEMA(prices, MA_CONFIG.fastPeriod);
  const emaSlowArr = computeEMA(prices, MA_CONFIG.slowPeriod);

  const smaCrossover = detectCrossover(smaFastArr, smaSlowArr, MA_CONFIG.crossoverLookbackDays);
  const emaCrossover = detectCrossover(emaFastArr, emaSlowArr, MA_CONFIG.crossoverLookbackDays);

  const smaTrendRes = computeTrendAndSlope(prices, smaSlowArr, MA_CONFIG.slopeLookbackDays);
  const emaTrendRes = computeTrendAndSlope(prices, emaSlowArr, MA_CONFIG.slopeLookbackDays);

  const history = valid.map((p, idx) => ({
    date: p.dateKey,
    price: p.price,
    smaFast: smaFastArr[idx],
    smaSlow: smaSlowArr[idx],
    emaFast: emaFastArr[idx],
    emaSlow: emaSlowArr[idx],
  }));

  const sparkline = valid.slice(-sparklineLimit).map((p) => ({
    date: p.dateKey,
    price: p.price,
  }));

  return {
    ticker,
    latestPrice,
    prevPrice,
    latestDate: valid[lastIdx].dateKey,
    dailyChangeAbs,
    dailyChangePct,
    sparkline,
    smaFast: smaFastArr[lastIdx],
    smaSlow: smaSlowArr[lastIdx],
    emaFast: emaFastArr[lastIdx],
    emaSlow: emaSlowArr[lastIdx],
    smaCrossover,
    emaCrossover,
    smaTrend: smaTrendRes.trend,
    emaTrend: emaTrendRes.trend,
    smaSlowSlopePct: smaTrendRes.slopePct,
    emaSlowSlopePct: emaTrendRes.slopePct,
    priceVsSmaSlowPct: smaTrendRes.priceVsMaPct,
    priceVsEmaSlowPct: emaTrendRes.priceVsMaPct,
    history,
    dataPoints: valid.length,
  };
}
