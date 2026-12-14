import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface RankedAsset {
  symbol: string;
  score: number;
  verdict: string;
}

interface QuotePreview {
  name?: string;
  exchange?: string;
}

interface Props {
  assets: RankedAsset[];
  quotesBySymbol?: Record<string, QuotePreview>;
  onSelectAsset?: (asset: { symbol: string; name?: string; exchange?: string }) => void;
  isLoading?: boolean;
  isError?: boolean;
  stockCount?: number;
  // FIX: new prop — lets the card distinguish real LLM output from the
  // backend's random mock fallback (sent when all providers fail).
  source?: 'live' | 'fallback';
  onReload?: () => void;
}

function ScoreBadge({ score }: { score: number }) {
  let color = "text-blue-600 dark:text-blue-400";
  let bg = "bg-blue-600/10 dark:bg-blue-400/15";
  if (score >= 80) { color = "text-emerald-500"; bg = "bg-emerald-500/10"; }
  else if (score >= 65) { color = "text-blue-600 dark:text-blue-400"; bg = "bg-blue-600/10 dark:bg-blue-400/15"; }
  else if (score < 50) { color = "text-rose-500"; bg = "bg-rose-500/10"; }

  return (
    <div className={`flex flex-col items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl ${bg} shrink-0`}>
      <span className={`text-sm sm:text-base font-black leading-none font-mono ${color}`}>{score}</span>
      <span className={`text-[8px] font-bold uppercase tracking-wide ${color} opacity-75 mt-0.5`}>score</span>
    </div>
  );
}

function StrengthBadge({ score, verdict }: { score: number; verdict: string }) {
  const lower = verdict.toLowerCase();
  if (lower.startsWith("strong buy")) return <span className="text-[9px] sm:text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 sm:px-2 py-0.5 rounded-md">Strong Buy</span>;
  if (lower.startsWith("buy")) return <span className="text-[9px] sm:text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-600/10 dark:bg-blue-400/15 px-1.5 sm:px-2 py-0.5 rounded-md">Buy</span>;
  if (lower.startsWith("sell")) return <span className="text-[9px] sm:text-[10px] font-bold text-rose-500 bg-rose-500/10 px-1.5 sm:px-2 py-0.5 rounded-md">Sell</span>;
  if (score >= 80) return <span className="text-[9px] sm:text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 sm:px-2 py-0.5 rounded-md">Strong</span>;
  if (score >= 65) return <span className="text-[9px] sm:text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-600/10 dark:bg-blue-400/15 px-1.5 sm:px-2 py-0.5 rounded-md">Constructive</span>;
  if (score < 50) return <span className="text-[9px] sm:text-[10px] font-bold text-rose-500 bg-rose-500/10 px-1.5 sm:px-2 py-0.5 rounded-md">Weak</span>;
  return <span className="text-[9px] sm:text-[10px] font-bold text-amber-500 bg-amber-500/10 px-1.5 sm:px-2 py-0.5 rounded-md">Neutral</span>;
}

function SkeletonRow() {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#141414] px-3 py-2 animate-pulse">
      <div className="flex items-center gap-2.5">
        <div className="w-5 h-5 rounded bg-slate-200 dark:bg-[#1C1C1C] shrink-0" />
        <div className="h-3 w-20 rounded bg-slate-200 dark:bg-[#1C1C1C]" />
      </div>
      <div className="h-5 w-10 rounded bg-slate-200 dark:bg-[#1C1C1C] shrink-0" />
    </div>
  );
}

export default function AIRankingCard({
  assets,
  quotesBySymbol = {},
  onSelectAsset,
  isLoading = false,
  isError = false,
  stockCount = 0,
  source,
  onReload,
}: Props) {
  const queryClient = useQueryClient();

  const handleRetry = () => {
    if (onReload) {
      onReload();
    } else {
      queryClient.invalidateQueries({ queryKey: ['watchlist-ai-rankings'] });
    }
  };

  const hasNoStocks = stockCount === 0;
  const isFallback = source === 'fallback';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-4 sm:p-5 shadow-xs">

      <div className="flex items-start sm:items-center justify-between gap-2 mb-3 sm:mb-4">
        <div>
          <h2 className="text-sm sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 sm:gap-2">
            Watchlist Rankings
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5 leading-snug">
            {isLoading
              ? "Loading rankings…"
              : isError
                ? "Could not load rankings — click reload to try again"
                : hasNoStocks
                  ? "Add stocks to your watchlist to see rankings"
                  : isFallback
                    ? "Ranking service temporarily unavailable"
                    : assets.length === 0
                      ? "Loading scores for your watchlist…"
                      : "Ranked by technicals, financials, and sentiment — click any row to inspect"}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isLoading && (
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden sm:inline">Loading</span>
            </div>
          )}
          {!isLoading && !hasNoStocks && !isError && !(isFallback && assets.length === 0) && (
            <button
              onClick={handleRetry}
              className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-neutral-300 bg-slate-100 dark:bg-[#171717] hover:bg-slate-200 dark:hover:bg-[#202020] border border-slate-200 dark:border-[#242424] px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reload</span>
            </button>
          )}
        </div>
      </div>

      <div>
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {[1, 2, 3, 4].map((i) => <SkeletonRow key={i} />)}
          </div>
        ) : isError ? (
          <div className="text-center py-6 space-y-2">
            <AlertTriangle className="h-5 w-5 text-amber-500 mx-auto" />
            <p className="text-xs font-bold text-slate-700 dark:text-neutral-200">Rankings Unavailable</p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              The ranking service could not be reached. Please check back later.
            </p>
            <button
              onClick={handleRetry}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-[#171717] hover:bg-slate-200 dark:hover:bg-[#202020] border border-slate-200 dark:border-[#242424] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reload Rankings</span>
            </button>
          </div>
        ) : isFallback && assets.length === 0 ? (
          <div className="text-center py-6 space-y-2">
            <AlertTriangle className="h-5 w-5 text-amber-500 mx-auto" />
            <p className="text-xs font-bold text-slate-700 dark:text-neutral-200">Offline Mode</p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Providers are unreachable and no cached rankings could be loaded.
            </p>
            <button
              onClick={handleRetry}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-[#171717] hover:bg-slate-200 dark:hover:bg-[#202020] border border-slate-200 dark:border-[#242424] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry Connection</span>
            </button>
          </div>
        ) : hasNoStocks ? (
          <div className="text-center py-6 text-slate-400 dark:text-neutral-500 text-xs">
            Add stocks to your watchlist to see rankings.
          </div>
        ) : assets.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {[1, 2, 3, 4].map((i) => <SkeletonRow key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-3">
            {[...assets]
              .sort((a, b) => b.score - a.score)
              .map((asset, index) => {
                const quote = quotesBySymbol[asset.symbol.toUpperCase()];

                return (
                  <button
                    key={asset.symbol}
                    type="button"
                    onClick={() => onSelectAsset?.({
                      symbol: asset.symbol,
                      name: quote?.name,
                      exchange: quote?.exchange,
                    })}
                    className={`w-full text-left flex items-center gap-2.5 sm:gap-3 rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#151515] p-3 hover:border-blue-500/40 dark:hover:border-blue-400/40 hover:bg-slate-100/80 dark:hover:bg-[#181818] transition-colors ${onSelectAsset ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    {/* Rank badge */}
                    <div className="w-6 h-6 rounded-md bg-slate-200 dark:bg-[#202020] flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-neutral-400">#{index + 1}</span>
                    </div>

                    {/* Symbol + verdict */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm leading-tight uppercase truncate">
                          {asset.symbol}
                        </span>
                        <StrengthBadge score={asset.score} verdict={asset.verdict} />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1 leading-snug line-clamp-2">
                        {asset.verdict}
                      </p>
                    </div>

                    {/* Score */}
                    <ScoreBadge score={asset.score} />
                  </button>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}