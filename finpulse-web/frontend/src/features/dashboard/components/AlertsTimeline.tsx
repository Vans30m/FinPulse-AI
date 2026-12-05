import { useState, useEffect } from 'react';
import { Newspaper, Clock, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import API_BASE_URL from "../../../config/api";
import { pageCache } from '../../../utils/cache';

const SMALL_SCREEN_NEWS_LIMIT = 2;

interface LiveNewsItem {
  id: number | string; // Updated to allow string IDs from Google
  headline: string;
  source: string;
  datetime: number;
  url: string;
  summary: string;
  type?: 'finnhub' | 'google';
}
interface AlertsTimelineProps {
  fullPage?: boolean;
  linkToNewsPage?: boolean;
}

export default function AlertsTimeline({
  fullPage = false,
  linkToNewsPage = false,
}: AlertsTimelineProps) {
  const cachedNews = pageCache.get<LiveNewsItem[]>('liveNews');
  const [liveNews, setLiveNews] = useState<LiveNewsItem[]>(cachedNews || []);
  const [isLoading, setIsLoading] = useState(!cachedNews);
  const [isSmallScreen, setIsSmallScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [showAllMobile, setShowAllMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      setIsSmallScreen(window.innerWidth < 1024);
    };
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  const displayedNews =
    isSmallScreen && !showAllMobile
      ? liveNews.slice(0, SMALL_SCREEN_NEWS_LIMIT)
      : liveNews;

  useEffect(() => {
    const fetchAllNews = async () => {
      try {
        setIsLoading(true);

        // Fetch BOTH APIs concurrently for maximum speed
        const [finnhubRes, googleRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/news`).catch(() => null),
          fetch(`${API_BASE_URL}/api/news/google`).catch(() => null)
        ]);

        let combinedNews: LiveNewsItem[] = [];

        // 1. Process Finnhub Data
        if (finnhubRes && finnhubRes.ok) {
          const finnhubData = await finnhubRes.json();
          if (Array.isArray(finnhubData)) {
            // Tag them so we know where they came from
            const taggedFinnhub = finnhubData.map(item => ({ ...item, type: 'finnhub' }));
            combinedNews = [...combinedNews, ...taggedFinnhub];
          }
        }

        // 2. Process Google News RSS Data
        if (googleRes && googleRes.ok) {
          const googleData = await googleRes.json();
          if (Array.isArray(googleData)) {
            combinedNews = [...combinedNews, ...googleData];
          }
        }

        // 3. Deduplicate by URL and normalized headline
        const seenUrls = new Set<string>();
        const seenHeadlines = new Set<string>();
        const uniqueNews = combinedNews.filter((item) => {
          const normUrl = (item.url || '').trim().toLowerCase();
          const normHeadline = (item.headline || '').trim().toLowerCase();
          if (normUrl && seenUrls.has(normUrl)) return false;
          if (normHeadline && seenHeadlines.has(normHeadline)) return false;
          if (normUrl) seenUrls.add(normUrl);
          if (normHeadline) seenHeadlines.add(normHeadline);
          return true;
        });

        // 4. Sort the deduplicated array by Date (Newest First)
        // Using Number() ensures Javascript doesn't accidentally alphabetize them
        uniqueNews.sort((a, b) => {
          const timeA = Number(a.datetime) || 0;
          const timeB = Number(b.datetime) || 0;
          return timeB - timeA; // Heaviest/Newest time floats to the top
        });

        setLiveNews(uniqueNews);
        setNow(Date.now());
        pageCache.set('liveNews', uniqueNews);
      } catch (error) {
        console.error("Failed to fetch dual news feeds:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllNews();
  }, []);

  const [now, setNow] = useState(() => Date.now());

  const formatTime = (unixTime: number) => {
    const diffMs = now - unixTime * 1000;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;
    const date = new Date(unixTime * 1000);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div className={`
      w-full
      overflow-hidden
      rounded-2xl
      border
      border-slate-200/80
      dark:border-white/5
      bg-white
      dark:bg-white/[0.025]
      backdrop-blur-sm
      shadow-xs
      dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)]
      transition-colors
      flex
      flex-col
      ${fullPage ? "h-auto lg:h-full" : "max-h-[1300px]"}`}
    >
      {/* HEADER */}
      <div className="border-b border-slate-100 dark:border-slate-800/80 px-4 sm:px-5 py-3.5 shrink-0 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-600/25 dark:bg-blue-600/10 dark:text-blue-600 shrink-0">
            <Newspaper className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              {fullPage ? "Global Market News Center" : "Live Market News"}
            </h2>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              Aggregated from Finnhub &amp; Google News
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
          {isSmallScreen && !showAllMobile && liveNews.length > SMALL_SCREEN_NEWS_LIMIT
            ? `${displayedNews.length} of ${liveNews.length}`
            : `${liveNews.length} Stories`}
        </span>
      </div>

      {/* SCROLLABLE NEWS FEED */}
      <div
        className={`flex-1 ${
          showAllMobile ? "max-h-[520px] overflow-y-auto" : "overflow-visible"
        } lg:max-h-none lg:overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-2.5`}
      >
        {isLoading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 dark:border-blue-600"></div>
          </div>
        ) : liveNews.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-400 dark:text-neutral-500">No recent news available.</div>
        ) : (
          <>
            {displayedNews.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-3 sm:p-3.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.06] border border-slate-200/80 dark:border-white/5 hover:border-blue-500/35 dark:hover:border-blue-600/35 transition-all group shadow-2xs"
              >
                <div className="flex justify-between items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-[9px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-700 dark:bg-blue-600/15 dark:text-blue-500 border border-blue-500/15 dark:border-blue-600/25">
                        {article.source}
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-mono font-semibold">
                        <Clock className="h-3 w-3" /> {formatTime(article.datetime)}
                      </span>
                    </div>
                    <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-500 transition-colors leading-snug break-words">
                      {article.headline}
                    </h4>
                    {article.summary && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed font-normal">
                        {article.summary}
                      </p>
                    )}
                  </div>
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ExternalLink className="h-3.5 w-3.5 text-blue-600 dark:text-blue-500" />
                  </div>
                </div>
              </a>
            ))}

            {isSmallScreen && liveNews.length > SMALL_SCREEN_NEWS_LIMIT && (
              linkToNewsPage ? (
                <Link
                  to="/news"
                  className="w-full mt-2 py-2 px-3 bg-slate-100 dark:bg-[#141414] hover:bg-slate-200 dark:hover:bg-[#171717] text-slate-800 dark:text-white rounded-md text-xs font-semibold transition-colors text-center flex items-center justify-center gap-1.5 border border-slate-200 dark:border-[#242424]"
                >
                  View All {liveNews.length} Stories
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAllMobile((prev) => !prev)}
                  className="w-full mt-2 py-2 px-3 bg-slate-100 dark:bg-[#141414] hover:bg-slate-200 dark:hover:bg-[#171717] text-slate-800 dark:text-white rounded-md text-xs font-semibold transition-colors text-center flex items-center justify-center gap-1.5 border border-slate-200 dark:border-[#242424]"
                >
                  {showAllMobile ? (
                    <>
                      Show Top 2 Stories
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Show All {liveNews.length} Stories
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}