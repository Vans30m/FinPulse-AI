// src/utils/marketQuant.ts
//
// Quantitative market & technical analysis computed strictly from real Yahoo
// Finance OHLCV bars and live quotes (never static mock numbers).

import axios from 'axios';
import { yahooFinance } from './yahooClient.js';
import { getAiCache, getStaleAiCache, setAiCache, withInFlightDedup } from './aiCache.js';

export interface ChartCandleQuote {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjClose: number;
  volume: number;
}

export interface YahooChartPayload {
  meta: any;
  quotes: ChartCandleQuote[];
}

export interface DailyBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ComputedTechnicals {
  symbol: string;
  price: number | null;
  rsi: number | null;
  macd: number | null;
  signal: number | null;
  histogram: number | null;
  sma50: number | null;
  sma200: number | null;
  support: number | null;
  resistance: number | null;
  volatility: 'Low' | 'Medium' | 'High';
  risk: 'Low' | 'Medium' | 'High';
  trend: 'Bullish' | 'Bearish' | 'Neutral';
  momentum: 'Strong Momentum' | 'Recovering Momentum' | 'Weak Momentum' | 'Softening Momentum' | 'Neutral Momentum';
  verdict: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
  recommendation: string;
  aiScore: number;
  confidence: number;
  reasons: string[];
  summary: string;
  dataPoints: number;
}

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
];

let yahooDirectCooldownUntil = 0;

function getPeriod1ForRange(range: string): Date {
  const now = new Date();
  const lower = range.toLowerCase();
  if (lower === 'ytd') return new Date(now.getFullYear(), 0, 1);
  if (lower === 'max') return new Date('2000-01-01');

  const match = lower.match(/^(\d+)(d|wk|mo|y)$/);
  if (match) {
    const value = parseInt(match[1], 10);
    const unit = match[2];
    if (unit === 'd') return new Date(now.getTime() - value * 24 * 60 * 60 * 1000);
    if (unit === 'wk') return new Date(now.getTime() - value * 7 * 24 * 60 * 60 * 1000);
    if (unit === 'mo') return new Date(now.setMonth(now.getMonth() - value));
    if (unit === 'y') return new Date(now.setFullYear(now.getFullYear() - value));
  }
  return new Date(now.setFullYear(now.getFullYear() - 1));
}

async function fetchYahooChartDirectFallback(
  symbol: string,
  range: string,
  interval: string
): Promise<YahooChartPayload | null> {
  if (Date.now() < yahooDirectCooldownUntil) return null;

  const hosts = ['query2.finance.yahoo.com', 'query1.finance.yahoo.com'];
  const ua = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];

  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}`;
      const response = await axios.get(url, {
        headers: {
          'User-Agent': ua,
          Accept: 'application/json',
        },
        timeout: 6000,
      });

      const directResult = response.data?.chart?.result?.[0];
      if (!directResult?.timestamp) continue;

      const timestamps: number[] = directResult.timestamp;
      const quote = directResult.indicators?.quote?.[0];
      const adjclose = directResult.indicators?.adjclose?.[0]?.adjclose;
      const quotes: ChartCandleQuote[] = [];

      for (let i = 0; i < timestamps.length; i++) {
        const close = quote?.close?.[i];
        const open = quote?.open?.[i] ?? close;
        if (typeof close !== 'number' || !Number.isFinite(close) || typeof open !== 'number' || !Number.isFinite(open)) {
          continue;
        }
        const high = quote?.high?.[i];
        const low = quote?.low?.[i];
        quotes.push({
          date: new Date(timestamps[i] * 1000).toISOString(),
          open,
          high: typeof high === 'number' && Number.isFinite(high) ? high : Math.max(open, close),
          low: typeof low === 'number' && Number.isFinite(low) ? low : Math.min(open, close),
          close,
          adjClose: typeof adjclose?.[i] === 'number' ? adjclose[i] : close,
          volume: Number(quote?.volume?.[i]) || 0,
        });
      }

      if (quotes.length > 0) {
        return { meta: directResult.meta || {}, quotes };
      }
    } catch (err: any) {
      if (err?.response?.status === 429) {
        yahooDirectCooldownUntil = Date.now() + 90_000;
        break;
      }
    }
  }
  return null;
}

/**
 * Unified Yahoo chart fetcher shared by /api/charts/:symbol and technical/quantitative endpoints.
 * Tries authenticated yahoo-finance2 session first to avoid raw query1 429 blocks,
 * deduplicates concurrent requests via singleflight, and caches to disk + memory.
 */
export async function fetchYahooChart(
  symbol: string,
  range = '1y',
  interval = '1d'
): Promise<YahooChartPayload> {
  const upper = symbol.trim().toUpperCase();
  const cacheKey = `charts:${upper}:${range}:${interval}`;
  const cached = getAiCache<YahooChartPayload>(cacheKey);
  if (cached && cached.quotes?.length > 0) return cached;

  return withInFlightDedup(cacheKey, async () => {
    let payload: YahooChartPayload | null = null;
    const isOneDay = range.toLowerCase() === '1d';

    // 1. Primary: yahoo-finance2 (maintains Yahoo cookie/crumb session)
    try {
      // Look back 4 days for 1d so weekends/holidays still return the latest trading session
      const period1 = isOneDay
        ? new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)
        : getPeriod1ForRange(range);

      const libraryResult = await yahooFinance.chart(upper, {
        period1,
        interval: interval as any,
      });

      if (libraryResult?.quotes?.length) {
        let quotes: ChartCandleQuote[] = libraryResult.quotes
          .filter(
            (q: any) =>
              typeof q?.open === 'number' &&
              Number.isFinite(q.open) &&
              typeof q?.close === 'number' &&
              Number.isFinite(q.close)
          )
          .map((q: any) => ({
            date: q.date instanceof Date ? q.date.toISOString() : new Date(q.date).toISOString(),
            open: q.open,
            high: typeof q.high === 'number' && Number.isFinite(q.high) ? q.high : Math.max(q.open, q.close),
            low: typeof q.low === 'number' && Number.isFinite(q.low) ? q.low : Math.min(q.open, q.close),
            close: q.close,
            adjClose: typeof q.adjClose === 'number' ? q.adjClose : q.close,
            volume: Number(q.volume) || 0,
          }));

        if (isOneDay && quotes.length > 0) {
          const gmtoffsetSec =
            typeof libraryResult.meta?.gmtoffset === 'number' && Number.isFinite(libraryResult.meta.gmtoffset)
              ? libraryResult.meta.gmtoffset
              : 0;
          const lastRawMs = Date.parse(quotes[quotes.length - 1].date);
          const lastLocal = new Date(lastRawMs + gmtoffsetSec * 1000);
          const targetY = lastLocal.getUTCFullYear();
          const targetM = lastLocal.getUTCMonth();
          const targetD = lastLocal.getUTCDate();
          const latestDayQuotes = quotes.filter((q) => {
            const d = new Date(Date.parse(q.date) + gmtoffsetSec * 1000);
            return d.getUTCFullYear() === targetY && d.getUTCMonth() === targetM && d.getUTCDate() === targetD;
          });
          quotes =
            latestDayQuotes.length >= 6
              ? latestDayQuotes
              : quotes.filter((q) => lastRawMs - Date.parse(q.date) <= 24 * 60 * 60 * 1000);
        }

        if (quotes.length > 0) {
          payload = { meta: libraryResult.meta || {}, quotes };
        }
      }
    } catch {
      // Fall through to direct query2/query1 fallback
    }

    // 2. Fallback: direct query2 / query1 HTTP chart (rate-limited with 429 cooldown)
    if (!payload) {
      payload = await fetchYahooChartDirectFallback(upper, range, interval);
    }

    if (payload && payload.quotes.length > 0) {
      const isIntraday = ['1m', '2m', '5m', '15m', '30m', '60m', '1h'].includes(interval.toLowerCase());
      setAiCache(cacheKey, payload, isIntraday ? 2 * 60 * 1000 : 10 * 60 * 1000);
      return payload;
    }

    const stale = getStaleAiCache<YahooChartPayload>(cacheKey);
    if (stale && stale.quotes?.length > 0) {
      return stale;
    }

    return { meta: {}, quotes: [] };
  });
}

export async function fetchDailyBars(symbol: string): Promise<DailyBar[]> {
  const chart = await fetchYahooChart(symbol, '1y', '1d');
  return chart.quotes
    .filter((q) => typeof q.close === 'number' && q.close > 0)
    .map((q) => ({
      date: q.date,
      open: q.open,
      high: q.high,
      low: q.low,
      close: q.close,
      volume: q.volume,
    }));
}

function calcSMA(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const slice = values.slice(values.length - period);
  const sum = slice.reduce((acc, v) => acc + v, 0);
  return sum / period;
}

function calcEMASeries(values: number[], period: number): number[] {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  const out: number[] = new Array(values.length).fill(NaN);
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

/** Standard 14-period Wilder RSI */
function calcWilderRSI(closes: number[], period = 14): number | null {
  if (closes.length <= period) return null;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}

function calcMACD(closes: number[]): { macd: number | null; signal: number | null; histogram: number | null } {
  if (closes.length < 35) return { macd: null, signal: null, histogram: null };
  const ema12 = calcEMASeries(closes, 12);
  const ema26 = calcEMASeries(closes, 26);
  const macdSeries: number[] = [];

  for (let i = 25; i < closes.length; i++) {
    if (Number.isFinite(ema12[i]) && Number.isFinite(ema26[i])) {
      macdSeries.push(ema12[i] - ema26[i]);
    }
  }
  if (macdSeries.length < 9) return { macd: null, signal: null, histogram: null };

  const signalSeries = calcEMASeries(macdSeries, 9);
  const lastMacd = macdSeries[macdSeries.length - 1];
  const lastSignal = signalSeries[signalSeries.length - 1];
  if (!Number.isFinite(lastMacd) || !Number.isFinite(lastSignal)) {
    return { macd: null, signal: null, histogram: null };
  }

  return {
    macd: Number(lastMacd.toFixed(2)),
    signal: Number(lastSignal.toFixed(2)),
    histogram: Number((lastMacd - lastSignal).toFixed(2)),
  };
}

/**
 * Compute authentic technical indicators & verdict strictly from Yahoo historical data.
 */
export async function computeTechnicals(symbol: string): Promise<ComputedTechnicals> {
  const upper = symbol.toUpperCase();
  const cacheKey = `quant:technical:v2:${upper}`;
  const cached = getAiCache<ComputedTechnicals>(cacheKey);
  if (cached) return cached;

  return withInFlightDedup(cacheKey, async () => {
    const bars = await fetchDailyBars(upper);
    const closes = bars.map((b) => b.close);
    const price = closes.length > 0 ? Number(closes[closes.length - 1].toFixed(2)) : null;
    const fmtNum = (n: number) =>
      n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const rsi = calcWilderRSI(closes, 14);
    const { macd, signal, histogram } = calcMACD(closes);
    const sma50Raw = calcSMA(closes, 50);
    const sma200Raw = calcSMA(closes, 200);
    const sma50 = sma50Raw !== null ? Number(sma50Raw.toFixed(2)) : null;
    const sma200 = sma200Raw !== null ? Number(sma200Raw.toFixed(2)) : null;

    const recentBars = bars.slice(-20);
    const support =
      recentBars.length > 0
        ? Number(Math.min(...recentBars.map((b) => b.low)).toFixed(2))
        : null;
    const resistance =
      recentBars.length > 0
        ? Number(Math.max(...recentBars.map((b) => b.high)).toFixed(2))
        : null;

    // Annualized realized volatility from daily returns (up to 60 trading days)
    let volatility: 'Low' | 'Medium' | 'High' = 'Medium';
    let risk: 'Low' | 'Medium' | 'High' = 'Medium';
    if (closes.length >= 21) {
      const sample = closes.slice(-61);
      const rets: number[] = [];
      for (let i = 1; i < sample.length; i++) {
        rets.push((sample[i] - sample[i - 1]) / sample[i - 1]);
      }
      const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
      const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length;
      const annualizedVol = Math.sqrt(variance) * Math.sqrt(252) * 100;
      if (annualizedVol < 20) {
        volatility = 'Low';
        risk = 'Low';
      } else if (annualizedVol > 38) {
        volatility = 'High';
        risk = 'High';
      }
    }

    // Multi-factor quantitative score (0-100)
    let score = 50;
    const reasons: string[] = [];

    if (rsi !== null) {
      if (rsi >= 70) {
        score -= 6;
        reasons.push(`RSI(14) at ${rsi.toFixed(2)} is in overbought territory, signaling pullback risk.`);
      } else if (rsi >= 55) {
        score += 14;
        reasons.push(`RSI(14) at ${rsi.toFixed(2)} reflects sustained bullish momentum.`);
      } else if (rsi >= 45) {
        score += 2;
        reasons.push(`RSI(14) at ${rsi.toFixed(2)} reflects neutral, balanced momentum.`);
      } else if (rsi >= 30) {
        score -= 10;
        reasons.push(`RSI(14) at ${rsi.toFixed(2)} indicates softening momentum and seller control.`);
      } else {
        score -= 4;
        reasons.push(`RSI(14) at ${rsi.toFixed(2)} is oversold, watching for stabilization.`);
      }
    }

    if (macd !== null && signal !== null) {
      if (macd > signal && macd > 0) {
        score += 16;
        reasons.push(`MACD (${fmtNum(macd)}) stands above Signal (${fmtNum(signal)}) in positive territory.`);
      } else if (macd > signal) {
        score += 10;
        reasons.push(`MACD (${fmtNum(macd)}) sits above Signal (${fmtNum(signal)}) while remaining below zero.`);
      } else if (macd < signal && macd < 0) {
        score -= 16;
        reasons.push(`MACD (${fmtNum(macd)}) remains negative below Signal (${fmtNum(signal)}), reinforcing downward pressure.`);
      } else {
        score -= 8;
        reasons.push(`MACD (${fmtNum(macd)}) slipped below Signal (${fmtNum(signal)}), indicating fading upside.`);
      }
    }

    if (price !== null && sma50 !== null) {
      if (price > sma50) {
        score += 10;
        reasons.push(`Price (${fmtNum(price)}) holds above its 50-day SMA (${fmtNum(sma50)}) support.`);
      } else {
        score -= 10;
        reasons.push(`Price (${fmtNum(price)}) trades below its 50-day SMA (${fmtNum(sma50)}), acting as overhead resistance.`);
      }
    }

    if (price !== null && sma200 !== null) {
      if (price > sma200) {
        score += 10;
        reasons.push(`Price holds above its 200-day SMA (${fmtNum(sma200)}), preserving a long-term uptrend.`);
      } else {
        score -= 10;
        reasons.push(`Price remains below its 200-day SMA (${fmtNum(sma200)}), reflecting longer-term weakness.`);
      }
    }

    score = Math.max(0, Math.min(100, Math.round(score)));

    let verdict: ComputedTechnicals['verdict'] = 'HOLD';
    let recommendation = 'Neutral consolidation awaiting clearer direction';
    if (score >= 76) {
      verdict = 'STRONG BUY';
      recommendation = 'Strong multi-timeframe bullish alignment';
    } else if (score >= 60) {
      verdict = 'BUY';
      recommendation = 'Constructive trend above key moving averages';
    } else if (score <= 26) {
      verdict = 'STRONG SELL';
      recommendation = 'Broad technical weakness across momentum & moving averages';
    } else if (score <= 42) {
      verdict = 'SELL';
      recommendation = 'Bearish pressure below key moving averages';
    }

    const trend: ComputedTechnicals['trend'] =
      score >= 60 ? 'Bullish' : score <= 42 ? 'Bearish' : 'Neutral';
    const hasMacdPair = macd !== null && signal !== null;
    let momentum: ComputedTechnicals['momentum'] = 'Neutral Momentum';
    if (score >= 60 && (!hasMacdPair || macd > signal) && (rsi === null || rsi >= 50)) {
      momentum = 'Strong Momentum';
    } else if (score <= 42) {
      momentum =
        hasMacdPair && macd > signal && rsi !== null && rsi >= 48
          ? 'Recovering Momentum'
          : 'Weak Momentum';
    } else if (hasMacdPair && macd > signal && Math.abs(macd - signal) > 0.1) {
      momentum = macd > 0 ? 'Strong Momentum' : 'Recovering Momentum';
    } else if (hasMacdPair && macd < signal && Math.abs(macd - signal) > 0.1) {
      momentum = macd < 0 ? 'Weak Momentum' : 'Softening Momentum';
    }

    const confidence = Math.min(92, Math.max(45, 50 + Math.abs(score - 50) + (bars.length >= 200 ? 8 : 0)));

    if (reasons.length === 0) {
      reasons.push(`Limited historical price bars (${bars.length}) available from Yahoo Finance for ${upper}.`);
    }

    const summary =
      bars.length >= 15
        ? `${upper} carries a ${verdict} reading (${score}/100) from daily OHLCV signals${rsi !== null ? `, with RSI(14) at ${rsi.toFixed(2)}` : ''}${hasMacdPair ? ` and MACD ${fmtNum(macd!)} vs Signal ${fmtNum(signal!)}` : ''}.`
        : `Insufficient historical OHLCV bars (${bars.length}) from Yahoo Finance to compute full technicals for ${upper}.`;

    const computed: ComputedTechnicals = {
      symbol: upper,
      price,
      rsi,
      macd,
      signal,
      histogram,
      sma50,
      sma200,
      support,
      resistance,
      volatility,
      risk,
      trend,
      momentum,
      verdict,
      recommendation,
      aiScore: score,
      confidence,
      reasons,
      summary,
      dataPoints: bars.length,
    };

    if (bars.length > 0) {
      setAiCache(cacheKey, computed, 5 * 60 * 1000); // 5 min
    }
    return computed;
  });
}

export interface LiveQuoteSnapshot {
  symbol: string;
  shortName: string;
  price: number;
  change: number;
  changePercent: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  trailingPE?: number;
  marketCap?: number;
}

export interface LiveMarketTelemetry {
  fetchedAt: string;
  indices: LiveQuoteSnapshot[];
  commodities: LiveQuoteSnapshot[];
  vix: LiveQuoteSnapshot | null;
  sectors: Array<{
    sector: string;
    etf: string;
    changePercent: number;
    score: number;
  }>;
  leaders: LiveQuoteSnapshot[];
}

const SECTOR_ETFS: Array<{ sector: string; etf: string }> = [
  { sector: 'Technology', etf: 'XLK' },
  { sector: 'Healthcare', etf: 'XLV' },
  { sector: 'Financials', etf: 'XLF' },
  { sector: 'Consumer Discretionary', etf: 'XLY' },
  { sector: 'Energy', etf: 'XLE' },
  { sector: 'Industrials', etf: 'XLI' },
  { sector: 'Materials', etf: 'XLB' },
  { sector: 'Consumer Defensive', etf: 'XLP' },
  { sector: 'Utilities', etf: 'XLU' },
  { sector: 'Real Estate', etf: 'XLRE' },
  { sector: 'Communication Services', etf: 'XLC' },
];

const BENCHMARK_SYMBOLS = ['^GSPC', '^IXIC', '^DJI', '^NSEI', '^VIX', 'GC=F', 'CL=F'];
const LEADER_SYMBOLS = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'TSLA', 'JPM', 'AVGO', 'LLY'];

/**
 * Fetch real batch quotes from Yahoo Finance for market-wide AI context and
 * non-mock quantitative fallbacks.
 */
export async function getLiveMarketTelemetry(): Promise<LiveMarketTelemetry | null> {
  const cacheKey = 'quant:market-telemetry';
  const cached = getAiCache<LiveMarketTelemetry>(cacheKey);
  if (cached) return cached;

  return withInFlightDedup(cacheKey, async () => {
    const allSymbols = [
      ...BENCHMARK_SYMBOLS,
      ...SECTOR_ETFS.map((s) => s.etf),
      ...LEADER_SYMBOLS,
    ];

    try {
      const rawQuotes = await yahooFinance.quote(allSymbols);
      const list = Array.isArray(rawQuotes) ? rawQuotes : [rawQuotes];
      const bySymbol = new Map<string, LiveQuoteSnapshot>();

      for (const q of list as any[]) {
        if (!q?.symbol || typeof q.regularMarketPrice !== 'number') continue;
        bySymbol.set(String(q.symbol).toUpperCase(), {
          symbol: String(q.symbol).toUpperCase(),
          shortName: q.shortName || q.longName || String(q.symbol),
          price: Number(q.regularMarketPrice.toFixed(2)),
          change: Number((q.regularMarketChange ?? 0).toFixed(2)),
          changePercent: Number((q.regularMarketChangePercent ?? 0).toFixed(2)),
          fiftyTwoWeekHigh: typeof q.fiftyTwoWeekHigh === 'number' ? q.fiftyTwoWeekHigh : undefined,
          fiftyTwoWeekLow: typeof q.fiftyTwoWeekLow === 'number' ? q.fiftyTwoWeekLow : undefined,
          trailingPE: typeof q.trailingPE === 'number' ? q.trailingPE : undefined,
          marketCap: typeof q.marketCap === 'number' ? q.marketCap : undefined,
        });
      }

      const indices = ['^GSPC', '^IXIC', '^DJI', '^NSEI']
        .map((s) => bySymbol.get(s))
        .filter((x): x is LiveQuoteSnapshot => Boolean(x));
      const commodities = ['GC=F', 'CL=F']
        .map((s) => bySymbol.get(s))
        .filter((x): x is LiveQuoteSnapshot => Boolean(x));
      const vix = bySymbol.get('^VIX') ?? null;

      const sectors = SECTOR_ETFS.map(({ sector, etf }) => {
        const q = bySymbol.get(etf);
        const pct = q?.changePercent ?? 0;
        const score = Math.max(15, Math.min(95, Math.round(55 + pct * 12)));
        return { sector, etf, changePercent: pct, score };
      });

      const leaders = LEADER_SYMBOLS.map((s) => bySymbol.get(s)).filter(
        (x): x is LiveQuoteSnapshot => Boolean(x)
      );

      if (indices.length === 0 && leaders.length === 0) return null;

      const telemetry: LiveMarketTelemetry = {
        fetchedAt: new Date().toISOString(),
        indices,
        commodities,
        vix,
        sectors,
        leaders,
      };
      setAiCache(cacheKey, telemetry, 5 * 60 * 1000); // 5 min
      return telemetry;
    } catch {
      return null;
    }
  });
}

export async function fetchQuotesMap(symbols: string[]): Promise<Record<string, LiveQuoteSnapshot>> {
  const clean = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)));
  if (clean.length === 0) return {};

  try {
    const raw = await yahooFinance.quote(clean);
    const list = Array.isArray(raw) ? raw : [raw];
    const map: Record<string, LiveQuoteSnapshot> = {};
    for (const q of list as any[]) {
      if (!q?.symbol || typeof q.regularMarketPrice !== 'number') continue;
      const sym = String(q.symbol).toUpperCase();
      map[sym] = {
        symbol: sym,
        shortName: q.shortName || q.longName || sym,
        price: Number(q.regularMarketPrice.toFixed(2)),
        change: Number((q.regularMarketChange ?? 0).toFixed(2)),
        changePercent: Number((q.regularMarketChangePercent ?? 0).toFixed(2)),
        fiftyTwoWeekHigh: typeof q.fiftyTwoWeekHigh === 'number' ? q.fiftyTwoWeekHigh : undefined,
        fiftyTwoWeekLow: typeof q.fiftyTwoWeekLow === 'number' ? q.fiftyTwoWeekLow : undefined,
        trailingPE: typeof q.trailingPE === 'number' ? q.trailingPE : undefined,
        marketCap: typeof q.marketCap === 'number' ? q.marketCap : undefined,
      };
    }
    return map;
  } catch {
    return {};
  }
}

