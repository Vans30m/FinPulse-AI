import { Router, Response } from 'express';
import { prisma } from '../prisma.js';
import { protect, type AuthenticatedRequest } from '../utils/auth.js';
import { getAiCache, setAiCache, withInFlightDedup } from '../utils/aiCache.js';
import { yahooFinance } from '../utils/yahooClient.js';
import { callUnifiedLLM } from '../utils/llmClient.js';
import { fetchQuotesMap, type LiveQuoteSnapshot } from '../utils/marketQuant.js';



const router = Router();

// Basic ticker format guard — also closes the prompt-injection surface
// since anything that isn't a clean ticker never reaches the LLM prompt.
const SYMBOL_REGEX = /^[A-Z0-9.\-=^&]{1,20}$/i;

function fetchQuoteWithTimeout(symbol: string, timeoutMs = 2500): Promise<any> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    (yahooFinance as any).quote(symbol).finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    }),
  ]);
}

function enrichWatchlistItem(item: any, quote: any) {
  return {
    ...item,
    name: quote?.shortName || quote?.longName || 'Stock Asset',
    price: quote?.regularMarketPrice ?? null,
    change: quote?.regularMarketChange ?? null,
    changePercent: quote?.regularMarketChangePercent ?? null,
    dayLow: quote?.regularMarketDayLow ?? null,
    dayHigh: quote?.regularMarketDayHigh ?? null,
    fiftyTwoWeekLow: quote?.fiftyTwoWeekLow ?? null,
    fiftyTwoWeekHigh: quote?.fiftyTwoWeekHigh ?? null,
    exchange: quote?.exchange ?? 'GLOBAL',
  };
}

// GET /api/watchlists
router.get('/watchlists', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    let watchlists = await prisma.watchlist.findMany({
      where: { userId },
      include: { items: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] } },
      orderBy: { createdAt: 'asc' }
    });

    // If a person has no watchlist, automatically create "Watchlist 1"
    if (watchlists.length === 0) {
      const defaultWatchlist = await prisma.watchlist.create({
        data: {
          userId,
          name: 'Watchlist 1',
        },
        include: { items: true }
      });
      watchlists = [defaultWatchlist];
    }

    // Fetch quotes for all symbols across all watchlists to enrich the items
    const allSymbols = Array.from(new Set(watchlists.flatMap(w => w.items.map(i => i.symbol))));
    let quotesMap: Record<string, any> = {};
    if (allSymbols.length > 0) {
      try {
        const quotes = await (yahooFinance as any).quote(allSymbols);
        const quotesArray = Array.isArray(quotes) ? quotes : [quotes];
        quotesArray.forEach((q: any) => {
          if (q && q.symbol) {
            quotesMap[q.symbol.toUpperCase()] = q;
          }
        });
      } catch (err: any) {
        console.error('Failed to fetch quotes for watchlist items:', err.message);
      }
    }

    // Map watchlists with enriched items
    const enrichedWatchlists = watchlists.map(w => ({
      ...w,
      items: w.items.map(i => enrichWatchlistItem(i, quotesMap[i.symbol.toUpperCase()]))
    }));

    res.json(enrichedWatchlists);
  } catch (error: any) {
    console.error('Failed to fetch watchlists:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/watchlists
router.post('/watchlists', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const rawName = req.body.name;
    if (rawName !== undefined && (typeof rawName !== 'string' || rawName.length > 100)) {
      return res.status(400).json({ error: 'Invalid watchlist name' });
    }

    const rawTags = req.body.tags;
    if (rawTags !== undefined && rawTags !== null && typeof rawTags !== 'string') {
      return res.status(400).json({ error: 'Invalid tags value' });
    }

    // Determine default name if not provided
    const existingCount = await prisma.watchlist.count({
      where: { userId }
    });
    const defaultName = `Watchlist ${existingCount + 1}`;
    const name = (rawName && rawName.trim()) || defaultName;

    const newWatchlist = await prisma.watchlist.create({
      data: {
        userId,
        name,
        isFavorite: req.body.isFavorite === true,
        tags: rawTags || null
      },
      include: { items: true }
    });

    // Clean up only the auto-created empty "Watchlist 1" placeholder if the user creates a custom list
    if (name !== 'Watchlist 1') {
      try {
        const placeholderLists = await prisma.watchlist.findMany({
          where: {
            userId,
            id: { not: newWatchlist.id },
            name: 'Watchlist 1',
          },
          include: { items: true }
        });
        const emptyPlaceholderIds = placeholderLists
          .filter(w => !w.items || w.items.length === 0)
          .map(w => w.id);

        if (emptyPlaceholderIds.length > 0) {
          await prisma.watchlist.deleteMany({
            where: {
              id: { in: emptyPlaceholderIds }
            }
          });
        }
      } catch (err: any) {
        console.error('Failed to clean up empty default watchlist:', err.message);
      }
    }

    res.status(201).json(newWatchlist);
  } catch (error: any) {
    console.error('Failed to create watchlist:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/watchlists/:id
router.patch('/watchlists/:id', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    const id = String(req.params.id);

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const rawName = req.body.name;
    const trimmedName = typeof rawName === 'string' ? rawName.trim() : '';
    if (!trimmedName || trimmedName.length > 100) {
      return res.status(400).json({ error: 'Watchlist name must be between 1 and 100 characters' });
    }

    const watchlist = await prisma.watchlist.findFirst({
      where: { id, userId }
    });

    if (!watchlist) {
      return res.status(404).json({ error: 'Watchlist not found' });
    }

    const updated = await prisma.watchlist.update({
      where: { id },
      data: { name: trimmedName }
    });

    res.json(updated);
  } catch (error: any) {
    console.error('Failed to rename watchlist:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/watchlists/:id
router.delete('/watchlists/:id', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    const id = String(req.params.id);

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const watchlist = await prisma.watchlist.findFirst({
      where: { id, userId }
    });

    if (!watchlist) {
      return res.status(404).json({ error: 'Watchlist not found' });
    }

    await prisma.watchlist.delete({
      where: { id }
    });

    res.json({ message: 'Watchlist deleted successfully' });
  } catch (error: any) {
    console.error('Failed to delete watchlist:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/watchlists/:listId/items
router.post('/watchlists/:listId/items', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    const listId = String(req.params.listId);
    const { symbol, notes } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const cleanSymbol = typeof symbol === 'string' ? symbol.trim().toUpperCase() : '';

    // FIX: reject non-string / malformed symbols instead of only falsy ones.
    // This also prevents junk strings from ever reaching the LLM prompt.
    if (!cleanSymbol || !SYMBOL_REGEX.test(cleanSymbol)) {
      return res.status(400).json({ error: 'Symbol must be a valid ticker (up to 20 chars)' });
    }

    if (notes !== undefined && notes !== null && (typeof notes !== 'string' || notes.length > 500)) {
      return res.status(400).json({ error: 'Notes must be a string under 500 characters' });
    }

    // Verify ownership of the watchlist
    const watchlist = await prisma.watchlist.findFirst({
      where: { id: listId, userId }
    });

    if (!watchlist) {
      return res.status(404).json({ error: 'Watchlist not found' });
    }

    // Upsert or create item to avoid duplicate symbol in same watchlist
    const item = await prisma.watchlistItem.upsert({
      where: {
        watchlistId_symbol: {
          watchlistId: listId,
          symbol: cleanSymbol
        }
      },
      update: {
        notes: notes || undefined,
      },
      create: {
        watchlistId: listId,
        symbol: cleanSymbol,
        notes: notes || null,
        userId: userId,
      }
    });

    let quote: any = null;
    try {
      quote = await fetchQuoteWithTimeout(item.symbol);
    } catch (err: any) {
      console.error('Failed to fetch quote for new watchlist item:', err.message);
    }

    const enrichedItem = enrichWatchlistItem(item, quote);

    res.status(201).json(enrichedItem);
  } catch (error: any) {
    console.error('Failed to add watchlist item:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/watchlists/items/:itemId
router.put('/watchlists/items/:itemId', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    const itemId = String(req.params.itemId);
    const { notes } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (notes !== undefined && notes !== null && (typeof notes !== 'string' || notes.length > 500)) {
      return res.status(400).json({ error: 'Notes must be a string under 500 characters' });
    }

    const item = await prisma.watchlistItem.findUnique({
      where: { id: itemId },
      include: { watchlist: true }
    });

    if (!item || item.watchlist.userId !== userId) {
      return res.status(404).json({ error: 'Watchlist item not found' });
    }

    const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
    const updated = await prisma.watchlistItem.update({
      where: { id: itemId },
      data: {
        notes: trimmedNotes ? trimmedNotes : null,
      }
    });

    res.json(updated);
  } catch (error: any) {
    console.error('Failed to update watchlist item:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/watchlists/items/:itemId
router.delete('/watchlists/items/:itemId', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    const itemId = String(req.params.itemId);

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Find the item and verify ownership of its parent watchlist
    const item = await prisma.watchlistItem.findUnique({
      where: { id: itemId },
      include: { watchlist: true }
    });

    if (!item || item.watchlist.userId !== userId) {
      return res.status(404).json({ error: 'Watchlist item not found' });
    }

    await prisma.watchlistItem.delete({
      where: { id: itemId }
    });

    res.json({ message: 'Watchlist item removed successfully' });
  } catch (error: any) {
    console.error('Failed to remove watchlist item:', error.message);
    res.status(500).json({ error: error.message });
  }
});

function normalizeLLMArray(parsed: any): any[] {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object') {
    if (parsed.symbol && (parsed.score !== undefined || parsed.reason !== undefined)) {
      return [parsed];
    }
    const arrayProp = Object.values(parsed).find((v) => Array.isArray(v));
    if (Array.isArray(arrayProp)) return arrayProp;

    const keys = Object.keys(parsed);
    if (keys.length > 0 && typeof parsed[keys[0]] === 'object' && parsed[keys[0]] !== null) {
      return keys.map(k => ({
        symbol: k,
        score: parsed[k].score ?? 50,
        reason: parsed[k].reason ?? parsed[k].verdict ?? ''
      }));
    }
  }
  throw new Error('LLM response did not contain a recognizable array');
}

function computeQuantitativeRankings(
  symbols: string[],
  quotesMap: Record<string, LiveQuoteSnapshot>
): Array<{ symbol: string; score: number; reason: string }> {
  const ranked: Array<{ symbol: string; score: number; reason: string }> = [];

  for (const rawSym of symbols) {
    const sym = String(rawSym).toUpperCase();
    const q = quotesMap[sym];
    if (!q) continue;

    let score = 55 + q.changePercent * 5;
    let rangeLabel = '';
    if (q.fiftyTwoWeekHigh && q.fiftyTwoWeekLow && q.fiftyTwoWeekHigh > q.fiftyTwoWeekLow) {
      const pos = ((q.price - q.fiftyTwoWeekLow) / (q.fiftyTwoWeekHigh - q.fiftyTwoWeekLow)) * 100;
      score += (pos - 50) * 0.35;
      rangeLabel = pos >= 70 ? ', trading near 52W high' : pos <= 30 ? ', trading near 52W low' : ', mid 52W range';
    }
    if (q.trailingPE && q.trailingPE > 0 && q.trailingPE < 25) {
      score += 5;
    }

    const clamped = Math.max(15, Math.min(96, Math.round(score)));
    const momentumLabel = q.changePercent > 0.75
      ? 'Positive session momentum'
      : q.changePercent < -0.75
        ? 'Soft intraday momentum'
        : 'Steady session action';
    const peLabel = q.trailingPE ? `, P/E ${q.trailingPE.toFixed(1)}` : '';
    ranked.push({
      symbol: sym,
      score: clamped,
      reason: `${momentumLabel}${rangeLabel}${peLabel}.`,
    });
  }

  return ranked.sort((a, b) => b.score - a.score);
}

async function queryLLMForRankings(
  symbols: string[],
  quotesMap: Record<string, LiveQuoteSnapshot>
): Promise<{ source: 'live' | 'fallback'; data: any[]; provider: string }> {
  const quoteLines = symbols.map((s) => {
    const q = quotesMap[s.toUpperCase()];
    return q
      ? `${q.symbol}:price=${q.price},chg=${q.changePercent}%,pe=${q.trailingPE ?? 'N/A'}`
      : s.toUpperCase();
  });

  const rankingPrompt = `Rank these watchlist stocks by live strength and fundamentals:
${quoteLines.join(' | ')}
Return ONLY a valid JSON array of objects: [{"symbol":"TICKER","score":0-100,"reason":"concise <14 words summarizing valuation, trend, or momentum without quoting stock prices or percentages"}]. No markdown.`;

  const llmRes = await callUnifiedLLM(rankingPrompt, {
    maxTokens: 700,
    temperature: 0.2,
    expectArray: true,
    systemPrompt: 'You are a financial analyst. Output ONLY a raw JSON array with no markdown or extra text.',
  });

  if (llmRes.data) {
    try {
      const normalized = normalizeLLMArray(llmRes.data);
      if (normalized.length > 0) {
        return { source: 'live', data: normalized, provider: llmRes.provider };
      }
    } catch {
      // Fall through to quantitative live Yahoo rankings
    }
  }

  const quant = computeQuantitativeRankings(symbols, quotesMap);
  if (quant.length > 0) {
    return { source: 'live', data: quant, provider: 'quantitative' };
  }

  return { source: 'fallback', data: [], provider: 'none' };
}

// GET /api/watchlists/:id/ai-rankings
router.get('/watchlists/:id/ai-rankings', protect, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const watchlistId = String(req.params.id);
    // Verify ownership and fetch symbols
    const watchlist = await prisma.watchlist.findFirst({
      where: { id: watchlistId, userId },
      include: { items: true }
    });
    if (!watchlist) return res.status(404).json({ error: 'Watchlist not found' });
    const symbols = watchlist.items.map((item: any) => item.symbol);
    if (symbols.length === 0) return res.status(200).json({ source: 'live', rankings: [] });

    const refresh = req.query.refresh === 'true';
    const symbolsKey = symbols.slice().sort().join(',');
    const cacheKey = `ai:watchlist-rankings:v2:${watchlistId}:${symbolsKey}`;
    if (!refresh) {
      const cached = getAiCache(cacheKey);
      if (cached) return res.json(cached);
    }

    const responseBody = await withInFlightDedup(cacheKey, async () => {
      const quotesMap = await fetchQuotesMap(symbols);
      const { source, data, provider } = await queryLLMForRankings(symbols, quotesMap);
      const body = { source, rankings: data };
      if (source === 'live') {
        const ttl = provider === 'quantitative' ? 10 * 60 * 1000 : undefined;
        setAiCache(cacheKey, body, ttl);
      }
      return body;
    });

    res.json(responseBody);
  } catch (error: any) {
    console.error('Failed to fetch AI rankings:', error.message);
    res.status(500).json({ error: error.message });
  }
});

export default router;