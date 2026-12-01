// src/utils/newsFetcher.ts
//
// Shared news fetcher with disk+memory caching, singleflight deduplication,
// Google News 429 cooldown circuit breaker, and Yahoo Finance news fallback.

import axios from 'axios';
import Parser from 'rss-parser';
import { yahooFinance } from './yahooClient.js';
import { getAiCache, setAiCache, withInFlightDedup } from './aiCache.js';

const parser = new Parser();

let googleNewsCooldownUntil = 0;
const GOOGLE_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes on 429

export interface CompanyNewsItem {
  uuid: string;
  title: string;
  link: string;
  publisher: string;
  providerPublishTime: number;
}

export interface MarketNewsItem {
  id: string;
  headline: string;
  source: string;
  datetime: number;
  url: string;
  summary: string;
  type: 'google';
}

function parseGoogleNewsTitle(rawTitle: string) {
  let headline = rawTitle || '';
  let source = 'Google News';
  const lastDashIndex = headline.lastIndexOf(' - ');
  if (lastDashIndex !== -1) {
    source = headline.substring(lastDashIndex + 3).trim();
    headline = headline.substring(0, lastDashIndex).trim();
  }
  return { headline, source };
}

async function fetchYahooSearchNews(query: string, count = 10): Promise<CompanyNewsItem[]> {
  try {
    const res = await yahooFinance.search(query, { newsCount: count, quotesCount: 0 });
    const items = Array.isArray((res as any)?.news) ? (res as any).news : [];
    return items.slice(0, count).map((n: any, idx: number) => ({
      uuid: n.uuid || `yahoo-news-${query}-${idx}`,
      title: n.title || '',
      link: n.link || '',
      publisher: n.publisher || 'Yahoo Finance',
      providerPublishTime:
        typeof n.providerPublishTime === 'number'
          ? n.providerPublishTime > 1e12
            ? n.providerPublishTime
            : n.providerPublishTime * 1000
          : n.providerPublishTime instanceof Date
          ? n.providerPublishTime.getTime()
          : Date.now(),
    }));
  } catch {
    return [];
  }
}

export async function fetchCompanyNews(symbol: string): Promise<CompanyNewsItem[]> {
  const upper = symbol.trim().toUpperCase();
  const cacheKey = `news:company:${upper}`;
  const cached = getAiCache<CompanyNewsItem[]>(cacheKey);
  if (cached) return cached;

  return withInFlightDedup(cacheKey, async () => {
    let items: CompanyNewsItem[] = [];

    if (Date.now() >= googleNewsCooldownUntil) {
      try {
        const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(`${upper} stock news`)}&hl=en-US&gl=US&ceid=US:en`;
        const response = await axios.get(feedUrl, {
          timeout: 5000,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
        });
        const feed = await parser.parseString(response.data);
        items = (feed.items || []).slice(0, 10).map((item: any, idx: number) => {
          const { headline, source } = parseGoogleNewsTitle(item.title);
          return {
            uuid: item.guid || `news-${upper}-${idx}`,
            title: headline,
            link: item.link || '',
            publisher: source,
            providerPublishTime: item.pubDate ? Date.parse(item.pubDate) : Date.now(),
          };
        });
      } catch (err: any) {
        if (err?.response?.status === 429 || err?.response?.status === 503) {
          googleNewsCooldownUntil = Date.now() + GOOGLE_COOLDOWN_MS;
        }
        console.warn(`Google News RSS unavailable for ${upper} (${err?.response?.status || err?.message}), using Yahoo Finance news.`);
      }
    }

    if (items.length === 0) {
      items = await fetchYahooSearchNews(upper, 10);
    }

    if (items.length > 0) {
      setAiCache(cacheKey, items, 15 * 60 * 1000); // 15 min
    }
    return items;
  });
}

export async function fetchMarketNews(): Promise<MarketNewsItem[]> {
  const cacheKey = 'news:market:business';
  const cached = getAiCache<MarketNewsItem[]>(cacheKey);
  if (cached) return cached;

  return withInFlightDedup(cacheKey, async () => {
    let items: MarketNewsItem[] = [];

    if (Date.now() >= googleNewsCooldownUntil) {
      try {
        const feedUrl = 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en';
        const response = await axios.get(feedUrl, {
          timeout: 5000,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
        });
        const feed = await parser.parseString(response.data);
        items = (feed.items || []).slice(0, 25).map((item: any, idx: number) => {
          const { headline, source } = parseGoogleNewsTitle(item.title);
          return {
            id: item.guid || `google-news-${idx}`,
            headline,
            source,
            datetime: item.pubDate ? Math.floor(Date.parse(item.pubDate) / 1000) : Math.floor(Date.now() / 1000),
            url: item.link || '',
            summary: item.contentSnippet || item.content || '',
            type: 'google' as const,
          };
        });
      } catch (err: any) {
        if (err?.response?.status === 429 || err?.response?.status === 503) {
          googleNewsCooldownUntil = Date.now() + GOOGLE_COOLDOWN_MS;
        }
        console.warn(`Google Business News RSS unavailable (${err?.response?.status || err?.message}), using Yahoo Finance news.`);
      }
    }

    if (items.length === 0) {
      const yahooItems = await fetchYahooSearchNews('stock market', 20);
      items = yahooItems.map((y) => ({
        id: y.uuid,
        headline: y.title,
        source: y.publisher,
        datetime: Math.floor(y.providerPublishTime / 1000),
        url: y.link,
        summary: '',
        type: 'google' as const,
      }));
    }

    if (items.length > 0) {
      setAiCache(cacheKey, items, 5 * 60 * 1000); // 5 min
    }
    return items;
  });
}

