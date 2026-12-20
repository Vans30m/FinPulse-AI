import { Router, Response } from 'express';
import { prisma } from '../prisma.js';
import { protect, type AuthenticatedRequest } from '../utils/auth.js';
import axios from 'axios';
import { yahooFinance } from '../utils/yahooClient.js';

const router = Router();


const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
];

// Memory cache for quotes
interface CachedQuote {
  price: number;
  change: number;         // Absolute price change
  changePercent: number;  // Percentage change (e.g. 0.04 for 0.04%)
  timestamp: number;
}
const quoteCache = new Map<string, CachedQuote>();
const CACHE_TTL_MS = 30 * 1000; // 30 seconds TTL
const FX_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes TTL
const HIST_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes TTL
const HIST_CACHE_MAX_ENTRIES = 250;
let cachedUsdInr: { rate: number; timestamp: number } | null = null;
const historicalQuoteCache = new Map<string, { data: { date: string; close: number }[]; timestamp: number }>();
const inFlightHistRequests = new Map<string, Promise<{ date: string; close: number }[]>>();

function isDomesticHolding(h: { marketId?: string | null; ticker: string }): boolean {
  const upper = h.ticker.toUpperCase();
  return h.marketId === 'domestic' || upper.endsWith('.NS') || upper.endsWith('.BO');
}

function calcMean(arr: number[]): number {
  return arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function calcVariance(arr: number[], m: number): number {
  return arr.length > 1 ? arr.reduce((a, b) => a + Math.pow(b - m, 2), 0) / (arr.length - 1) : 0;
}

function computeSeriesStats(points: { value: number }[]) {
  if (points.length < 2) {
    return { totalReturn: 0, volatility: 0, sharpeRatio: 0, maxDrawdown: 0, dailyReturns: [] as number[] };
  }
  const startVal = points[0].value || 1;
  const endVal = points[points.length - 1].value;
  const totalReturn = ((endVal - startVal) / startVal) * 100;

  const dailyReturns: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1].value || 1;
    dailyReturns.push((points[i].value - prev) / prev);
  }

  const meanR = calcMean(dailyReturns);
  const stdR = Math.sqrt(calcVariance(dailyReturns, meanR));
  const volatility = stdR * Math.sqrt(252) * 100;

  const dailyRf = 0.04 / 252;
  const excess = dailyReturns.map(r => r - dailyRf);
  const meanExcess = calcMean(excess);
  const stdExcess = Math.sqrt(calcVariance(excess, meanExcess));
  const sharpeRatio = stdExcess > 0 ? (meanExcess / stdExcess) * Math.sqrt(252) : 0;

  let peak = -Infinity;
  let maxDrawdown = 0;
  for (const pt of points) {
    if (pt.value > peak) peak = pt.value;
    const dd = ((pt.value - peak) / (peak || 1)) * 100;
    if (dd < maxDrawdown) maxDrawdown = dd;
  }

  return { totalReturn, volatility, sharpeRatio, maxDrawdown, dailyReturns };
}

function normalizeRadarPair(pVal: number, bVal: number, higherIsBetter: boolean): [number, number] {
  const maxAbs = Math.max(Math.abs(pVal), Math.abs(bVal), 1);
  const scoreFor = (val: number) => {
    const ratio = Math.max(-1, Math.min(1, val / maxAbs));
    const raw = higherIsBetter ? 50 + ratio * 42 : 50 + (1 - Math.min(2, Math.abs(val) / maxAbs)) * 42;
    return Math.round(Math.max(12, Math.min(96, raw)));
  };
  return [scoreFor(pVal), scoreFor(bVal)];
}

// Helper to fetch live quotes from Yahoo Finance
async function fetchMultipleQuotes(symbols: string[]): Promise<Record<string, { price: number; change: number; changePercent: number }>> {
  if (symbols.length === 0) return {};
  const results: Record<string, { price: number; change: number; changePercent: number }> = {};
  const cleanSymbols = symbols.map(s => s.trim().toUpperCase());
  const now = Date.now();

  // Find symbols that need to be fetched (missing or expired)
  const symbolsToFetch: string[] = [];
  for (const sym of cleanSymbols) {
    const cached = quoteCache.get(sym);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      results[sym] = { price: cached.price, change: cached.change, changePercent: cached.changePercent };
    } else {
      symbolsToFetch.push(sym);
    }
  }

  if (symbolsToFetch.length === 0) {
    return results;
  }

  // Try fetching using official yahooFinance library first (which handles cookies/headers properly)
  try {
    const quotes = await yahooFinance.quote(symbolsToFetch);
    const quotesArray = Array.isArray(quotes) ? quotes : [quotes];
    for (const q of quotesArray) {
      if (q.symbol) {
        const sym = q.symbol.toUpperCase();
        const price = q.regularMarketPrice ?? 100;
        const change = q.regularMarketChange ?? 0;
        const changePercent = q.regularMarketChangePercent ?? 0;

        results[sym] = { price, change, changePercent };
        quoteCache.set(sym, { price, change, changePercent, timestamp: now });
      }
    }
  } catch (err: any) {
    console.warn(`Library batch quote failed, trying direct axios fetch:`, err.message);

    // Fallback: direct HTTP fetch
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbolsToFetch.join(','))}`;
    try {
      const userAgent = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
      const response = await axios.get(url, {
        headers: {
          'User-Agent': userAgent,
          'Accept': 'application/json, text/plain, */*',
          'Origin': 'https://finance.yahoo.com',
          'Referer': 'https://finance.yahoo.com/',
        },
        timeout: 6000
      });
      const quotes = response.data?.quoteResponse?.result || [];
      for (const q of quotes) {
        if (q.symbol) {
          const sym = q.symbol.toUpperCase();
          const price = q.regularMarketPrice ?? 100;
          const change = q.regularMarketChange ?? 0;
          const changePercent = q.regularMarketChangePercent ?? 0;
          
          results[sym] = { price, change, changePercent };
          quoteCache.set(sym, { price, change, changePercent, timestamp: now });
        }
      }
    } catch (subErr: any) {
      console.warn(`Direct Yahoo multi-quote fetch failed:`, subErr.message);
      // Final fallback: Use previously cached real values if available (even if expired)
      for (const sym of symbolsToFetch) {
        const expiredCache = quoteCache.get(sym);
        if (expiredCache) {
          results[sym] = { price: expiredCache.price, change: expiredCache.change, changePercent: expiredCache.changePercent };
        }
      }
    }
  }

  return results;
}

async function getLiveUsdToInrRate(): Promise<number> {
  const now = Date.now();
  if (cachedUsdInr && now - cachedUsdInr.timestamp < FX_CACHE_TTL_MS) {
    return cachedUsdInr.rate;
  }
  try {
    const quotes = await fetchMultipleQuotes(['USDINR=X']);
    const rate = quotes['USDINR=X']?.price;
    if (typeof rate === 'number' && rate > 10 && !isNaN(rate)) {
      cachedUsdInr = { rate, timestamp: now };
      return rate;
    }
  } catch {
    // Fallback below
  }
  return cachedUsdInr?.rate ?? 83.5;
}


// GET /api/portfolio/holdings
router.get('/portfolio/holdings', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const onlyVirtual = req.query.onlyVirtual === 'true';
    const dbHoldings = onlyVirtual ? [] : await prisma.holding.findMany({
      where: {
        userId,
        OR: [
          { shares: { not: 0 } },
          { bookedPL: { not: 0 } }
        ]
      }
    });

    const virtualTickersQuery = req.query.virtualTickers as string;
    const virtualTickers = virtualTickersQuery
      ? virtualTickersQuery.split(',').filter(Boolean).map((t: string) => t.toUpperCase())
      : [];

    const allTickersToFetch = Array.from(new Set([
      ...dbHoldings.map((h: any) => h.ticker.toUpperCase()),
      ...virtualTickers
    ]));

    const quotes = await fetchMultipleQuotes(allTickersToFetch);

    const holdingsWithQuotes = dbHoldings.map((h: any) => {
      const tickerUpper = h.ticker.toUpperCase();
      const quote = quotes[tickerUpper];
      const positionUnits = Number(h.shares) || 0;
      const absShares = Math.abs(positionUnits);

      const currentPrice = typeof quote?.price === 'number' && !isNaN(quote.price) ? quote.price : h.avgCost;
      const absoluteChange = typeof quote?.change === 'number' && !isNaN(quote.change) ? quote.change : 0;
      const dailyGain = positionUnits * absoluteChange;
      const dailyGainPercent = typeof quote?.changePercent === 'number' && !isNaN(quote.changePercent) ? quote.changePercent : 0;

      const costBasis = absShares * Number(h.avgCost || 0);
      const marketValue = absShares * currentPrice;
      const totalGain = positionUnits < 0 ? costBasis - marketValue : marketValue - costBasis;
      const gainPercent = costBasis > 0 ? (totalGain / costBasis) * 100 : 0;

      return {
        id: h.id,
        ticker: h.ticker,
        name: h.name,
        shares: h.shares,
        avgCost: h.avgCost,
        marketId: h.marketId,
        bookedPL: h.bookedPL || 0,
        currentPrice: isNaN(currentPrice) ? h.avgCost : currentPrice,
        marketValue: isNaN(marketValue) ? 0 : marketValue,
        totalGain: isNaN(totalGain) ? 0 : totalGain,
        gainPercent: isNaN(gainPercent) ? 0 : gainPercent,
        dailyGain: isNaN(dailyGain) ? 0 : dailyGain,
        dailyGainPercent: isNaN(dailyGainPercent) ? 0 : dailyGainPercent
      };
    });

    const sectionIds = ['domestic', 'us', 'crypto', 'metals', 'other'];
    const sections = sectionIds.map(id => {
      return {
        id,
        holdings: holdingsWithQuotes.filter((h: any) => h.marketId === id)
      };
    });

    res.json({ sections, liveQuotes: quotes });
  } catch (error: any) {
    console.error('Fetch holdings failed:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch holdings' });
  }
});

// POST /api/portfolio/holdings
router.post('/portfolio/holdings', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { ticker, name, shares, avgCost, marketId } = req.body;
    if (!ticker || !shares || !avgCost || !marketId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const numShares = parseFloat(shares);
    const numCost = parseFloat(avgCost);

    const existing = await prisma.holding.findFirst({
      where: { userId, ticker: { equals: ticker, mode: 'insensitive' } }
    });

    let result;
    if (existing) {
      const newShares = existing.shares + numShares;
      const newAvgCost = newShares > 0
        ? ((existing.shares * existing.avgCost) + (numShares * numCost)) / newShares
        : 0;

      result = await prisma.holding.update({
        where: { id: existing.id },
        data: {
          shares: newShares,
          avgCost: newAvgCost
        }
      });
    } else {
      result = await prisma.holding.create({
        data: {
          userId,
          ticker: ticker.toUpperCase(),
          name,
          shares: numShares,
          avgCost: numCost,
          marketId
        }
      });
    }

    res.json(result);
  } catch (error: any) {
    console.error('Create holding failed:', error);
    res.status(500).json({ error: error.message || 'Failed to add position' });
  }
});

// POST /api/portfolio/holdings/:id/close
router.post('/portfolio/holdings/:id/close', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const id = req.params.id as string;
    const { sharesToClose, closePrice } = req.body;

    const holding = await prisma.holding.findFirst({
      where: { id, userId }
    });

    if (!holding) {
      return res.status(404).json({ error: 'Position not found' });
    }

    const numSharesToClose = parseFloat(sharesToClose);
    const numClosePrice = parseFloat(closePrice);

    if (numSharesToClose <= 0 || numSharesToClose > holding.shares) {
      return res.status(400).json({ error: 'Invalid number of shares to close' });
    }

    const realizedPL = (numClosePrice - holding.avgCost) * numSharesToClose;
    const remainingShares = holding.shares - numSharesToClose;

    let updatedHolding;
    if (remainingShares <= 0.0001) {
      updatedHolding = await prisma.holding.update({
        where: { id },
        data: {
          shares: 0,
          bookedPL: holding.bookedPL + realizedPL
        }
      });
    } else {
      updatedHolding = await prisma.holding.update({
        where: { id },
        data: {
          shares: remainingShares,
          bookedPL: holding.bookedPL + realizedPL
        }
      });
    }

    res.json(updatedHolding);
  } catch (error: any) {
    console.error('Close holding failed:', error);
    res.status(500).json({ error: error.message || 'Failed to close position' });
  }
});

// DELETE /api/portfolio/holdings/:id
router.delete('/portfolio/holdings/:id', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const id = req.params.id as string;

    await prisma.holding.deleteMany({
      where: { id, userId }
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete holding failed:', error);
    res.status(500).json({ error: error.message || 'Failed to delete holding' });
  }
});

// PATCH /api/portfolio/holdings/:id/reset-booked-pl
router.patch('/portfolio/holdings/:id/reset-booked-pl', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const id = req.params.id as string;

    const holding = await prisma.holding.findFirst({
      where: { id, userId }
    });

    if (!holding) {
      return res.status(404).json({ error: 'Position not found' });
    }

    let updatedHolding;
    if (holding.shares <= 0.0001) {
      await prisma.holding.delete({
        where: { id }
      });
      updatedHolding = { id, shares: 0, bookedPL: 0, deleted: true };
    } else {
      updatedHolding = await prisma.holding.update({
        where: { id },
        data: {
          bookedPL: 0
        }
      });
    }

    res.json(updatedHolding);
  } catch (error: any) {
    console.error('Reset booked P&L failed:', error);
    res.status(500).json({ error: error.message || 'Failed to reset booked P&L' });
  }
});

// GET /api/portfolio/rolling-cagr
router.get('/portfolio/rolling-cagr', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const dbHoldings = await prisma.holding.findMany({
      where: {
        userId,
        shares: { not: 0 }
      }
    });

    if (req.query.timeframe) {
      const timeframe = String(req.query.timeframe); // "1Y", "3Y", "5Y", "10Y", "MAX"
      const now = new Date();
      const count = timeframe === '1Y' ? 12 : timeframe === '3Y' ? 36 : timeframe === '5Y' ? 60 : 120;
      const period1 = new Date(now);
      period1.setMonth(period1.getMonth() - count);
      const historyRange = timeframe === 'MAX' ? '10y' : timeframe.toLowerCase();
      const benchmarkSymbols = {
        nifty50: '^NSEI',
        sp500: '^GSPC',
        nasdaq: '^IXIC',
        gold: 'GC=F',
        bitcoin: 'BTC-USD',
      };

      const [portfolioHistory, niftyHistory, sp500History, nasdaqHistory, goldHistory, bitcoinHistory] = await Promise.all([
        getPortfolioHistory(userId, period1, now),
        getHistoricalQuotes(benchmarkSymbols.nifty50, historyRange),
        getHistoricalQuotes(benchmarkSymbols.sp500, historyRange),
        getHistoricalQuotes(benchmarkSymbols.nasdaq, historyRange),
        getHistoricalQuotes(benchmarkSymbols.gold, historyRange),
        getHistoricalQuotes(benchmarkSymbols.bitcoin, historyRange),
      ]);

      const monthly = {
        portfolio: toMonthlyValues(portfolioHistory),
        nifty50: toMonthlyValues(niftyHistory),
        sp500: toMonthlyValues(sp500History),
        nasdaq: toMonthlyValues(nasdaqHistory),
        gold: toMonthlyValues(goldHistory),
        bitcoin: toMonthlyValues(bitcoinHistory),
      };
      const monthKeys = Array.from(new Set(Object.values(monthly).flatMap((values) => Array.from(values.keys()))))
        .sort()
        .slice(-count);

      const carryForward = (values: Map<string, number>, key: string) => {
        if (values.has(key)) return values.get(key) || 0;
        const previous = Array.from(values.entries()).filter(([month]) => month <= key).pop();
        return previous?.[1] || 0;
      };

      const buildCagrValues = (values: Map<string, number>) => {
        const first = carryForward(values, monthKeys[0]);
        return monthKeys.map((month, index) => {
          const current = carryForward(values, month);
          if (index === 0 || first <= 0 || current <= 0) return 0;
          const years = Math.max(index / 12, 1 / 12);
          return roundMetric((Math.pow(current / first, 1 / years) - 1) * 100);
        });
      };

      const cagr = Object.fromEntries(Object.entries(monthly).map(([key, values]) => [key, buildCagrValues(values)]));
      const monthLabel = (month: string) => {
        const date = new Date(`${month}-01T00:00:00Z`);
        return `${date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })} '${String(date.getUTCFullYear()).slice(2)}`;
      };
      const series = monthKeys.map((month, index) => ({
        period: monthLabel(month),
        portfolio: cagr.portfolio[index],
        nifty50: cagr.nifty50[index],
        sp500: cagr.sp500[index],
        nasdaq: cagr.nasdaq[index],
        gold: cagr.gold[index],
        bitcoin: cagr.bitcoin[index],
      }));
      const makeKpi = (id: string, label: string, values: number[]) => ({
        id,
        label,
        value: values.at(-1) || 0,
        previous: values.at(-2) || 0,
        sparkline: values.slice(-7),
      });
      const kpis = [
        makeKpi('portfolio', 'Portfolio CAGR', cagr.portfolio),
        makeKpi('nifty50', 'Nifty 50 CAGR', cagr.nifty50),
        makeKpi('sp500', 'S&P 500 CAGR', cagr.sp500),
        makeKpi('nasdaq', 'NASDAQ CAGR', cagr.nasdaq),
      ];

      return res.json({ series, kpis });
    }

    const usdToInr = await getLiveUsdToInrRate();
    const toMonthKey = (date: Date) =>
      `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

    const holdingCostUsd = (h: any) => {
      const val = Math.abs(h.shares) * h.avgCost;
      return isDomesticHolding(h) ? val / usdToInr : val;
    };

    const totalInvested = dbHoldings.reduce((sum: number, h: any) => sum + holdingCostUsd(h), 0);

    const tickers = dbHoldings.map((h: any) => h.ticker.toUpperCase());
    const quotes = await fetchMultipleQuotes(tickers);
    const currentValuation = dbHoldings.reduce((sum: number, h: any) => {
      const quote = quotes[h.ticker.toUpperCase()];
      const price = typeof quote?.price === 'number' && !isNaN(quote.price) ? quote.price : h.avgCost;
      const val = Math.abs(h.shares) * price;
      const valUSD = isDomesticHolding(h) ? val / usdToInr : val;
      return sum + valUSD;
    }, 0);

    let portfolioValues: any[] = [];
    const now = new Date();
    const period1 = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1));

    try {
      // Fetch monthly end-of-month close per holding ticker so value and invested step together by createdAt
      const holdingMonthlyMaps = await Promise.all(
        dbHoldings.map(async (h: any) => {
          const createdMonth = toMonthKey(h.createdAt ? new Date(h.createdAt) : now);
          const monthlyClose = new Map<string, number>();
          try {
            const chartRes = await yahooFinance.chart(h.ticker, {
              period1,
              period2: now,
              interval: '1d'
            });
            for (const q of (chartRes.quotes || []) as any[]) {
              const close = Number(q.close ?? q.adjClose ?? 0);
              if (!Number.isFinite(close) || close <= 0) continue;
              const qDate = q.date instanceof Date ? q.date : new Date(q.date);
              monthlyClose.set(toMonthKey(qDate), close);
            }
          } catch {
            // Fall back to avgCost when historical series is unavailable
          }
          return { holding: h, createdMonth, monthlyClose };
        })
      );

      if (holdingMonthlyMaps.length > 0) {
        const currentMonthKey = toMonthKey(now);
        const allWindowMonths: string[] = [];
        for (let i = 11; i >= 0; i--) {
          const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
          allWindowMonths.push(toMonthKey(d));
        }

        const earliestHoldingMonth = holdingMonthlyMaps
          .map(item => item.createdMonth)
          .sort()[0] || currentMonthKey;

        const activeMonths = allWindowMonths.filter(m => m >= earliestHoldingMonth);

        const lastKnownPrice = new Map<string, number>();
        holdingMonthlyMaps.forEach(({ holding }) => {
          lastKnownPrice.set(holding.id, holding.avgCost);
        });

        activeMonths.forEach((mKey, idx) => {
          let monthInvested = 0;
          let monthValue = 0;

          holdingMonthlyMaps.forEach(({ holding, createdMonth, monthlyClose }) => {
            const quoteClose = monthlyClose.get(mKey);
            if (quoteClose && quoteClose > 0) {
              lastKnownPrice.set(holding.id, quoteClose);
            }

            if (createdMonth > mKey) return;

            monthInvested += holdingCostUsd(holding);

            if (idx === activeMonths.length - 1 && mKey === currentMonthKey) {
              const liveQuote = quotes[holding.ticker.toUpperCase()];
              const livePrice =
                typeof liveQuote?.price === 'number' && !isNaN(liveQuote.price)
                  ? liveQuote.price
                  : (lastKnownPrice.get(holding.id) ?? holding.avgCost);
              const rawVal = Math.abs(holding.shares) * livePrice;
              monthValue += isDomesticHolding(holding) ? rawVal / usdToInr : rawVal;
            } else {
              const histPrice = lastKnownPrice.get(holding.id) ?? holding.avgCost;
              const rawVal = Math.abs(holding.shares) * histPrice;
              monthValue += isDomesticHolding(holding) ? rawVal / usdToInr : rawVal;
            }
          });

          portfolioValues.push({
            month: mKey,
            value: Math.round(monthValue * 100) / 100,
            invested: Math.round(monthInvested * 100) / 100,
            profit: Math.round((monthValue - monthInvested) * 100) / 100
          });
        });

        // Ensure at least 2 points when all holdings were added in the current month
        if (portfolioValues.length === 1) {
          const prevMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
          const roundedInvested = Math.round(totalInvested * 100) / 100;
          const roundedVal = Math.round(currentValuation * 100) / 100;
          portfolioValues = [
            {
              month: toMonthKey(prevMonth),
              value: roundedInvested,
              invested: roundedInvested,
              profit: 0
            },
            {
              month: currentMonthKey,
              value: roundedVal,
              invested: roundedInvested,
              profit: Math.round((roundedVal - roundedInvested) * 100) / 100
            }
          ];
        }
      }
    } catch (histErr) {
      console.warn("Could not calculate full daily portfolio history:", histErr);
    }

    if (portfolioValues.length === 0) {
      // FIN-03 FIX: Previously, a hardcoded synthetic market-fluctuation curve
      // was served when real historical data was unavailable — this fabricated
      // data could mislead users about their actual portfolio performance.
      // The correct behaviour is to return an empty array and let the UI render
      // an "Insufficient data" state rather than showing fictional numbers.
      return res.json({ portfolioValues: [], insufficientData: true });
    }

    res.json({ portfolioValues });
  } catch (error: any) {
    console.error('Rolling CAGR failed:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch performance data' });
  }
});

// GET /api/portfolio/analysis
router.get('/portfolio/analysis', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const dbHoldings = await prisma.holding.findMany({
      where: {
        userId,
        shares: { not: 0 }
      }
    });

    const usdToInr = await getLiveUsdToInrRate();
    const totalInvested = dbHoldings.reduce((sum: number, h: any) => {
      const val = Math.abs(h.shares) * h.avgCost;
      const valUSD = isDomesticHolding(h) ? val / usdToInr : val;
      return sum + valUSD;
    }, 0);
    const tickers = dbHoldings.map((h: any) => h.ticker.toUpperCase());
    const quotes = await fetchMultipleQuotes(tickers);
    const currentValuation = dbHoldings.reduce((sum: number, h: any) => {
      const quote = quotes[h.ticker.toUpperCase()];
      const price = typeof quote?.price === 'number' && !isNaN(quote.price) ? quote.price : h.avgCost;
      const val = Math.abs(h.shares) * price;
      const valUSD = isDomesticHolding(h) ? val / usdToInr : val;
      return sum + valUSD;
    }, 0);

    const portfolioReturn = totalInvested > 0 ? ((currentValuation - totalInvested) / totalInvested) * 100 : 0.0;

    const benchmarks = [
      { name: 'S&P 500', return: 12.4 },
      { name: 'Nifty 50', return: 14.8 },
      { name: 'Nasdaq 100', return: 18.2 }
    ];

    const benchmarkRows = benchmarks.map(b => {
      const difference = portfolioReturn - b.return;
      return {
        index: b.name,
        benchmarkReturn: b.return,
        portfolioReturn: portfolioReturn,
        difference: difference,
        outperform: difference >= 0
      };
    });

    const forecast = [
      { horizon: '1 Month', expectedReturn: 1.2, bias: 'Slightly Bullish', confidence: 78 },
      { horizon: '3 Months', expectedReturn: 3.8, bias: 'Bullish', confidence: 72 },
      { horizon: '1 Year', expectedReturn: 15.5, bias: 'Strong Bullish', confidence: 64 }
    ];

    const topContributors = dbHoldings.slice(0, 3).map((h: any) => `${h.ticker} (+${((quotes[h.ticker.toUpperCase()]?.changePercent || 0)).toFixed(2)}%)`);
    if (topContributors.length === 0) topContributors.push('None');

    const missedOpportunities = ['NVDA', 'RELIANCE.NS', 'BTC-USD'];
    const weaknesses = ['Inflation headwinds', 'Slight over-concentration in top holding'];

    res.json({
      benchmarkRows,
      forecast,
      topContributors,
      missedOpportunities,
      weaknesses
    });
  } catch (error: any) {
    console.error('Fetch analysis failed:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch analysis' });
  }
});

// Helper to fetch historical quotes from Yahoo Finance (with 10m cache + in-flight dedup)
async function getHistoricalQuotes(symbol: string, timeframe: string): Promise<{ date: string; close: number }[]> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const cleanRange = timeframe.toLowerCase().trim();
  const cacheKey = `${cleanSymbol}:${cleanRange}`;
  const now = Date.now();

  const cached = historicalQuoteCache.get(cacheKey);
  if (cached && now - cached.timestamp < HIST_CACHE_TTL_MS) {
    return cached.data;
  }

  const pending = inFlightHistRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const getPeriod1ForRange = (r: string): Date => {
    const cur = new Date();
    if (r === 'ytd') return new Date(cur.getFullYear(), 0, 1);
    if (r === 'all' || r === 'max') {
      cur.setFullYear(cur.getFullYear() - 5);
      return cur;
    }
    const match = r.match(/^(\d+)(d|wk|mo|m|y)$/);
    if (match) {
      const value = parseInt(match[1], 10);
      const unit = match[2];
      if (unit === 'd') return new Date(cur.getTime() - value * 24 * 60 * 60 * 1000);
      if (unit === 'wk') return new Date(cur.getTime() - value * 7 * 24 * 60 * 60 * 1000);
      if (unit === 'mo' || unit === 'm') {
        cur.setMonth(cur.getMonth() - value);
        return cur;
      }
      if (unit === 'y') {
        cur.setFullYear(cur.getFullYear() - value);
        return cur;
      }
    }
    cur.setFullYear(cur.getFullYear() - 1);
    return cur; // Default 1y
  };

  const fetchPromise = (async (): Promise<{ date: string; close: number }[]> => {
    try {
      const res = await yahooFinance.chart(cleanSymbol, {
        period1: getPeriod1ForRange(cleanRange),
        interval: '1d'
      });
      if (res && res.quotes) {
        const parsed = res.quotes
          .filter((q: any) => q && q.date)
          .map((q: any) => {
            const d = q.date instanceof Date ? q.date : new Date(q.date);
            if (isNaN(d.getTime())) return null;
            return {
              date: d.toISOString().slice(0, 10),
              close: q.close ?? q.adjClose ?? 0
            };
          })
          .filter((q: any): q is { date: string; close: number } => Boolean(q) && q.close > 0);
        if (parsed.length > 0) {
          if (historicalQuoteCache.size >= HIST_CACHE_MAX_ENTRIES) {
            const oldestKey = historicalQuoteCache.keys().next().value;
            if (oldestKey) historicalQuoteCache.delete(oldestKey);
          }
          historicalQuoteCache.set(cacheKey, { data: parsed, timestamp: Date.now() });
        }
        return parsed;
      }
    } catch (e: any) {
      console.warn(`Chart fetch failed for ${cleanSymbol}:`, e.message);
      if (cached) return cached.data;
    }
    return [];
  })().finally(() => {
    inFlightHistRequests.delete(cacheKey);
  });

  inFlightHistRequests.set(cacheKey, fetchPromise);
  return fetchPromise;
}

async function getPortfolioHistory(userId: string, period1: Date, period2: Date) {
  const dbHoldings = await prisma.holding.findMany({ where: { userId, shares: { not: 0 } } });
  if (dbHoldings.length === 0) return [];

  // Fetch charts for all holdings
  const histories = await Promise.all(
    dbHoldings.map(async (h) => {
      try {
        const res = await yahooFinance.chart(h.ticker, {
          period1,
          period2,
          interval: '1d'
        });
        const quoteMap = new Map<string, number>();
        for (const q of (res.quotes || []) as any[]) {
          if (!q || !q.date) continue;
          const d = q.date instanceof Date ? q.date : new Date(q.date);
          const close = Number(q.close ?? q.adjClose ?? 0);
          if (!isNaN(d.getTime()) && close > 0) {
            quoteMap.set(d.toISOString().slice(0, 10), close);
          }
        }
        return {
          ticker: h.ticker,
          shares: h.shares,
          avgCost: h.avgCost,
          marketId: h.marketId,
          quoteMap
        };
      } catch {
        return { ticker: h.ticker, shares: h.shares, avgCost: h.avgCost, marketId: h.marketId, quoteMap: new Map<string, number>() };
      }
    })
  );

  const allDates = Array.from(new Set(
    histories.flatMap(h => Array.from(h.quoteMap.keys()))
  )).sort();

  const lastPrices: Record<string, number> = {};
  dbHoldings.forEach(h => {
    lastPrices[h.ticker] = h.avgCost;
  });

  const usdToInr = await getLiveUsdToInrRate();
  const series = allDates.map(date => {
    let portfolioVal = 0;
    histories.forEach(h => {
      const close = h.quoteMap.get(date);
      if (close && close > 0) {
        lastPrices[h.ticker] = close;
      }
      const rawVal = Math.abs(h.shares) * lastPrices[h.ticker];
      const valUSD = isDomesticHolding(h) ? rawVal / usdToInr : rawVal;
      portfolioVal += valUSD;
    });
    return { date, value: portfolioVal };
  });

  return series;
}

function toMonthlyValues(values: { date: string; value?: number; close?: number }[]) {
  const monthly = new Map<string, number>();
  values.forEach((item) => {
    const date = new Date(`${item.date}T00:00:00Z`);
    const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    monthly.set(month, Number(item.value ?? item.close) || 0);
  });
  return monthly;
}

function roundMetric(value: number) {
  return Math.round(value * 100) / 100;
}

// GET /api/portfolio/benchmark-comparison
router.get('/portfolio/benchmark-comparison', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const timeframe = String(req.query.timeframe || '1Y');
    const benchmarkTicker = String(req.query.symbol || '^GSPC');

    const userHoldings = await prisma.holding.findMany({ where: { userId, shares: { not: 0 } } });
    if (userHoldings.length === 0) {
      return res.json({ series: [], stats: {}, constituents: [] });
    }

    let benchmarkHistory = await getHistoricalQuotes(benchmarkTicker, timeframe);
    let holdingsHistories: any[] = [];

    if (benchmarkHistory.length > 0) {
      holdingsHistories = await Promise.all(
        userHoldings.map(async (h) => {
          const quotes = await getHistoricalQuotes(h.ticker, timeframe);
          const quoteMap = new Map(quotes.map((q) => [q.date, q.close]));
          return { ticker: h.ticker, shares: h.shares, avgCost: h.avgCost, marketId: h.marketId, quoteMap };
        })
      );
    }

    let dateValues: { date: string; portfolioVal: number; benchmarkVal: number }[] = [];

    if (benchmarkHistory.length > 0) {
      const usdToInr = await getLiveUsdToInrRate();
      const benchmarkMap = new Map(benchmarkHistory.map(q => [q.date, q.close]));
      const sortedDates = benchmarkHistory.map(q => q.date).sort();
      
      const lastPrices: Record<string, number> = {};
      userHoldings.forEach(h => {
        lastPrices[h.ticker] = h.avgCost;
      });

      for (const date of sortedDates) {
        let portfolioVal = 0;
        holdingsHistories.forEach((h: any) => {
          const close = h.quoteMap.get(date);
          if (close && close > 0) {
            lastPrices[h.ticker] = close;
          }
          const rawVal = Math.abs(h.shares) * lastPrices[h.ticker];
          const valUSD = isDomesticHolding(h) ? rawVal / usdToInr : rawVal;
          portfolioVal += valUSD;
        });
        
        const benchmarkVal = benchmarkMap.get(date) || 0;
        dateValues.push({ date, portfolioVal, benchmarkVal });
      }
    }

    // Do not present simulated returns as portfolio performance when history is unavailable.
    if (dateValues.length === 0) {
      console.warn("Yahoo Finance query returned no data for benchmark comparison.");
      return res.json({ series: [], stats: {}, constituents: [] });
    }

    const startPortfolio = dateValues[0].portfolioVal || 1;
    const startBenchmark = dateValues[0].benchmarkVal || 1;

    const series = dateValues.map(v => {
      const portfolioReturn = ((v.portfolioVal - startPortfolio) / startPortfolio) * 100;
      const benchmarkReturn = ((v.benchmarkVal - startBenchmark) / startBenchmark) * 100;
      return {
        date: v.date,
        portfolioReturn: Math.round(portfolioReturn * 100) / 100,
        benchmarkReturn: Math.round(benchmarkReturn * 100) / 100
      };
    });

    const pStats = computeSeriesStats(dateValues.map(v => ({ value: v.portfolioVal })));
    const bStats = computeSeriesStats(dateValues.map(v => ({ value: v.benchmarkVal })));

    const dailyPortfolioReturns = pStats.dailyReturns;
    const dailyBenchmarkReturns = bStats.dailyReturns;
    const meanP = calcMean(dailyPortfolioReturns);
    const meanB = calcMean(dailyBenchmarkReturns);
    const varP = calcVariance(dailyPortfolioReturns, meanP);
    const varB = calcVariance(dailyBenchmarkReturns, meanB);
    const stdP = Math.sqrt(varP);
    const stdB = Math.sqrt(varB);

    let cov = 0;
    for (let i = 0; i < dailyPortfolioReturns.length; i++) {
      cov += (dailyPortfolioReturns[i] - meanP) * (dailyBenchmarkReturns[i] - meanB);
    }
    cov = dailyPortfolioReturns.length > 1 ? cov / (dailyPortfolioReturns.length - 1) : 0;

    const beta = varB > 0 ? cov / varB : 1.0;
    const correlation = (stdP * stdB) > 0 ? cov / (stdP * stdB) : 1.0;
    const volatility = pStats.volatility;
    const sharpeRatio = pStats.sharpeRatio;
    const maxDrawdown = pStats.maxDrawdown;

    const portfolioReturn = series[series.length - 1]?.portfolioReturn || 0;
    const benchmarkReturn = series[series.length - 1]?.benchmarkReturn || 0;

    const activeReturns = dailyPortfolioReturns.map((r, i) => r - (dailyBenchmarkReturns[i] || 0));
    const meanActive = calcMean(activeReturns);
    const trackingError = Math.sqrt(calcVariance(activeReturns, meanActive)) * Math.sqrt(252) * 100;
    const informationRatio = trackingError > 0 ? (portfolioReturn - benchmarkReturn) / trackingError : 0;
    const alpha = portfolioReturn - beta * benchmarkReturn;

    const stats = {
      alpha: Math.round(alpha * 100) / 100,
      beta: Math.round(beta * 100) / 100,
      correlation: Math.round(correlation * 100) / 100,
      trackingError: Math.round(trackingError * 100) / 100,
      sharpeRatio: Math.round(sharpeRatio * 100) / 100,
      informationRatio: Math.round(informationRatio * 100) / 100,
      maxDrawdown: Math.round(maxDrawdown * 100) / 100,
      volatility: Math.round(volatility * 100) / 100,
      portfolioReturn: Math.round(portfolioReturn * 100) / 100,
      benchmarkReturn: Math.round(benchmarkReturn * 100) / 100
    };

    res.json({
      series,
      stats,
      constituents: []
    });
  } catch (error: any) {
    console.error('Benchmark comparison failed:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch benchmark comparison' });
  }
});

// GET /api/portfolio/benchmarks
router.get('/portfolio/benchmarks', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const end = new Date();
    const start = new Date();
    start.setFullYear(start.getFullYear() - 1);

    const benchmarkSpecs = [
      { name: 'NIFTY 50', symbol: '^NSEI' },
      { name: 'S&P 500', symbol: '^GSPC' },
      { name: 'NASDAQ', symbol: '^IXIC' },
      { name: 'Gold', symbol: 'GC=F' },
      { name: 'Bitcoin', symbol: 'BTC-USD' },
    ];

    const [pHistory, ...benchmarkHistories] = await Promise.all([
      getPortfolioHistory(userId, start, end),
      ...benchmarkSpecs.map(b => getHistoricalQuotes(b.symbol, '1y'))
    ]);

    if (pHistory.length <= 1) {
      return res.json({});
    }

    const pStats = computeSeriesStats(pHistory);
    const pReturn = pStats.totalReturn;
    const pVol = pStats.volatility;
    const pSharpe = pStats.sharpeRatio;
    const pDrawdown = pStats.maxDrawdown;

    const radarData: Record<string, any> = {};

    benchmarkSpecs.forEach((spec, idx) => {
      const history = benchmarkHistories[idx] || [];
      if (history.length <= 1) return;

      const bStats = computeSeriesStats(history.map(q => ({ value: q.close })));
      const b = {
        name: spec.name,
        return: bStats.totalReturn,
        vol: bStats.volatility,
        sharpe: bStats.sharpeRatio,
        drawdown: bStats.maxDrawdown,
      };
      const alphaDiff = pReturn - b.return;

      const [pRetNorm, bRetNorm] = normalizeRadarPair(pReturn, b.return, true);
      const [pVolNorm, bVolNorm] = normalizeRadarPair(pVol, b.vol, false);
      const [pSharpeNorm, bSharpeNorm] = normalizeRadarPair(pSharpe, b.sharpe, true);
      const [pDdNorm, bDdNorm] = normalizeRadarPair(pDrawdown, b.drawdown, true);
      const [pAlphaNorm, bAlphaNorm] = normalizeRadarPair(alphaDiff, 0, true);

      const outperformedMetrics = [
        pReturn > b.return,
        pVol < b.vol,
        pSharpe > b.sharpe,
        pDrawdown > b.drawdown,
        alphaDiff > 0,
      ];
      const outperformCount = outperformedMetrics.filter(Boolean).length;
      const strengths = outperformCount > 0
        ? [
            ...(pReturn > b.return ? [`Annualized returns of ${pReturn.toFixed(2)}% compared to the ${b.name} benchmark of ${b.return.toFixed(2)}%.`] : []),
            ...(pVol < b.vol ? [`Portfolio volatility of ${pVol.toFixed(2)}% is below the ${b.name} benchmark of ${b.vol.toFixed(2)}%.`] : []),
            ...(pSharpe > b.sharpe ? [`Sharpe ratio of ${pSharpe.toFixed(2)} exceeds the ${b.name} benchmark of ${b.sharpe.toFixed(2)}.`] : []),
            ...(pDrawdown > b.drawdown ? [`Maximum drawdown of ${pDrawdown.toFixed(2)}% is better than the ${b.name} benchmark of ${b.drawdown.toFixed(2)}%.`] : []),
            ...(alphaDiff > 0 ? [`Positive alpha of ${alphaDiff.toFixed(2)}% versus the ${b.name} benchmark.`] : []),
          ]
        : [`No outperforming metrics detected against ${b.name}.`];

      const weaknesses: string[] = [];
      if (pReturn <= b.return) weaknesses.push(`Annualized return (${pReturn.toFixed(2)}%) trails ${b.name} (${b.return.toFixed(2)}%).`);
      if (pVol >= b.vol) weaknesses.push(`Portfolio volatility (${pVol.toFixed(2)}%) exceeds ${b.name} (${b.vol.toFixed(2)}%).`);
      if (pSharpe <= b.sharpe) weaknesses.push(`Risk-adjusted Sharpe ratio (${pSharpe.toFixed(2)}) is below ${b.name} (${b.sharpe.toFixed(2)}).`);
      if (pDrawdown <= b.drawdown) weaknesses.push(`Max drawdown (${pDrawdown.toFixed(2)}%) is deeper than ${b.name} (${b.drawdown.toFixed(2)}%).`);
      if (weaknesses.length === 0) weaknesses.push(`Portfolio currently leads ${b.name} across all tracked risk and return metrics.`);

      radarData[b.name] = {
        overallScore: Math.min(98, Math.max(25, Math.round(35 + outperformCount * 12 + (pSharpe > 1 ? 8 : 0)))),
        rating: outperformCount >= 3 ? 'Outperforming' : outperformCount >= 2 ? 'Balanced' : 'Underperforming',
        metrics: [
          { name: 'Annual Return', portfolioValue: pReturn, benchmarkValue: b.return, higherIsBetter: true, portfolioNormalized: pRetNorm, benchmarkNormalized: bRetNorm, portfolioDisplay: `${pReturn.toFixed(2)}%`, benchmarkDisplay: `${b.return.toFixed(2)}%` },
          { name: 'Volatility', portfolioValue: pVol, benchmarkValue: b.vol, higherIsBetter: false, portfolioNormalized: pVolNorm, benchmarkNormalized: bVolNorm, portfolioDisplay: `${pVol.toFixed(2)}%`, benchmarkDisplay: `${b.vol.toFixed(2)}%` },
          { name: 'Sharpe Ratio', portfolioValue: pSharpe, benchmarkValue: b.sharpe, higherIsBetter: true, portfolioNormalized: pSharpeNorm, benchmarkNormalized: bSharpeNorm, portfolioDisplay: pSharpe.toFixed(2), benchmarkDisplay: b.sharpe.toFixed(2) },
          { name: 'Max Drawdown', portfolioValue: pDrawdown, benchmarkValue: b.drawdown, higherIsBetter: true, portfolioNormalized: pDdNorm, benchmarkNormalized: bDdNorm, portfolioDisplay: `${pDrawdown.toFixed(2)}%`, benchmarkDisplay: `${b.drawdown.toFixed(2)}%` },
          { name: 'Alpha', portfolioValue: alphaDiff, benchmarkValue: 0.0, higherIsBetter: true, portfolioNormalized: pAlphaNorm, benchmarkNormalized: bAlphaNorm, portfolioDisplay: `${alphaDiff.toFixed(2)}%`, benchmarkDisplay: '0.00%' }
        ],
        aiInsights: {
          strengths,
          weaknesses,
          recommendations: [
            pVol > b.vol ? `Consider trimming high-beta holdings to bring volatility closer to ${b.name} (${b.vol.toFixed(2)}%).` : `Maintain current risk discipline; volatility remains lower than ${b.name}.`,
            alphaDiff < 0 ? `Review underperforming holdings dragging cumulative return below ${b.name}.` : `Positive active alpha vs ${b.name}; monitor position sizing on top gainers.`
          ]
        }
      };
    });

    res.json(radarData);
  } catch (error: any) {
    console.error('Fetch benchmarks failed:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch benchmarks comparison' });
  }
});

// GET /api/portfolio/virtual
router.get('/portfolio/virtual', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    let balanceRecord = await prisma.virtualBalance.findUnique({
      where: { userId }
    });
    if (!balanceRecord) {
      balanceRecord = await prisma.virtualBalance.create({
        data: { userId, balance: 100000.0 }
      });
    }

    const holdings = await prisma.virtualHolding.findMany({
      where: { userId }
    });

    const transactions = await prisma.virtualTransaction.findMany({
      where: { userId },
      orderBy: { timestamp: 'asc' }
    });

    res.json({
      balance: balanceRecord.balance,
      holdings: holdings.map(h => ({
        id: h.id,
        ticker: h.ticker,
        name: h.name,
        shares: h.shares,
        avgCost: h.avgCost,
        marketId: h.marketId,
        bookedPL: h.bookedPL,
        sl: h.sl,
        tp: h.tp
      })),
      transactions: transactions.map(t => ({
        id: t.id,
        timestamp: t.timestamp.toISOString(),
        type: t.type,
        symbol: t.symbol,
        name: t.name,
        shares: t.shares,
        price: t.price,
        totalValue: t.totalValue
      }))
    });
  } catch (error: any) {
    console.error('Fetch virtual state failed:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch virtual state' });
  }
});

// POST /api/portfolio/virtual/sync
router.post('/portfolio/virtual/sync', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { balance, holdings, transactions } = req.body;

    // Update balance
    await prisma.virtualBalance.upsert({
      where: { userId },
      update: { balance: parseFloat(balance ?? 100000) },
      create: { userId, balance: parseFloat(balance ?? 100000) }
    });

    // Sync holdings
    await prisma.virtualHolding.deleteMany({
      where: { userId }
    });
    if (Array.isArray(holdings) && holdings.length > 0) {
      await prisma.virtualHolding.createMany({
        data: holdings.map((h: any) => ({
          userId,
          ticker: h.ticker.toUpperCase(),
          name: h.name || '',
          shares: parseFloat(h.shares),
          avgCost: parseFloat(h.avgCost),
          marketId: h.marketId || 'other',
          bookedPL: parseFloat(h.bookedPL ?? 0),
          sl: h.sl ? parseFloat(h.sl) : null,
          tp: h.tp ? parseFloat(h.tp) : null
        }))
      });
    }

    // Sync transactions
    await prisma.virtualTransaction.deleteMany({
      where: { userId }
    });
    if (Array.isArray(transactions) && transactions.length > 0) {
      await prisma.virtualTransaction.createMany({
        data: transactions.map((t: any) => ({
          userId,
          type: t.type,
          symbol: t.symbol,
          name: t.name || '',
          shares: parseFloat(t.shares),
          price: parseFloat(t.price),
          totalValue: parseFloat(t.totalValue),
          timestamp: t.timestamp ? new Date(t.timestamp) : new Date()
        }))
      });
    }


    res.json({ success: true });
  } catch (error: any) {
    console.error('Sync virtual state failed:', error);
    res.status(500).json({ error: error.message || 'Failed to sync virtual state' });
  }
});

export default router;
