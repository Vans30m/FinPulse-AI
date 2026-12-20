import { Router, Request, Response } from 'express';
import { prisma } from '../prisma.js';
import { protect, type AuthenticatedRequest } from '../utils/auth.js';
import {
  getAiCache,
  getStaleAiCache,
  setAiCache,
  withInFlightDedup,
} from '../utils/aiCache.js';
import { callUnifiedLLM } from '../utils/llmClient.js';
import {
  computeTechnicals,
  fetchDailyBars,
  fetchQuotesMap,
  getLiveMarketTelemetry,
  type LiveMarketTelemetry,
} from '../utils/marketQuant.js';

const router = Router();

function formatTelemetryCompact(t: LiveMarketTelemetry): string {
  const idx = t.indices
    .map((q) => `${q.symbol}:${q.price}(${q.changePercent >= 0 ? '+' : ''}${q.changePercent}%)`)
    .join(',');
  const sec = t.sectors
    .slice()
    .sort((a, b) => b.changePercent - a.changePercent)
    .map((s) => `${s.sector}=${s.changePercent >= 0 ? '+' : ''}${s.changePercent}%`)
    .join(',');
  const vix = t.vix ? `VIX=${t.vix.price}(${t.vix.changePercent}%)` : '';
  const comm = t.commodities.map((c) => `${c.symbol}:${c.price}(${c.changePercent}%)`).join(',');
  return `Indices[${idx}] ${vix} Commodities[${comm}] Sectors[${sec}]`;
}

function buildQuantitativeBrief(t: LiveMarketTelemetry) {
  const avgIdx =
    t.indices.length > 0
      ? t.indices.reduce((s, q) => s + q.changePercent, 0) / t.indices.length
      : 0;
  const vixPrice = t.vix?.price ?? 18;
  const marketMood = avgIdx >= 0.35 ? 'Bullish' : avgIdx <= -0.35 ? 'Bearish' : 'Neutral';
  const riskLevel = vixPrice >= 24 ? 'High' : vixPrice <= 15 ? 'Low' : 'Medium';
  const confidence = Math.min(90, Math.max(52, Math.round(62 + Math.abs(avgIdx) * 14)));

  const sortedSectors = t.sectors.slice().sort((a, b) => b.changePercent - a.changePercent);
  const topSector = sortedSectors[0];
  const laggingSector = sortedSectors[sortedSectors.length - 1];

  const insights = [
    ...t.indices
      .slice(0, 2)
      .map((q) => `${q.shortName} (${q.symbol}) trading at ${q.price} (${q.changePercent >= 0 ? '+' : ''}${q.changePercent}%).`),
    topSector && laggingSector
      ? `${topSector.sector} leads (${topSector.changePercent >= 0 ? '+' : ''}${topSector.changePercent}%) while ${laggingSector.sector} lags (${laggingSector.changePercent >= 0 ? '+' : ''}${laggingSector.changePercent}%).`
      : `VIX volatility stands at ${vixPrice}.`,
  ];

  const sectorStrength = t.sectors.map((s) => ({
    sector: s.sector,
    score: s.score,
    reason: `${s.etf} ${s.changePercent >= 0 ? 'up' : 'down'} ${Math.abs(s.changePercent).toFixed(2)}% in live session.`,
  }));

  return {
    marketMood,
    confidence,
    riskLevel,
    insights,
    sectorStrength,
    todayRisk: t.vix
      ? `CBOE Volatility Index (^VIX) is at ${t.vix.price} (${t.vix.changePercent >= 0 ? '+' : ''}${t.vix.changePercent}%), indicating ${riskLevel.toLowerCase()} near-term implied swings.`
      : 'Monitor benchmark index breadth and intraday volume.',
    summary: `Global equities show ${marketMood.toLowerCase()} breadth (${avgIdx >= 0 ? '+' : ''}${avgIdx.toFixed(2)}% avg index move) led by ${topSector?.sector || 'large-caps'}.`,
    generatedAt: new Date().toISOString(),
  };
}

function buildQuantitativeDrivers(t: LiveMarketTelemetry) {
  const sortedSectors = t.sectors.slice().sort((a, b) => b.changePercent - a.changePercent);
  const topTwo = sortedSectors.slice(0, 2);
  const bottomTwo = sortedSectors.slice(-2);
  const sp = t.indices.find((i) => i.symbol === '^GSPC') || t.indices[0];
  const nq = t.indices.find((i) => i.symbol === '^IXIC');
  const vix = t.vix;
  const oil = t.commodities.find((c) => c.symbol === 'CL=F');
  const gold = t.commodities.find((c) => c.symbol === 'GC=F');

  const bullishFactors = topTwo.map(
    (s) => `${s.sector} (${s.etf}) gaining ${s.changePercent >= 0 ? '+' : ''}${s.changePercent}%`
  );
  if (nq && nq.changePercent > 0) {
    bullishFactors.push(`Nasdaq advancing ${nq.changePercent}% on growth leadership`);
  }

  const bearishFactors = bottomTwo.map(
    (s) => `${s.sector} (${s.etf}) lagging at ${s.changePercent >= 0 ? '+' : ''}${s.changePercent}%`
  );
  if (vix && vix.price > 20) {
    bearishFactors.push(`Elevated volatility with VIX at ${vix.price}`);
  }

  return {
    question: sp
      ? `Why is ${sp.shortName} ${sp.changePercent >= 0 ? 'up' : 'down'} ${Math.abs(sp.changePercent)}% today?`
      : 'What is driving market sentiment today?',
    analysis: [
      sp
        ? `${sp.shortName} sits at ${sp.price} (${sp.changePercent >= 0 ? '+' : ''}${sp.changePercent}%)${nq ? ` alongside Nasdaq at ${nq.price} (${nq.changePercent >= 0 ? '+' : ''}${nq.changePercent}%)` : ''}.`
        : 'Benchmark equities reflect live cross-sector rotation.',
      `Sector breadth shows ${topTwo[0]?.sector || 'leaders'} outperforming ${bottomTwo[bottomTwo.length - 1]?.sector || 'defensives'}.`,
      gold || oil
        ? `Cross-asset moves: ${gold ? `Gold ${gold.price} (${gold.changePercent >= 0 ? '+' : ''}${gold.changePercent}%)` : ''}${gold && oil ? ', ' : ''}${oil ? `WTI Crude ${oil.price} (${oil.changePercent >= 0 ? '+' : ''}${oil.changePercent}%)` : ''}.`
        : 'Safe-haven and energy flows remain key macro gauges.',
    ],
    macroEvent: {
      title: vix ? `Live Volatility Check (VIX ${vix.price})` : 'Cross-Asset Sector Rotation',
      impact: vix && vix.price >= 24 ? 'High' : vix && vix.price <= 15 ? 'Low' : 'Medium',
      description: vix
        ? `^VIX moved ${vix.changePercent >= 0 ? '+' : ''}${vix.changePercent}% to ${vix.price}, framing institutional hedging demand.`
        : 'Live equity ETF flows reflect ongoing rate and earnings repricing.',
    },
    bullishFactors,
    bearishFactors,
    watchNext: [
      ...t.indices.slice(0, 2).map((i) => `${i.symbol} hold near ${i.price}`),
      vix ? `VIX reaction around ${vix.price}` : 'Treasury & commodity follow-through',
    ],
    summary: sp
      ? `${sp.shortName} (${sp.changePercent >= 0 ? '+' : ''}${sp.changePercent}%) is led by ${topTwo[0]?.sector || 'strong sectors'} while ${bottomTwo[bottomTwo.length - 1]?.sector || 'laggards'} trails.`
      : 'Markets trade on live sector and macro positioning.',
    generatedAt: new Date().toISOString(),
  };
}

function buildQuantitativePulse(t: LiveMarketTelemetry) {
  const avg =
    t.indices.length > 0
      ? t.indices.reduce((s, q) => s + q.changePercent, 0) / t.indices.length
      : 0;
  const sentiment = avg >= 0.35 ? 'Bullish' : avg <= -0.35 ? 'Bearish' : 'Neutral';
  return {
    sentiment,
    summary: t.indices
      .map((i) => `${i.shortName} ${i.changePercent >= 0 ? '+' : ''}${i.changePercent}%`)
      .join(' | '),
    insights: [
      ...t.indices.slice(0, 3).map((i) => `${i.shortName} (${i.symbol}) at ${i.price} (${i.changePercent >= 0 ? '+' : ''}${i.changePercent}%).`),
      ...t.commodities.map((c) => `${c.shortName} at ${c.price} (${c.changePercent >= 0 ? '+' : ''}${c.changePercent}%).`),
    ],
    generatedAt: new Date().toISOString(),
  };
}

async function buildQuantitativeFearGreed(t: LiveMarketTelemetry) {
  const spBars = await fetchDailyBars('^GSPC').catch(() => []);
  const vix = t.vix?.price ?? 18;
  // VIX component: VIX 12 -> ~85 greed, VIX 30 -> ~25 fear
  const vixComponent = Math.max(5, Math.min(95, 110 - vix * 2.6));
  // Momentum component from ^GSPC vs 50d SMA
  let momentumComponent = 50;
  let yesterdayScore = Math.round(vixComponent);
  let lastWeekScore = Math.round(vixComponent);
  let lastMonthScore = Math.round(vixComponent);

  if (spBars.length >= 50) {
    const closes = spBars.map((b) => b.close);
    const cur = closes[closes.length - 1];
    const sma50 = closes.slice(-50).reduce((a, b) => a + b, 0) / 50;
    const distPct = ((cur - sma50) / sma50) * 100;
    momentumComponent = Math.max(10, Math.min(95, 50 + distPct * 8));

    const prev1 = closes[closes.length - 2] ?? cur;
    const prev5 = closes[closes.length - 6] ?? cur;
    const prev21 = closes[closes.length - 22] ?? cur;
    yesterdayScore = Math.round(Math.max(5, Math.min(95, 50 + ((prev1 - sma50) / sma50) * 800 * 0.5 + (vixComponent - 50) * 0.5)));
    lastWeekScore = Math.round(Math.max(5, Math.min(95, 50 + ((prev5 - sma50) / sma50) * 800 * 0.6)));
    lastMonthScore = Math.round(Math.max(5, Math.min(95, 50 + ((prev21 - sma50) / sma50) * 800 * 0.6)));
  }

  const score = Math.round(Math.max(0, Math.min(100, vixComponent * 0.55 + momentumComponent * 0.45)));
  const sentiment =
    score >= 70 ? 'Extreme Greed' : score >= 56 ? 'Greed' : score <= 30 ? 'Extreme Fear' : score <= 44 ? 'Fear' : 'Neutral';

  const topSector = t.sectors.slice().sort((a, b) => b.changePercent - a.changePercent)[0];
  const botSector = t.sectors.slice().sort((a, b) => a.changePercent - b.changePercent)[0];

  return {
    score,
    sentiment,
    description: `Derived from live ^VIX (${vix}) and S&P 500 50-day trend distance, placing sentiment in ${sentiment} territory.`,
    investorTakeaways: [
      `Implied volatility (^VIX) at ${vix} suggests ${vix >= 22 ? 'defensive position sizing and hedges' : 'contained near-term volatility'}.`,
      topSector
        ? `Relative strength favors ${topSector.sector} (${topSector.changePercent >= 0 ? '+' : ''}${topSector.changePercent}%).`
        : 'Focus on quality balance sheets and trend support.',
    ],
    risk: botSector
      ? `Weakness concentrated in ${botSector.sector} (${botSector.changePercent}%).`
      : 'Macro volatility spikes around economic releases.',
    opportunity: topSector
      ? `Constructive momentum in ${topSector.sector} (${topSector.etf}).`
      : 'Accumulating leaders near moving-average support.',
    yesterday: yesterdayScore,
    lastWeek: lastWeekScore,
    lastMonth: lastMonthScore,
    generatedAt: new Date().toISOString(),
  };
}

// GET /api/ai/market-brief
router.get('/market-brief', async (req: Request, res: Response) => {
  const cacheKey = 'ai:market-brief';
  const refresh = req.query.refresh === 'true' || req.query.force === 'true';
  if (!refresh) {
    const cached = getAiCache(cacheKey);
    if (cached) return res.json(cached);
  }

  try {
    const data = await withInFlightDedup(cacheKey, async () => {
      const telemetry = await getLiveMarketTelemetry();
      if (!telemetry) {
        const stale = getStaleAiCache(cacheKey);
        if (stale) return stale;
        return null;
      }

      const quant = buildQuantitativeBrief(telemetry);
      const prompt = `Live Market Data: ${formatTelemetryCompact(telemetry)}
Return raw JSON ONLY (no markdown, no ellipsis). Required keys:
{
  "marketMood": "Bullish" | "Neutral" | "Bearish",
  "confidence": number (0-100),
  "riskLevel": "Low" | "Medium" | "High",
  "insights": [3 concise bullets citing the live numbers],
  "sectorStrength": [all 11 sectors matching: Technology, Healthcare, Financials, Consumer Discretionary, Energy, Industrials, Materials, Consumer Defensive, Utilities, Real Estate, Communication Services, each { "sector": string, "score": number, "reason": string (<12 words) }],
  "todayRisk": string,
  "summary": string
}`;

      const llmRes = await callUnifiedLLM(prompt, { maxTokens: 950, temperature: 0.2 });
      const out = llmRes.data && llmRes.data.marketMood && Array.isArray(llmRes.data.sectorStrength)
        ? { ...quant, ...llmRes.data, generatedAt: new Date().toISOString(), aiSource: llmRes.provider }
        : { ...quant, aiSource: 'quantitative' };

      setAiCache(cacheKey, out, llmRes.data ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000);
      return out;
    });

    if (!data) {
      return res.status(503).json({ error: 'Live market telemetry unavailable to generate market brief.' });
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'Failed to generate market brief' });
  }
});

// GET /api/ai/market-drivers
router.get('/market-drivers', async (req: Request, res: Response) => {
  const cacheKey = 'ai:market-drivers';
  const refresh = req.query.refresh === 'true' || req.query.force === 'true';
  if (!refresh) {
    const cached = getAiCache(cacheKey);
    if (cached) return res.json(cached);
  }

  try {
    const data = await withInFlightDedup(cacheKey, async () => {
      const telemetry = await getLiveMarketTelemetry();
      if (!telemetry) {
        const stale = getStaleAiCache(cacheKey);
        if (stale) return stale;
        return null;
      }

      const quant = buildQuantitativeDrivers(telemetry);
      const prompt = `Live Market Data: ${formatTelemetryCompact(telemetry)}
Return raw JSON ONLY with keys:
{
  "question": string,
  "analysis": [2-3 concise points],
  "macroEvent": { "title": string, "impact": "High" | "Medium" | "Low", "description": string },
  "bullishFactors": [2-3 short strings],
  "bearishFactors": [2-3 short strings],
  "watchNext": [2-3 short strings],
  "summary": string
}`;

      const llmRes = await callUnifiedLLM(prompt, { maxTokens: 600, temperature: 0.25 });
      const out = llmRes.data && llmRes.data.summary && Array.isArray(llmRes.data.analysis)
        ? { ...quant, ...llmRes.data, generatedAt: new Date().toISOString(), aiSource: llmRes.provider }
        : { ...quant, aiSource: 'quantitative' };

      setAiCache(cacheKey, out, llmRes.data ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000);
      return out;
    });

    if (!data) {
      return res.status(503).json({ error: 'Live market telemetry unavailable for market drivers.' });
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'Failed to generate market drivers' });
  }
});

// GET /api/ai/global-market-pulse
router.get('/global-market-pulse', async (req: Request, res: Response) => {
  const cacheKey = 'ai:global-market-pulse';
  const refresh = req.query.refresh === 'true' || req.query.force === 'true';
  if (!refresh) {
    const cached = getAiCache(cacheKey);
    if (cached) return res.json(cached);
  }

  try {
    const data = await withInFlightDedup(cacheKey, async () => {
      const telemetry = await getLiveMarketTelemetry();
      if (!telemetry) {
        const stale = getStaleAiCache(cacheKey);
        if (stale) return stale;
        return null;
      }

      const quant = buildQuantitativePulse(telemetry);
      const prompt = `Live Market Data: ${formatTelemetryCompact(telemetry)}
Return raw JSON ONLY:
{
  "sentiment": "Bullish" | "Neutral" | "Bearish",
  "summary": string (2 concise sentences citing live moves),
  "insights": [3 concise bullets]
}`;

      const llmRes = await callUnifiedLLM(prompt, { maxTokens: 420, temperature: 0.25 });
      const out = llmRes.data && llmRes.data.sentiment && Array.isArray(llmRes.data.insights)
        ? { ...quant, ...llmRes.data, generatedAt: new Date().toISOString(), aiSource: llmRes.provider }
        : { ...quant, aiSource: 'quantitative' };

      setAiCache(cacheKey, out, llmRes.data ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000);
      return out;
    });

    if (!data) {
      return res.status(503).json({ error: 'Live market telemetry unavailable for global pulse.' });
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'Failed to generate global pulse' });
  }
});

// GET /api/ai/fear-greed
router.get('/fear-greed', async (req: Request, res: Response) => {
  const cacheKey = 'ai:fear-greed';
  const refresh = req.query.refresh === 'true' || req.query.force === 'true';
  if (!refresh) {
    const cached = getAiCache(cacheKey);
    if (cached) return res.json(cached);
  }

  try {
    const data = await withInFlightDedup(cacheKey, async () => {
      const telemetry = await getLiveMarketTelemetry();
      if (!telemetry) {
        const stale = getStaleAiCache(cacheKey);
        if (stale) return stale;
        return null;
      }

      const quant = await buildQuantitativeFearGreed(telemetry);
      const prompt = `Live Fear & Greed Quant Context: score=${quant.score} (${quant.sentiment}), VIX=${telemetry.vix?.price ?? 'N/A'}, ${formatTelemetryCompact(telemetry)}.
Return raw JSON ONLY refining the commentary (keep numeric score=${quant.score}, yesterday=${quant.yesterday}, lastWeek=${quant.lastWeek}, lastMonth=${quant.lastMonth}):
{
  "score": ${quant.score},
  "sentiment": "${quant.sentiment}",
  "description": string,
  "investorTakeaways": [string, string],
  "risk": string,
  "opportunity": string,
  "yesterday": ${quant.yesterday},
  "lastWeek": ${quant.lastWeek},
  "lastMonth": ${quant.lastMonth}
}`;

      const llmRes = await callUnifiedLLM(prompt, { maxTokens: 450, temperature: 0.25 });
      const out = llmRes.data && typeof llmRes.data.score === 'number' && llmRes.data.description
        ? {
            ...quant,
            ...llmRes.data,
            score: quant.score,
            yesterday: quant.yesterday,
            lastWeek: quant.lastWeek,
            lastMonth: quant.lastMonth,
            generatedAt: new Date().toISOString(),
            aiSource: llmRes.provider,
          }
        : { ...quant, aiSource: 'quantitative' };

      setAiCache(cacheKey, out, llmRes.data ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000);
      return out;
    });

    if (!data) {
      return res.status(503).json({ error: 'Live market telemetry unavailable for Fear & Greed Index.' });
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'Failed to compute Fear & Greed Index' });
  }
});

// GET /api/ai/score/:symbol
router.get('/score/:symbol', async (req: Request, res: Response) => {
  const symbolParam = req.params.symbol;
  const symbol = Array.isArray(symbolParam) ? symbolParam[0] : symbolParam;
  const upperSymbol = symbol.toUpperCase();
  const cacheKey = `ai:score:v3:${upperSymbol}`;
  const refresh = req.query.refresh === 'true' || req.query.force === 'true';
  if (!refresh) {
    const cached = getAiCache(cacheKey);
    if (cached) return res.json(cached);
  }

  try {
    const data = await withInFlightDedup(cacheKey, async () => {
      const [tech, quotes] = await Promise.all([
        computeTechnicals(upperSymbol),
        fetchQuotesMap([upperSymbol]),
      ]);
      const q = quotes[upperSymbol];
      if (tech.dataPoints === 0 && !q) {
        const stale = getStaleAiCache(cacheKey);
        if (stale) return stale;
        return null;
      }

      const quantBase = {
        symbol: upperSymbol,
        recommendation: tech.verdict,
        confidence: tech.confidence,
        aiScore: tech.aiScore,
        trend: tech.trend,
        momentum: tech.momentum,
        risk: tech.risk,
        volatility: tech.volatility,
        support: tech.support,
        resistance: tech.resistance,
        summary: tech.summary,
        keyPoints: tech.reasons.slice(0, 3),
        generatedAt: new Date().toISOString(),
      };

      const fmtPrice = (v: number | null | undefined) =>
        typeof v === 'number' && Number.isFinite(v)
          ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : 'N/A';

      const formatTextNums = (text: string) =>
        text.replace(/\b(\d{4,})(\.\d+)?\b/g, (match, intPart, decPart = '') => {
          const n = Number(intPart);
          if (!decPart && ((n >= 1900 && n <= 2099) || text.includes(`${intPart}-day`))) {
            return match;
          }
          return `${n.toLocaleString('en-US')}${decPart}`;
        });

      const prompt = `Ticker ${upperSymbol}: price=${fmtPrice(q?.price ?? tech.price)}, changePct=${q?.changePercent ?? 'N/A'}%, PE=${q?.trailingPE ?? 'N/A'}, RSI=${tech.rsi}, MACD=${fmtPrice(tech.macd)}, Signal=${fmtPrice(tech.signal)}, SMA50=${fmtPrice(tech.sma50)}, SMA200=${fmtPrice(tech.sma200)}, Support=${fmtPrice(tech.support)}, Resistance=${fmtPrice(tech.resistance)}, QuantScore=${tech.aiScore}, Trend=${tech.trend}, Momentum=${tech.momentum}, Verdict=${tech.verdict}.
Keep your summary strictly consistent with Trend=${tech.trend}, Momentum=${tech.momentum}, and Verdict=${tech.verdict}, and format all numeric levels >= 1,000 with commas. Return raw JSON ONLY (keep support=${tech.support}, resistance=${tech.resistance}):
{
  "symbol": "${upperSymbol}",
  "recommendation": "${tech.verdict}",
  "confidence": ${tech.confidence},
  "aiScore": ${tech.aiScore},
  "trend": "${tech.trend}",
  "momentum": "${tech.momentum}",
  "risk": "${tech.risk}",
  "volatility": "${tech.volatility}",
  "support": ${tech.support},
  "resistance": ${tech.resistance},
  "summary": string (2 concise data-grounded sentences),
  "keyPoints": [string, string, string]
}`;

      const llmRes = await callUnifiedLLM(prompt, { maxTokens: 380, temperature: 0.2 });
      const out = llmRes.data && llmRes.data.summary && Array.isArray(llmRes.data.keyPoints)
        ? {
            ...quantBase,
            ...llmRes.data,
            symbol: upperSymbol,
            recommendation: tech.verdict,
            trend: tech.trend,
            momentum: tech.momentum,
            aiScore: tech.aiScore,
            support: tech.support,
            resistance: tech.resistance,
            summary: formatTextNums(String(llmRes.data.summary)),
            keyPoints: llmRes.data.keyPoints.map((kp: any) => formatTextNums(String(kp))),
            generatedAt: new Date().toISOString(),
            aiSource: llmRes.provider,
          }
        : { ...quantBase, aiSource: 'quantitative' };

      setAiCache(cacheKey, out, llmRes.data ? 12 * 60 * 60 * 1000 : 10 * 60 * 1000);
      return out;
    });

    if (!data) {
      return res.status(502).json({ error: `Unable to gather live market data for ${upperSymbol}.` });
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || `Failed to score ${upperSymbol}` });
  }
});

// GET /api/ai/pick-of-the-day
router.get('/pick-of-the-day', async (req: Request, res: Response) => {
  const cacheKey = 'ai:pick-of-the-day';
  const refresh = req.query.refresh === 'true' || req.query.force === 'true';
  if (!refresh) {
    const cached = getAiCache(cacheKey);
    if (cached) return res.json(cached);
  }

  try {
    const data = await withInFlightDedup(cacheKey, async () => {
      const telemetry = await getLiveMarketTelemetry();
      if (!telemetry || telemetry.leaders.length === 0) {
        const stale = getStaleAiCache(cacheKey);
        if (stale) return stale;
        return null;
      }

      // Rank live liquid leaders by positive intraday momentum & compute technicals on top candidate
      const rankedCandidates = telemetry.leaders
        .slice()
        .sort((a, b) => b.changePercent - a.changePercent);
      const bestQuote = rankedCandidates[0];
      const tech = await computeTechnicals(bestQuote.symbol);

      const currentPrice = bestQuote.price;
      const stopLoss = tech.support && tech.support < currentPrice
        ? tech.support
        : Number((currentPrice * 0.94).toFixed(2));
      const resistanceTarget = tech.resistance && tech.resistance > currentPrice
        ? Number((tech.resistance * 1.05).toFixed(2))
        : Number((currentPrice * 1.09).toFixed(2));

      const quantPick = {
        symbol: bestQuote.symbol,
        company: bestQuote.shortName,
        recommendation: tech.aiScore >= 50 ? 'BUY' : 'HOLD',
        confidence: tech.confidence,
        aiScore: tech.aiScore,
        currentPrice,
        target: resistanceTarget,
        stopLoss,
        holdingPeriod: '3-6 Months',
        risk: tech.risk,
        summary: `${bestQuote.shortName} (${bestQuote.symbol}) trades at $${currentPrice} (${bestQuote.changePercent >= 0 ? '+' : ''}${bestQuote.changePercent}% today)${tech.rsi ? ` with RSI(14) at ${tech.rsi}` : ''} and 20-day support near $${stopLoss}.`,
        bullishReasons: tech.reasons.slice(0, 3),
        risks: [
          `Immediate downside risk below 20-day support at $${stopLoss}.`,
          bestQuote.trailingPE
            ? `Valuation stands at ${bestQuote.trailingPE.toFixed(1)}x trailing earnings.`
            : 'Broader index volatility could trigger profit-taking.',
        ],
        generatedAt: new Date().toISOString(),
      };

      const candidateSummary = rankedCandidates
        .slice(0, 4)
        .map((c) => `${c.symbol}(${c.shortName}):$${c.price},${c.changePercent >= 0 ? '+' : ''}${c.changePercent}%`)
        .join('; ');

      const prompt = `Pick 1 stock from these LIVE verified candidates: [${candidateSummary}]. Top technicals for ${bestQuote.symbol}: score=${tech.aiScore}, RSI=${tech.rsi}, MACD=${tech.macd}, support=$${stopLoss}.
Return raw JSON ONLY (use exact live currentPrice from the candidates above):
{
  "symbol": string,
  "company": string,
  "recommendation": "BUY" | "HOLD",
  "confidence": number (50-95),
  "aiScore": number (50-95),
  "currentPrice": number,
  "target": number,
  "stopLoss": number,
  "holdingPeriod": "3-6 Months",
  "risk": "Low" | "Medium" | "High",
  "summary": string,
  "bullishReasons": [string, string, string],
  "risks": [string, string]
}`;

      const llmRes = await callUnifiedLLM(prompt, { maxTokens: 520, temperature: 0.25 });
      let finalOut: any = { ...quantPick, aiSource: 'quantitative' };

      if (llmRes.data && llmRes.data.symbol && llmRes.data.summary) {
        const pickedSym = String(llmRes.data.symbol).toUpperCase();
        const verifiedQuote = telemetry.leaders.find((l) => l.symbol === pickedSym);
        if (verifiedQuote) {
          finalOut = {
            ...quantPick,
            ...llmRes.data,
            symbol: verifiedQuote.symbol,
            company: verifiedQuote.shortName,
            currentPrice: verifiedQuote.price,
            generatedAt: new Date().toISOString(),
            aiSource: llmRes.provider,
          };
        }
      }

      setAiCache(cacheKey, finalOut, llmRes.data ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000);
      return finalOut;
    });

    if (!data) {
      return res.status(503).json({ error: 'Live market quotes unavailable for Pick of the Day.' });
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message || 'Failed to generate Pick of the Day' });
  }
});

// GET /api/ai/portfolio-advisor
router.get('/portfolio-advisor', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  const holdings = await prisma.holding.findMany({
    where: { userId, shares: { not: 0 } },
    orderBy: { updatedAt: 'desc' },
    select: {
      ticker: true,
      name: true,
      shares: true,
      avgCost: true,
      marketId: true,
      bookedPL: true,
      updatedAt: true,
    },
  });

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { currency: true, baseCurrency: true },
  });
  const accountCurrency = account?.currency || account?.baseCurrency || 'USD';
  const holdingsVersion = holdings[0]?.updatedAt?.getTime() || 0;
  const cacheKey = `ai:portfolio-advisor:v2:${userId}:${accountCurrency}:${holdings.length}:${holdingsVersion}`;

  const cached = getAiCache(cacheKey);
  if (cached) return res.json(cached);

  const result = await withInFlightDedup(cacheKey, async () => {
    const quotesMap = await fetchQuotesMap(holdings.map((h) => h.ticker.toUpperCase()));
    const portfolioSnapshot = holdings.map((holding) => {
      const sym = holding.ticker.toUpperCase();
      const shares = Math.abs(Number(holding.shares) || 0);
      const avgCost = Number(holding.avgCost) || 0;
      const currentPrice = quotesMap[sym]?.price ?? null;
      const positionValue = currentPrice ? shares * currentPrice : shares * avgCost;
      const unrealizedPct =
        currentPrice && avgCost > 0
          ? Number((((currentPrice - avgCost) / avgCost) * 100).toFixed(2))
          : 0;
      return {
        ticker: holding.ticker,
        name: holding.name,
        shares,
        averageCost: avgCost,
        currentPrice,
        positionValue: Number(positionValue.toFixed(2)),
        unrealizedPct,
        quoteCurrency: holding.marketId === 'domestic' ? 'INR' : 'USD',
        market: holding.marketId,
        bookedProfitLoss: Number(holding.bookedPL) || 0,
      };
    });

    const totalVal = portfolioSnapshot.reduce((s, h) => s + h.positionValue, 0);
    const sortedByWeight = portfolioSnapshot
      .slice()
      .sort((a, b) => b.positionValue - a.positionValue);
    const topHolding = sortedByWeight[0];
    const topWeightPct = totalVal > 0 && topHolding ? (topHolding.positionValue / totalVal) * 100 : 0;

    // Quantitative portfolio assessment derived purely from user's real holdings & live quotes
    const holdingCount = portfolioSnapshot.length;
    const divScore = holdingCount === 0 ? 0 : Math.min(95, Math.max(25, Math.round(35 + holdingCount * 8 - Math.max(0, topWeightPct - 30) * 0.8)));
    const riskScore = holdingCount === 0 ? 0 : Math.min(90, Math.max(20, Math.round(30 + topWeightPct * 0.7)));
    const healthScore = holdingCount === 0 ? 0 : Math.round((divScore + (100 - riskScore) * 0.5 + 30) / 1.5);
    const healthGrade =
      healthScore >= 85 ? 'A' : healthScore >= 75 ? 'A-' : healthScore >= 65 ? 'B+' : healthScore >= 55 ? 'B' : 'C';

    const verifiedOpportunityHolding =
      portfolioSnapshot.find((h) => h.currentPrice && h.currentPrice > 0) || null;
    const bestOppFallback = verifiedOpportunityHolding && verifiedOpportunityHolding.currentPrice
      ? {
          symbol: verifiedOpportunityHolding.ticker.toUpperCase(),
          company: verifiedOpportunityHolding.name,
          recommendation: verifiedOpportunityHolding.unrealizedPct < 0 ? 'BUY' : 'HOLD',
          currentPrice: verifiedOpportunityHolding.currentPrice,
          targetPrice: Number((verifiedOpportunityHolding.currentPrice * 1.1).toFixed(2)),
          expectedUpside: 10,
          confidence: 70,
          currency: verifiedOpportunityHolding.quoteCurrency,
          reason: `Verified live quote at ${verifiedOpportunityHolding.quoteCurrency} ${verifiedOpportunityHolding.currentPrice} within your active holdings.`,
        }
      : {
          symbol: 'N/A',
          company: 'No verified opportunity',
          recommendation: 'HOLD',
          currentPrice: 0,
          targetPrice: 0,
          expectedUpside: 0,
          confidence: 0,
          reason: 'Add holdings with live market quotes to evaluate opportunities.',
        };

    const quantAdvisor = {
      healthScore,
      healthGrade,
      diversification: {
        score: divScore,
        status: divScore >= 75 ? 'Well Diversified' : divScore >= 50 ? 'Moderately Concentrated' : 'Concentrated',
        sectorExposure: portfolioSnapshot
          .slice(0, 4)
          .map((h) => `${h.ticker} (${totalVal > 0 ? ((h.positionValue / totalVal) * 100).toFixed(1) : '0'}%)`)
          .join(', ') || 'No active positions',
        suggestedAllocation: topWeightPct > 35 && topHolding
          ? `Reduce concentration in ${topHolding.ticker} (${topWeightPct.toFixed(1)}% weight)`
          : 'Maintain balanced position sizing across holdings',
        confidence: holdingCount > 0 ? 78 : 0,
        reason: holdingCount > 0
          ? `${holdingCount} active position(s) evaluated across live market quotes; largest position is ${topHolding?.ticker} at ${topWeightPct.toFixed(1)}%.`
          : 'Portfolio currently holds zero open positions.',
      },
      riskAnalysis: {
        score: riskScore,
        risk: riskScore >= 65 ? 'High' : riskScore <= 35 ? 'Low' : 'Medium',
        confidence: holdingCount > 0 ? 78 : 0,
        suggestedAction: topWeightPct > 35 && topHolding
          ? `Cap single-name exposure on ${topHolding.ticker} below 25-30%`
          : 'Monitor position sizing against drawdowns',
        reason: `Largest holding weight is ${topWeightPct.toFixed(1)}% across ${holdingCount} position(s).`,
      },
      bestOpportunity: bestOppFallback,
      portfolioHealth: {
        outlook: portfolioSnapshot.filter((h) => h.unrealizedPct >= 0).length >= portfolioSnapshot.length / 2 ? 'Bullish' : 'Neutral',
        strengths: holdingCount > 0
          ? [
              `Active exposure across ${holdingCount} tracked position(s).`,
              topHolding ? `Core anchor holding in ${topHolding.ticker}.` : 'Active portfolio tracking.',
            ]
          : ['No open risk exposure currently held.'],
        weaknesses: topWeightPct > 35 && topHolding
          ? [`High single-stock concentration in ${topHolding.ticker} (${topWeightPct.toFixed(1)}%).`]
          : ['Limited position count increases idiosyncratic variance.'],
        risks: ['Single-equity concentration and broad benchmark beta sensitivity.'],
        recommendations: topHolding
          ? [`Review target sizing for ${topHolding.ticker} and monitor overweight concentration.`]
          : ['Initiate diversified core positions aligned with your currency base.'],
      },
      generatedAt: new Date().toISOString(),
    };

    if (holdingCount === 0) {
      return { ...quantAdvisor, personalized: false, aiSource: 'quantitative' };
    }

    const prompt = `Analyze this REAL user portfolio (${accountCurrency}):
${JSON.stringify(portfolioSnapshot.slice(0, 15))}
Return raw JSON ONLY matching:
{
  "healthScore": number (0-100),
  "healthGrade": string,
  "diversification": { "score": number, "status": string, "sectorExposure": string, "suggestedAllocation": string, "confidence": number, "reason": string },
  "riskAnalysis": { "score": number, "risk": "Low"|"Medium"|"High", "confidence": number, "suggestedAction": string, "reason": string },
  "bestOpportunity": { "symbol": string, "company": string, "recommendation": string, "currentPrice": number, "targetPrice": number, "expectedUpside": number, "confidence": number, "reason": string },
  "portfolioHealth": { "outlook": "Bullish"|"Bearish"|"Neutral", "strengths": string[], "weaknesses": string[], "risks": string[], "recommendations": string[] }
}
Rules: Choose bestOpportunity ONLY from supplied tickers. Use supplied currentPrice and quoteCurrency. Never invent positions or prices.`;

    // Routes through unified Groq-primary -> Gemini -> Ollama gateway
    const llmRes = await callUnifiedLLM(prompt, { maxTokens: 900, temperature: 0.2 });
    const result: any = llmRes.data && llmRes.data.healthScore !== undefined
      ? { ...quantAdvisor, ...llmRes.data, aiSource: llmRes.provider }
      : { ...quantAdvisor, aiSource: 'quantitative' };

    delete result.rebalanceSuggestions;
    result.generatedAt = new Date().toISOString();
    result.personalized = holdingCount > 0;

    // Validate bestOpportunity strictly against verified live quotes
    const opportunity = result.bestOpportunity;
    const opportunitySymbol = String(opportunity?.symbol || '').trim().toUpperCase();
    const verifiedCurrentPrice = quotesMap[opportunitySymbol]?.price;
    const targetPrice = Number(opportunity?.targetPrice);
    if (!opportunity || !verifiedCurrentPrice || !Number.isFinite(targetPrice) || targetPrice <= 0) {
      result.bestOpportunity = bestOppFallback;
    } else {
      result.bestOpportunity.symbol = opportunitySymbol;
      result.bestOpportunity.currentPrice = verifiedCurrentPrice;
      result.bestOpportunity.currency =
        portfolioSnapshot.find((h) => h.ticker.toUpperCase() === opportunitySymbol)?.quoteCurrency || 'USD';
      result.bestOpportunity.expectedUpside = Number(
        (((targetPrice - verifiedCurrentPrice) / verifiedCurrentPrice) * 100).toFixed(2)
      );
    }

    if (result.aiSource !== 'quantitative') {
      setAiCache(cacheKey, result, 12 * 60 * 60 * 1000);
    } else {
      setAiCache(cacheKey, result, 10 * 60 * 1000);
    }
    return result;
  });

    return res.json(result);
  } catch (err: any) {
    console.error('Portfolio advisor error:', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to evaluate portfolio advisor' });
  }
});

export default router;
