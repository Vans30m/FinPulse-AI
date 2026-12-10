import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Activity,
  TrendingUp,
  Briefcase,
  ExternalLink,
  Compass,
  Layers,
  Users,
  Scissors,
  DollarSign,
  Globe,
  Plus,
  Check,
  Loader2
} from "lucide-react";
import {
  getUnifiedAssetDetails,
  getFundamentals,
  getTechnicals,
  getAIScore,
  getStockSentiment
} from "../services/marketService";
import {
  useWatchlists,
  useAddWatchlistItem,
  useRemoveWatchlistItem,
  useCreateWatchlist
} from "../hooks/useDashboard";
import toast from "react-hot-toast";
import CandlestickChart from "../components/charts/CandlestickChart";
import { ChartHeader } from "../components/charts/ChartHeader";
import { isIndexSymbol } from "../utils/assetUtils";

import AssetOverview from "../components/asset/AssetOverview";
import AssetTabs from "../components/asset/AssetTabs";
import TechnicalCard from "../components/asset/TechnicalCard";
import AISummaryCard from "../components/asset/AISummaryCard";

type TabType =
  | "overview"
  | "analysts"
  | "sentiment"
  | "events"
  | "ownership"
  | "technicals"
  | "performance"
  | "news";

interface SectionNavItem {
  id: string;
  label: string;
}

function DesktopSectionsCard({
  tabs,
  activeTab,
  onSelectTab,
  badge,
}: {
  tabs: SectionNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  badge?: string;
}) {
  return (
    <div className="hidden lg:block bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-4 shadow-sm dark:shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#242424] pb-2 mb-2.5">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sections</span>
        {badge && <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">{badge}</span>}
      </div>
      <div className="flex flex-col gap-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`w-full px-3 py-2 rounded-lg text-[13px] text-left transition-colors cursor-pointer ${
                isActive
                  ? "asset-desktop-tab-active bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold border-l-2 border-l-blue-600"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/50 font-medium"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MobileStickySectionTabs({
  tabs,
  activeTab,
  onSelectTab,
}: {
  tabs: SectionNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
}) {
  return (
    <div className="lg:hidden sticky top-14 z-20 -mx-3 sm:-mx-4 px-3 sm:px-4 py-2 bg-slate-50/95 dark:bg-[#080808]/95 backdrop-blur-sm border-y border-slate-200 dark:border-[#242424]">
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                isActive
                  ? "asset-mobile-tab-active bg-blue-600 border-blue-600 text-white font-semibold"
                  : "bg-white dark:bg-[#111111] border-slate-200 dark:border-[#242424] text-slate-600 dark:text-neutral-300 font-medium"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const ExpandableDescription = ({
  description,
  className = "text-xs text-slate-400 leading-relaxed",
  emptyText = "No description available."
}: {
  description?: string;
  maxLines?: number;
  maxSentences?: number;
  className?: string;
  emptyText?: string;
}) => {
  if (!description) {
    return <p className={className}>{emptyText}</p>;
  }

  return (
    <p className={`${className} line-clamp-5`}>
      {description}
    </p>
  );
};

function resolveExchangeLocation(symbol: string, assetType: string, stateExchange?: string): string {
  if (stateExchange) return stateExchange;
  if (assetType === "Crypto") return "BINANCE";
  if (assetType === "Forex") return "FOREX";
  if (assetType === "Commodities") return "COMMODITIES";
  if (assetType === "Index") {
    const upper = symbol.toUpperCase();
    if (upper.endsWith(".NS") || upper.endsWith(".BO") || upper.startsWith("^CNX") || upper.startsWith("^NSE") || upper.startsWith("^BSESN")) {
      return "Domestic";
    }
    const usIndices = ["^GSPC", "^IXIC", "^DJI", "^RUT", "^NDX", "^VIX"];
    if (usIndices.includes(upper)) {
      return "US";
    }
    return "GLOBAL";
  }
  return "GLOBAL";
}

const NAV_BUTTON_BASE =
  "inline-flex items-center justify-center gap-1 sm:gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer";

function WatchlistToggleButton({ symbol }: { symbol: string }) {
  const isLoggedIn = !!localStorage.getItem('finpulse_token') || !!localStorage.getItem('finpulse-token');
  const { data: watchlists = [] } = useWatchlists();
  const addWatchlistItemMutation = useAddWatchlistItem();
  const removeWatchlistItemMutation = useRemoveWatchlistItem();
  const createWatchlistMutation = useCreateWatchlist();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizedSymbol = symbol.trim().toUpperCase();

  const watchlistItem = useMemo(() => {
    if (!isLoggedIn || !normalizedSymbol) return null;
    for (const list of watchlists) {
      const found = list.items?.find(
        (item: any) => item.symbol?.trim().toUpperCase() === normalizedSymbol
      );
      if (found) {
        return { ...found, listId: list.id };
      }
    }
    return null;
  }, [watchlists, normalizedSymbol, isLoggedIn]);

  const isFollowing = !!watchlistItem;
  const isPending =
    isSubmitting ||
    addWatchlistItemMutation.isPending ||
    removeWatchlistItemMutation.isPending ||
    createWatchlistMutation.isPending;

  const handleFollowToggle = async () => {
    if (!isLoggedIn) {
      toast.error("Please log in to add assets to your watchlist");
      window.dispatchEvent(new CustomEvent('finpulse:force-login'));
      return;
    }

    if (!normalizedSymbol || isPending) return;

    setIsSubmitting(true);
    try {
      if (isFollowing && watchlistItem) {
        await removeWatchlistItemMutation.mutateAsync(watchlistItem.id);
      } else {
        const storedUser = JSON.parse(localStorage.getItem('finpulse-user') || '{}');
        const userName = storedUser.name || storedUser.username || 'User';
        const targetListName = `${userName}'s Watchlist`;

        const existingList =
          watchlists.find(
            (list: any) => list.name?.toLowerCase() === targetListName.toLowerCase()
          ) || watchlists[0];

        let targetListId = existingList?.id;
        if (!targetListId) {
          const newList = await createWatchlistMutation.mutateAsync({ name: targetListName });
          targetListId = newList?.id;
        }

        if (!targetListId) {
          throw new Error("Could not resolve target watchlist");
        }

        await addWatchlistItemMutation.mutateAsync({
          listId: targetListId,
          item: { symbol: normalizedSymbol, notes: "" }
        });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update watchlist");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleFollowToggle}
      disabled={isPending}
      className={`asset-watchlist-button ${NAV_BUTTON_BASE} border disabled:opacity-70 ${
        isFollowing
          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-400 dark:border-emerald-500/30'
          : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500 dark:border-blue-500'
      }`}
    >
      {isPending ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span>Updating...</span>
        </>
      ) : isFollowing ? (
        <>
          <Check className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
          <span>Watchlisted</span>
        </>
      ) : (
        <>
          <Plus className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
          <span className="sm:hidden">Watchlist</span>
          <span className="hidden sm:inline">Add to Watchlist</span>
        </>
      )}
    </button>
  );
}

function AssetDetailNavBar({
  symbol,
  comparePath,
  compareLabel,
  onBack,
}: {
  symbol: string;
  comparePath: string;
  compareLabel: string;
  onBack: () => void;
}) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between gap-1.5 sm:gap-2">
      <button
        type="button"
        onClick={onBack}
        className={`${NAV_BUTTON_BASE} border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#141414] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1c1c1c]`}
      >
        <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
        <span>Back</span>
      </button>

      <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
        <button
          type="button"
          onClick={() => navigate(comparePath)}
          className={`${NAV_BUTTON_BASE} border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#141414] text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-[#1c1c1c]`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
          <span className="sm:hidden">Compare</span>
          <span className="hidden sm:inline">{compareLabel}</span>
        </button>
        <WatchlistToggleButton symbol={symbol} />
      </div>
    </div>
  );
}

function IndexDetails({ symbol }: { symbol: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<"overview" | "technicals" | "ai_analysis" | "performance">("overview");
  const [timeframe] = useState("1D");
  const tabContentRef = useRef<HTMLDivElement>(null);
  const [assetName, setAssetName] = useState(
    location.state?.name || symbol
  );

  const assetExchange = resolveExchangeLocation(symbol, "Index", location.state?.exchange);

  const [quoteData, setQuoteData] = useState<{
    price: number;
    change: number;
    changePercent: number;
    open?: number;
    previousClose?: number;
    dayHigh?: number;
    dayLow?: number;
    fiftyTwoWeekHigh?: number;
    fiftyTwoWeekLow?: number;
    volume?: number;
    averageVolume?: number;
    marketCap?: number;
    currency?: string;
    marketState?: string;
    performance?: Record<string, number | null>;
  }>({
    price: location.state?.price || 0.00,
    change: location.state?.change || 0.00,
    changePercent: location.state?.changePercent || 0.00,
  });

  const [technicals, setTechnicals] = useState<any>(null);
  const [aiScore, setAiScore] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    const fetchBaseQuote = async () => {
      if (document.hidden) return;
      try {
        const fundData = await getFundamentals(symbol);
        if (fundData) {
          if (fundData?.name) {
            setAssetName(fundData.name);
          }
          setQuoteData(prev => ({
            ...prev,
            price: fundData.price || prev.price || 0.0,
            change: fundData.change !== undefined ? fundData.change : prev.change,
            changePercent: fundData.changePercent !== undefined ? fundData.changePercent : prev.changePercent,
            open: fundData.open ?? prev.open,
            previousClose: fundData.previousClose ?? prev.previousClose,
            dayHigh: fundData.dayHigh ?? prev.dayHigh,
            dayLow: fundData.dayLow ?? prev.dayLow,
            fiftyTwoWeekHigh: fundData.fiftyTwoWeekHigh ?? prev.fiftyTwoWeekHigh,
            fiftyTwoWeekLow: fundData.fiftyTwoWeekLow ?? prev.fiftyTwoWeekLow,
            volume: fundData.volume ?? prev.volume,
            averageVolume: fundData.averageVolume ?? prev.averageVolume,
            marketCap: fundData.marketCap ?? prev.marketCap,
            currency: fundData.currency || prev.currency || "USD",
            marketState: fundData.marketState || prev.marketState
          }));
        }
      } catch (e) {
        console.error("Failed to load initial quote data for index", e);
      }
    };

    fetchBaseQuote();
    const interval = setInterval(fetchBaseQuote, 10000);
    return () => clearInterval(interval);
  }, [symbol]);

  // Preload technicals, AI score, and trailing returns so all tabs respond instantly
  useEffect(() => {
    let ignore = false;
    const loadAnalytics = async () => {
      setLoadingDetails(true);
      try {
        const [techRes, aiRes, unifiedRes] = await Promise.allSettled([
          getTechnicals(symbol),
          getAIScore(symbol),
          getUnifiedAssetDetails(symbol),
        ]);
        if (ignore) return;
        if (techRes.status === "fulfilled" && techRes.value) setTechnicals(techRes.value);
        if (aiRes.status === "fulfilled" && aiRes.value) setAiScore(aiRes.value);
        if (unifiedRes.status === "fulfilled" && unifiedRes.value) {
          const u = unifiedRes.value;
          setQuoteData(prev => ({
            ...prev,
            price: prev.price || u.statistics?.price || 0,
            change: prev.change || u.statistics?.change || 0,
            changePercent: prev.changePercent || u.statistics?.changePercent || 0,
            fiftyTwoWeekHigh: prev.fiftyTwoWeekHigh ?? u.statistics?.fiftyTwoWeekHigh,
            fiftyTwoWeekLow: prev.fiftyTwoWeekLow ?? u.statistics?.fiftyTwoWeekLow,
            performance: u.statistics?.performance || prev.performance,
          }));
        }
      } finally {
        if (!ignore) setLoadingDetails(false);
      }
    };
    loadAnalytics();
    return () => { ignore = true; };
  }, [symbol]);

  const fmtIdxNum = (val?: number) => {
    if (val === undefined || val === null || Number.isNaN(Number(val))) return "N/A";
    return Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const dayLow = Number(quoteData.dayLow || 0);
  const dayHigh = Number(quoteData.dayHigh || 0);
  const hasDayRange = dayHigh > dayLow && quoteData.price > 0;
  const dayPct = hasDayRange ? Math.max(0, Math.min(100, ((quoteData.price - dayLow) / (dayHigh - dayLow)) * 100)) : 50;

  const w52Low = Number(quoteData.fiftyTwoWeekLow || 0);
  const w52High = Number(quoteData.fiftyTwoWeekHigh || 0);
  const has52WRange = w52High > w52Low && quoteData.price > 0;
  const w52Pct = has52WRange ? Math.max(0, Math.min(100, ((quoteData.price - w52Low) / (w52High - w52Low)) * 100)) : 50;

  const indexTabs = [
    { id: "overview" as const, label: "Overview" },
    { id: "technicals" as const, label: "Structural Levels" },
    { id: "ai_analysis" as const, label: "AI Sentiment" },
    { id: "performance" as const, label: "Performance" },
  ];

  const selectIndexTab = (id: string) => {
    setActiveTab(id as "overview" | "technicals" | "ai_analysis" | "performance");
    setTimeout(() => {
      tabContentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Navigation Row */}
      <AssetDetailNavBar
        symbol={symbol}
        comparePath={`/comparison?symbols=${encodeURIComponent(symbol)},^GSPC`}
        compareLabel="Compare Index"
        onBack={() => navigate(-1)}
      />

      {/* Header Info (matches Stocks page ChartHeader) */}
      <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-4 sm:p-6 rounded-xl sm:rounded-2xl shadow-sm dark:shadow-xl backdrop-blur-md">
        <ChartHeader
          name={assetName}
          symbol={symbol}
          exchange={assetExchange}
          price={quoteData.price}
          change={quoteData.change}
          changePercent={quoteData.changePercent}
          marketState={quoteData.marketState}
          currency={quoteData.currency || "USD"}
        />
      </div>

      {/* Interactive Chart + Sidebar Navigation (matches Stocks page layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 sm:gap-6">
        {/* Left Side: Live Candlestick Chart Terminal */}
        <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl flex flex-col overflow-hidden shadow-sm dark:shadow-2xl backdrop-blur-xl hover:border-slate-300 dark:hover:border-slate-700/50 transition-all duration-300">
          <div className="flex-1 min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] relative p-2 sm:p-3 bg-slate-50/70 dark:bg-[#0A0A0A] rounded-xl sm:rounded-2xl">
            <CandlestickChart
              symbol={symbol}
              timeframe={timeframe}
              liveQuote={quoteData}
              onMetaLoaded={(incoming) => {
                queueMicrotask(() => {
                  if (incoming.name) setAssetName(incoming.name);
                  setQuoteData(prev => ({
                    ...prev,
                    price: incoming.price || prev.price,
                    change: incoming.change ?? prev.change,
                    changePercent: incoming.changePercent ?? prev.changePercent,
                    marketState: incoming.marketState || prev.marketState,
                    currency: incoming.currency || prev.currency,
                    performance: incoming.performance || prev.performance,
                  }));
                });
              }}
            />
          </div>
        </div>

        {/* Right Side Sidebar: Desktop Navigation + Range Gauges */}
        <div className="space-y-4">
          <DesktopSectionsCard
            tabs={indexTabs}
            activeTab={activeTab}
            onSelectTab={selectIndexTab}
            badge="Index"
          />

          {/* Session & 52-Week Range Card */}
          <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm dark:shadow-2xl space-y-3.5 sm:space-y-4">
            <div className="border-b border-slate-100 dark:border-[#242424] pb-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wide">Session &amp; 52W Range</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px]">Day Range</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">{hasDayRange ? `${dayPct.toFixed(0)}%` : "N/A"}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${dayPct}%`,
                    background: "linear-gradient(90deg, #F43F5E 0%, #F59E0B 50%, #10B981 100%)",
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-500">
                <span>{fmtIdxNum(quoteData.dayLow)}</span>
                <span>{fmtIdxNum(quoteData.dayHigh)}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px]">52-Week Range</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">{has52WRange ? `${w52Pct.toFixed(0)}%` : "N/A"}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="index-range-fill h-full rounded-full transition-all duration-300"
                  style={{ width: `${w52Pct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-500">
                <span>{fmtIdxNum(quoteData.fiftyTwoWeekLow)}</span>
                <span>{fmtIdxNum(quoteData.fiftyTwoWeekHigh)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Horizontal Section Tabs */}
      <MobileStickySectionTabs
        tabs={indexTabs}
        activeTab={activeTab}
        onSelectTab={selectIndexTab}
      />

      {/* Sub-Tab Metric Content */}
      <div ref={tabContentRef} className="scroll-mt-28 lg:scroll-mt-20 pt-2 sm:pt-4 border-t border-slate-200 dark:border-[#242424]">
        {activeTab === "overview" && (
          <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-2xl space-y-4 sm:space-y-5">
            <h3 className="text-xs font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider border-b border-slate-100 dark:border-[#242424] pb-3">
              Index Session Snapshot
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {[
                { label: "Open Level", value: fmtIdxNum(quoteData.open), icon: Compass, iconColor: "text-blue-600 dark:text-blue-500", boxBg: "bg-blue-600/10 border-blue-600/20" },
                { label: "Previous Close", value: fmtIdxNum(quoteData.previousClose), icon: Layers, iconColor: "text-amber-500 dark:text-amber-400", boxBg: "bg-amber-500/10 border-amber-500/20" },
                { label: "Day High", value: fmtIdxNum(quoteData.dayHigh), icon: TrendingUp, iconColor: "text-emerald-500 dark:text-emerald-400", boxBg: "bg-emerald-500/10 border-emerald-500/20" },
                { label: "Day Low", value: fmtIdxNum(quoteData.dayLow), icon: Activity, iconColor: "text-rose-500 dark:text-rose-400", boxBg: "bg-rose-500/10 border-rose-500/20" },
                { label: "52-Week High", value: fmtIdxNum(quoteData.fiftyTwoWeekHigh), icon: TrendingUp, iconColor: "text-emerald-500 dark:text-emerald-400", boxBg: "bg-emerald-500/10 border-emerald-500/20" },
                { label: "52-Week Low", value: fmtIdxNum(quoteData.fiftyTwoWeekLow), icon: Activity, iconColor: "text-rose-500 dark:text-rose-400", boxBg: "bg-rose-500/10 border-rose-500/20" },
                { label: "Trading Volume", value: quoteData.volume ? quoteData.volume.toLocaleString() : "N/A", icon: Briefcase, iconColor: "text-blue-600 dark:text-blue-500", boxBg: "bg-blue-600/10 border-blue-600/20" },
                { label: "Region / Currency", value: `${assetExchange} · ${quoteData.currency || "USD"}`, icon: Globe, iconColor: "text-emerald-500 dark:text-emerald-400", boxBg: "bg-emerald-500/10 border-emerald-500/20" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 hover:border-slate-300 dark:hover:border-slate-800/50 transition-all"
                >
                  <div className={`hidden sm:flex p-2.5 rounded-lg border shrink-0 ${stat.boxBg} ${stat.iconColor}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-black truncate">{stat.label}</span>
                    <span className="text-xs sm:text-sm font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5 block truncate">{stat.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "technicals" && (
          <TechnicalCard
            data={technicals}
            loading={loadingDetails}
            price={quoteData.price}
            dayHigh={quoteData.dayHigh}
            dayLow={quoteData.dayLow}
            previousClose={quoteData.previousClose}
            isIndex={true}
          />
        )}

        {activeTab === "ai_analysis" && (
          <AISummaryCard
            symbol={symbol}
            support={quoteData.dayLow || quoteData.price * 0.98}
            resistance={quoteData.dayHigh || quoteData.price * 1.02}
            recommendation={(aiScore?.recommendation || aiScore?.verdict || technicals?.verdict || "HOLD") as any}
            trend={aiScore?.trend || "Neutral"}
            momentum={aiScore?.momentum || "Neutral Momentum"}
            score={aiScore?.aiScore || aiScore?.score || technicals?.confidence || 65}
            isIndex={true}
          />
        )}

        {activeTab === "performance" && (
          <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-5">
            <h3 className="text-xs font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider border-b border-slate-100 dark:border-[#242424] pb-3">
              Index Trailing Returns
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
              {["1D", "1W", "3M", "6M", "YTD", "1Y", "5Y", "All Time"].map((period) => {
                const val = period === "1D" ? quoteData.changePercent : quoteData.performance?.[period];
                const hasVal = val !== undefined && val !== null && !Number.isNaN(Number(val));
                const pos = Number(val) >= 0;
                return (
                  <div
                    key={period}
                    className="bg-slate-50 dark:bg-[#141414]/50 border border-slate-200/80 dark:border-[#242424] rounded-xl p-4 text-center"
                  >
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                      {period}
                    </span>
                    <span
                      className={`text-base font-black font-mono block mt-1.5 ${
                        !hasVal
                          ? "text-slate-400 dark:text-slate-500"
                          : pos
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {hasVal ? `${pos ? "+" : ""}${Number(val).toFixed(2)}%` : "N/A"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Helpers for Calendar Events and Forecast UI
const parseDateParts = (dateVal: any) => {
  if (!dateVal) return null;
  const dateObj = new Date(dateVal);
  if (isNaN(dateObj.getTime())) return null;
  const day = dateObj.getDate().toString().padStart(2, '0');
  const month = dateObj.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
  const year = dateObj.getFullYear();
  return { day, month, year };
};

function EtfDetails({ symbol, data, meta }: { symbol: string; data: any; meta: any }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [timeframe, setTimeframe] = useState("1Y");

  const resolvedType = useMemo(() => {
    if (data?.quote?.quoteType === "MUTUALFUND") return "Mutual Fund";
    const nameUpper = (data?.profile?.name || "").toUpperCase();
    const symbolUpper = symbol.toUpperCase();
    if (symbolUpper.includes("MUTUAL") || nameUpper.includes("MUTUAL")) return "Mutual Fund";
    return "ETF";
  }, [data, symbol]);

  return (
    <div className="p-3 sm:p-4 md:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Navigation Row */}
      <AssetDetailNavBar
        symbol={symbol}
        comparePath={`/comparison?symbols=${encodeURIComponent(symbol)}`}
        compareLabel="Compare Assets"
        onBack={() => navigate(-1)}
      />

      {/* Header Info */}
      <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-4 sm:p-6 rounded-xl sm:rounded-2xl shadow-sm dark:shadow-xl backdrop-blur-md">
        {meta ? (
          <ChartHeader
            name={meta.name}
            symbol={symbol}
            exchange={meta.exchange}
            price={meta.price}
            change={meta.change}
            changePercent={meta.changePercent}
            marketState={meta.marketState}
            currency={meta.currency}
          />
        ) : (
          <div className="text-slate-400 dark:text-slate-500 font-medium">Loading {resolvedType} details...</div>
        )}
      </div>

      {/* Main Tab Controller Space */}
      <div className="w-full space-y-6">
        <AssetTabs
          tabs={["overview", "chart", "performance", "news"]}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
        />

        <div className="transition-all duration-300">
          {activeTab === "chart" && (
            <CandlestickChart symbol={symbol} timeframe={timeframe} liveQuote={meta} />
          )}

          {activeTab === "overview" && data && (
            <div className="space-y-6">
              <AssetOverview
                name={meta?.name || symbol}
                symbol={symbol}
                price={meta?.price || 0}
                open={data.statistics?.open}
                previousClose={data.statistics?.previousClose}
                dayHigh={data.statistics?.dayHigh}
                dayLow={data.statistics?.dayLow}
                fiftyTwoWeekHigh={data.statistics?.fiftyTwoWeekHigh}
                fiftyTwoWeekLow={data.statistics?.fiftyTwoWeekLow}
                volume={data.statistics?.volume}
                averageVolume={data.statistics?.averageVolume}
                marketCap={data.statistics?.marketCap}
                currency={meta?.currency || "USD"}
                exchange={meta?.exchange || "GLOBAL"}
                assetType={resolvedType}
              />
              {data.profile?.description && (
                <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-2xl backdrop-blur-xl">
                  <h3 className="text-xs font-black uppercase text-slate-500 dark:text-slate-350 tracking-wider border-b border-slate-100 dark:border-[#242424] pb-3 mb-5">
                    {resolvedType} Description
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-4 border-l-2 border-l-slate-300 dark:border-l-slate-700/40">
                    {data.profile.description}
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === "performance" && meta && (
            <div className="space-y-6">
              {/* Return Horizon Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
                {[
                  { label: "1D", key: "1D" },
                  { label: "1W", key: "1W" },
                  { label: "3M", key: "3M" },
                  { label: "6M", key: "6M" },
                  { label: "YTD", key: "YTD" },
                  { label: "1Y", key: "1Y" },
                  { label: "5Y", key: "5Y" },
                  { label: "All Time", key: "All Time" }
                ].map((item, idx) => {
                  const val = meta.performance?.[item.key] ?? data.statistics?.performance?.[item.key];
                  const hasVal = val !== undefined && val !== null;
                  const isPositive = val >= 0;

                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border transition-all duration-300 flex flex-col justify-between h-28 relative overflow-hidden group ${hasVal
                          ? isPositive
                            ? "bg-emerald-500/[0.02] border-emerald-950/60 hover:border-emerald-500/30 hover:bg-emerald-500/[0.04]"
                            : "bg-rose-500/[0.02] border-rose-950/60 hover:border-rose-500/30 hover:bg-rose-500/[0.04]"
                          : "bg-slate-950/30 border-[#242424] text-slate-655"
                        }`}
                    >
                      <div className="flex justify-between items-center z-10">
                        <span className="text-[10px] text-slate-550 uppercase font-black tracking-wider">{item.label}</span>
                        {hasVal && (
                          <span className={`text-[10px] font-bold ${isPositive ? "text-emerald-455" : "text-rose-455"}`}>
                            {isPositive ? "▲" : "▼"}
                          </span>
                        )}
                      </div>

                      {hasVal && (
                        <div className="w-full bg-slate-950/80 rounded-full h-1 my-1 overflow-hidden border border-[#242424]">
                          <div
                            className={`h-full rounded-full ${isPositive ? "bg-emerald-500" : "bg-rose-500"}`}
                            style={{ width: `${Math.min(100, Math.abs(val) * (item.key === "1D" || item.key === "1W" ? 10 : 1))}%` }}
                          />
                        </div>
                      )}

                      <div className="z-10 mt-auto">
                        <span className={`text-sm font-mono font-black block tracking-tight ${hasVal ? (isPositive ? "text-emerald-400" : "text-rose-400") : "text-slate-600"
                          }`}>
                          {hasVal ? `${isPositive ? "+" : ""}${val.toFixed(2)}%` : "N/A"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "news" && data && (
            (() => {
              const newsItems = (data.news || []).slice(0, 10);
              const leftColNews = newsItems.slice(0, 5);
              const rightColNews = newsItems.slice(5, 10);

              const renderNewsTable = (items: any[]) => (
                <div className="overflow-x-auto rounded-2xl border border-[#242424] bg-[#111111] shadow-md">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#242424] bg-[#141414]">
                        <th className="px-5 py-3 text-[10px] uppercase font-black tracking-wider text-slate-500">Headline</th>
                        <th className="px-4 py-3 text-[10px] uppercase font-black tracking-wider text-slate-500 w-16 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {items.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-950/40 transition-colors">
                          <td className="px-5 py-3.5 align-middle space-y-1">
                            <span className="text-[9px] font-black text-blue-400 uppercase tracking-wider block">
                              {item.publisher || "General News"}
                            </span>
                            <h4 className="text-xs font-bold text-slate-200 line-clamp-1 leading-snug">
                              {item.title}
                            </h4>
                            <p className="text-[10px] text-slate-400 line-clamp-1 font-normal leading-relaxed">
                              {item.summary || item.title}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-middle text-center">
                            <a
                              href={item.link}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 hover:bg-blue-500/20 hover:text-blue-300 transition-all"
                              title="Read Article"
                            >
                              <ExternalLink size={12} className="stroke-[2.5]" />
                            </a>
                          </td>
                        </tr>
                      ))}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={2} className="px-4 py-8 text-center text-xs text-slate-500">
                            No articles found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              );

              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h4 className="text-[10px] text-slate-500 uppercase font-black tracking-wider pl-1">Latest Coverage</h4>
                    {renderNewsTable(leftColNews)}
                  </div>
                  <div className="space-y-3">
                    <h4 className="text-[10px] text-slate-500 uppercase font-black tracking-wider pl-1">Market Sentiment</h4>
                    {renderNewsTable(rightColNews)}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}

export default function AssetDetails() {
  const { symbol = "AAPL" } = useParams();

  if (isIndexSymbol(symbol)) {
    return <IndexDetails symbol={symbol} />;
  }

  return <StandardAssetDetails symbol={symbol} />;
}

function StandardAssetDetails({ symbol }: { symbol: string }) {
  const navigate = useNavigate();

  const tabContentRef = useRef<HTMLDivElement>(null);

  const assetType = useMemo(() => {
    const upper = symbol.toUpperCase();
    if (upper.endsWith("-USD")) return "Crypto";
    if (upper.endsWith("=X")) return "Forex";
    if (upper.endsWith("=F")) return "Commodities";
    return "Stock";
  }, [symbol]);

  const isSpecialAsset = assetType === "Crypto" || assetType === "Forex" || assetType === "Commodities";

  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const upper = symbol.toUpperCase();
    const special = upper.endsWith("-USD") || upper.endsWith("=X") || upper.endsWith("=F");
    return special ? "sentiment" : "overview";
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [meta, setMeta] = useState<any>(null);
  const [hasComparison, setHasComparison] = useState(false);
  const [timeframe, setTimeframe] = useState("1Y");
  const [aiSentiment, setAiSentiment] = useState<{ score: number; label: string; reasons: string[] } | null>(null);
  const [sentimentLoading, setSentimentLoading] = useState(false);

  useEffect(() => {
    let ignore = false;
    const fetchSentiment = async () => {
      setSentimentLoading(true);
      try {
        const res = await getStockSentiment(symbol);
        if (!ignore && res && res.score !== undefined) {
          setAiSentiment({
            score: Number(res.score),
            label: String(res.label || "Neutral"),
            reasons: Array.isArray(res.reasons) ? res.reasons : []
          });
        }
      } catch (err) {
        console.error("Failed to fetch dedicated stock sentiment:", err);
      } finally {
        if (!ignore) setSentimentLoading(false);
      }
    };

    fetchSentiment();
    return () => { ignore = true; };
  }, [symbol]);

  useEffect(() => {
    if (isSpecialAsset) {
      setActiveTab("sentiment");
    } else {
      setActiveTab("overview");
    }
  }, [symbol, isSpecialAsset]);

  const availableTabs = useMemo(() => {
    const allTabs = [
      { id: "overview", label: "Overview" },
      { id: "analysts", label: "Analyst Targets" },
      { id: "sentiment", label: "Sentiment" },
      { id: "ownership", label: "Ownership" },
      { id: "events", label: "Calendar Events" },
      { id: "technicals", label: "Structural Levels" },
      { id: "performance", label: "Performance" },
      { id: "news", label: "News Feed" }
    ];
    if (isSpecialAsset) {
      return allTabs.filter(tab =>
        tab.id !== "overview" &&
        tab.id !== "analysts" &&
        tab.id !== "ownership" &&
        tab.id !== "events"
      );
    }
    return allTabs;
  }, [isSpecialAsset]);

  useEffect(() => {
    if (!symbol) return;

    const loadDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        const [unifiedData, techData] = await Promise.all([
          getUnifiedAssetDetails(symbol),
          getTechnicals(symbol).catch(() => null)
        ]);

        if (unifiedData) {
          unifiedData.technicals = techData;
        }
        setData(unifiedData);

        const newMeta = {
          name: unifiedData.profile?.name || symbol,
          exchange: unifiedData.quote?.exchangeName || "GLOBAL",
          price: unifiedData.statistics?.price || 0,
          change: unifiedData.statistics?.change || 0,
          changePercent: unifiedData.statistics?.changePercent || 0,
          marketState: unifiedData.quote?.marketState || "CLOSED",
          currency: unifiedData.quote?.currency || "USD",
          performance: unifiedData.statistics?.performance || null
        };
        setMeta(newMeta);
      } catch (err: any) {
        console.error("Failed to load unified asset details:", err);
        setError("Failed to load asset details from Yahoo Finance.");
      } finally {
        setLoading(false);
      }
    };

    loadDetails();
  }, [symbol]);

  // Format currency helpers
  const formatVal = (val: any, isCurrency = false, isPercent = false) => {
    if (val === undefined || val === null || val === "Not Available") return "N/A";
    const num = Number(val);
    if (isNaN(num)) return val;

    const getCurrencySymbol = (code: string) => {
      try {
        return (0).toLocaleString("en-US", {
          style: "currency",
          currency: code,
          minimumFractionDigits: 0,
          maximumFractionDigits: 0
        }).replace(/\d/g, "").trim();
      } catch {
        return "$";
      }
    };
    const currencySymbol = getCurrencySymbol(meta?.currency || "USD");

    if (isPercent) {
      return `${num >= 0 ? "+" : ""}${num.toFixed(2)}%`;
    }

    if (isCurrency) {
      if (Math.abs(num) >= 1e12) {
        return `${currencySymbol}${(num / 1e12).toFixed(2)}T`;
      }
      if (Math.abs(num) >= 1e9) {
        return `${currencySymbol}${(num / 1e9).toFixed(2)}B`;
      }
      if (Math.abs(num) >= 1e6) {
        return `${currencySymbol}${(num / 1e6).toFixed(2)}M`;
      }
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: meta?.currency || "USD"
      }).format(num);
    }

    if (Math.abs(num) >= 1e12) return `${(num / 1e12).toFixed(2)}T`;
    if (Math.abs(num) >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
    if (Math.abs(num) >= 1e6) return `${(num / 1e6).toFixed(2)}M`;
    return num.toLocaleString();
  };

  const renderCalendarCard = (dateVal: any, title: string, subtitle: string, color: 'blue' | 'purple') => {
    const parts = parseDateParts(dateVal);
    const headerClass = color === 'blue' ? 'calendar-month-earnings' : 'calendar-month-dividend';

    return (
      <div className="flex items-center gap-3.5 bg-slate-50 dark:bg-[#141414] p-3.5 sm:p-4 rounded-xl border border-slate-200/80 dark:border-[#242424] transition-colors">
        {parts ? (
          <div className="w-12 h-14 rounded-lg overflow-hidden flex flex-col items-center justify-between border border-slate-200 dark:border-[#242424] shrink-0 bg-white dark:bg-[#0A0A0A]">
            <div className={`w-full py-0.5 text-[10px] font-bold text-center uppercase tracking-wider ${headerClass}`}>
              {parts.month}
            </div>
            <div className="flex-1 flex items-center justify-center w-full text-base font-black text-slate-900 dark:text-white font-mono leading-none">
              {parts.day}
            </div>
            <div className="w-full text-[9px] text-slate-500 dark:text-slate-400 text-center pb-0.5 font-mono font-semibold">
              {parts.year}
            </div>
          </div>
        ) : (
          <div className="w-12 h-14 rounded-lg bg-slate-100 dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242424] flex items-center justify-center text-slate-400 dark:text-slate-500 shrink-0">
            <span className="text-[10px] font-bold font-mono uppercase">TBD</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider block">
            {title}
          </span>
          <span className={`text-sm font-bold mt-0.5 block truncate ${parts ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
            {parts
              ? new Date(dateVal).toLocaleDateString(undefined, { dateStyle: 'long' })
              : "Not scheduled"}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate">
            {subtitle}
          </span>
        </div>
      </div>
    );
  };

  const renderRangeTrack = (title: string, value: any, low: any, high: any, isCurrency = true) => {
    const avgNum = value !== undefined && value !== null && value !== "Not Available" && !Number.isNaN(Number(value)) ? Number(value) : null;
    const lowNum = low !== undefined && low !== null && low !== "Not Available" && !Number.isNaN(Number(low)) ? Number(low) : null;
    const highNum = high !== undefined && high !== null && high !== "Not Available" && !Number.isNaN(Number(high)) ? Number(high) : null;

    const showBar = avgNum !== null && lowNum !== null && highNum !== null && (highNum - lowNum) > 0;

    let percentage = 50;
    if (showBar && avgNum !== null && lowNum !== null && highNum !== null) {
      percentage = ((avgNum - lowNum) / (highNum - lowNum)) * 100;
      percentage = Math.max(4, Math.min(96, percentage));
    }

    return (
      <div className="bg-slate-50 dark:bg-[#141414] p-4 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-[#242424] flex flex-col justify-between h-full gap-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-[#242424] pb-2.5">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider">
              {title}
            </span>
            {avgNum !== null && (
              <span className="target-current-chip px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0">
                Consensus Avg
              </span>
            )}
          </div>

          {avgNum !== null ? (
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
              {formatVal(value, isCurrency)}
            </div>
          ) : (
            <div className="pt-1 space-y-1">
              <div className="text-xl sm:text-2xl font-bold text-slate-400 dark:text-slate-500 font-mono">
                —
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No consensus estimate reported for this period.
              </p>
            </div>
          )}
        </div>

        {showBar && (
          <div className="pt-3 border-t border-slate-200/70 dark:border-[#242424] space-y-2.5">
            <div className="relative h-5 flex items-center">
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden" />
              <div className="target-range-track absolute inset-x-0 h-2 rounded-full pointer-events-none" />
              <div
                className="target-current-dot absolute w-4 h-4 rounded-full -translate-x-1/2 z-10 transition-all duration-300"
                style={{ left: `${percentage}%` }}
                title={`Consensus Average: ${formatVal(value, isCurrency)}`}
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <div className="text-left">
                <span className="text-[10px] font-sans font-bold uppercase text-slate-500 dark:text-slate-400 block">Low</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{formatVal(low, isCurrency)}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-sans font-bold uppercase text-emerald-600 dark:text-emerald-400 block">High</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatVal(high, isCurrency)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Derive dynamic sentiment
  const sentiment = useMemo(() => {
    if (aiSentiment && aiSentiment.reasons && aiSentiment.reasons.length > 0) {
      return aiSentiment;
    }
    if (!data) return { score: 50, label: "Neutral", reasons: ["Analyzing market sentiment..."] };
    if (data.sentiment && Array.isArray(data.sentiment.reasons) && data.sentiment.reasons.length > 0) {
      return {
        score: Number(data.sentiment.score ?? 50),
        label: String(data.sentiment.label ?? "Neutral"),
        reasons: data.sentiment.reasons
      };
    }
    let score = 50;
    const reasons: string[] = [];

    const recMean = Number(data.analysts?.recommendationMean);
    if (recMean > 0) {
      if (recMean <= 2) {
        score += 15;
        reasons.push("Strong analyst consensus buy rating");
      } else if (recMean >= 4) {
        score -= 15;
        reasons.push("Analyst consensus sell rating");
      }
    }

    const price = Number(data.statistics?.price);
    const dma50 = Number(data.statistics?.fiftyDayAverage);
    const dma200 = Number(data.statistics?.twoHundredDayAverage);

    if (price > 0 && dma200 > 0) {
      if (price > dma200) {
        score += 10;
        reasons.push("Trading above long-term 200 DMA");
      } else {
        score -= 10;
        reasons.push("Trading below long-term 200 DMA");
      }
    }

    if (price > 0 && dma50 > 0) {
      if (price > dma50) {
        score += 10;
        reasons.push("Trading above short-term 50 DMA");
      } else {
        score -= 10;
        reasons.push("Trading below short-term 50 DMA");
      }
    }

    const margin = Number(data.financialHealth?.profitMargin);
    if (margin > 0.15) {
      score += 10;
      reasons.push("Healthy profit margin above 15%");
    }

    const label = score >= 65 ? "Bullish" : score <= 35 ? "Bearish" : "Neutral";
    return { score: Math.min(Math.max(score, 0), 100), label, reasons };
  }, [aiSentiment, data]);

  const isEtfOrMutual = useMemo(() => {
    if (data?.quote?.quoteType === "ETF" || data?.quote?.quoteType === "MUTUALFUND") return true;
    const nameUpper = (data?.profile?.name || "").toUpperCase();
    const symbolUpper = symbol.toUpperCase();
    return (
      symbolUpper.includes("ETF") ||
      nameUpper.includes("ETF") ||
      nameUpper.includes("EXCHANGE TRADED FUND") ||
      symbolUpper.includes("MUTUAL") ||
      nameUpper.includes("MUTUAL") ||
      nameUpper.includes("MUTUAL FUND")
    );
  }, [data, symbol]);

  if (data && isEtfOrMutual) {
    return <EtfDetails symbol={symbol} data={data} meta={meta} />;
  }

  const selectAssetTab = (id: string) => {
    setActiveTab(id as TabType);
    setTimeout(() => {
      tabContentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Navigation Row */}
      <AssetDetailNavBar
        symbol={symbol}
        comparePath={`/comparison?symbols=${encodeURIComponent(symbol)}`}
        compareLabel="Compare Assets"
        onBack={() => navigate(-1)}
      />

      {/* Header Info */}
      <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-4 sm:p-6 rounded-xl sm:rounded-2xl shadow-sm dark:shadow-xl backdrop-blur-md">
        {meta ? (
          <ChartHeader
            name={meta.name}
            symbol={symbol}
            exchange={meta.exchange}
            price={meta.price}
            change={meta.change}
            changePercent={meta.changePercent}
            marketState={meta.marketState}
            currency={meta.currency}
          />
        ) : (
          <div className="text-slate-400 dark:text-slate-500 font-medium">Loading stock details...</div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 sm:gap-6">
        {/* Left Side: Chart Terminal Frame */}
        <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl flex flex-col overflow-hidden shadow-sm dark:shadow-2xl backdrop-blur-xl hover:border-slate-300 dark:hover:border-slate-700/50 transition-all duration-300">
          {/* Live Core Chart Port */}
          <div className="flex-1 min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] relative p-2 sm:p-3 bg-slate-50/70 dark:bg-[#0A0A0A] rounded-t-xl sm:rounded-t-2xl">
            <CandlestickChart
              symbol={symbol}
              timeframe={timeframe}
              onCompareChange={(compareSym) => setHasComparison(!!compareSym)}
              onMetaLoaded={(incoming) => {
                queueMicrotask(() => {
                  setMeta((prev: any) => ({
                    ...prev,
                    ...incoming,
                    performance: incoming.performance || prev?.performance
                  }));
                });
              }}
            />
          </div>
        </div>

        {/* Right Side Sidebar Analytics (Desktop Only; mobile uses sticky horizontal tab strip below) */}
        <div className="hidden lg:block space-y-4">
          <DesktopSectionsCard
            tabs={availableTabs}
            activeTab={activeTab}
            onSelectTab={selectAssetTab}
          />
        </div>
      </div>

      {/* Mobile Sticky Horizontal Section Tabs */}
      <MobileStickySectionTabs
        tabs={availableTabs}
        activeTab={activeTab}
        onSelectTab={selectAssetTab}
      />

      {/* ==================== SUB-TAB METRIC ARRAYS ==================== */}
      <div ref={tabContentRef} className="scroll-mt-28 lg:scroll-mt-20 pt-2 sm:pt-4 border-t border-slate-200 dark:border-[#242424]">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 sm:h-32 bg-slate-100 dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-10 text-rose-500">{error}</div>
        ) : (
          <div>
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && data && (
              <div className="space-y-4 sm:space-y-6">
                <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-2xl backdrop-blur-xl">
                  <h3 className="text-xs font-black uppercase text-slate-500 dark:text-slate-300 tracking-wider border-b border-slate-100 dark:border-[#242424] pb-3 mb-4 sm:mb-5">
                    Company Profile
                  </h3>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                    {/* Sector */}
                    <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 hover:border-slate-300 dark:hover:border-slate-800/50 transition-all">
                      <div className="hidden sm:flex p-2.5 rounded-lg bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/15 shrink-0">
                        <Compass className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-black">Sector</span>
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 block truncate" title={data.profile.sector}>{data.profile.sector}</span>
                      </div>
                    </div>
                    {/* Industry */}
                    <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 hover:border-slate-300 dark:hover:border-slate-800/50 transition-all">
                      <div className="hidden sm:flex p-2.5 rounded-lg bg-purple-500/10 text-purple-500 dark:text-purple-400 border border-purple-500/15 shrink-0">
                        <Layers className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-black">Industry</span>
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 block truncate" title={data.profile.industry}>{data.profile.industry}</span>
                      </div>
                    </div>
                    {/* Country */}
                    <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 hover:border-slate-300 dark:hover:border-slate-800/50 transition-all">
                      <div className="hidden sm:flex p-2.5 rounded-lg bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/15 shrink-0">
                        <Globe className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-black">Country</span>
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">{data.profile.country}</span>
                      </div>
                    </div>
                    {/* Website */}
                    <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 hover:border-slate-300 dark:hover:border-slate-800/50 transition-all">
                      <div className="hidden sm:flex p-2.5 rounded-lg bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/15 shrink-0">
                        <ExternalLink className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-black">Website</span>
                        {data.profile.website !== "Not Available" && data.profile.website !== "N/A" ? (
                          <a
                            href={data.profile.website}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 transition-colors inline-flex items-center gap-1 mt-0.5 truncate"
                          >
                            <span>Visit Website</span>
                            <ExternalLink size={12} className="shrink-0" />
                          </a>
                        ) : (
                          <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-300 mt-0.5 block">N/A</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-slate-100 dark:border-[#242424]">
                    <ExpandableDescription
                      description={data.profile.description}
                      maxSentences={5}
                      className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed"
                      emptyText="No description available."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  {/* Statistics Grid */}
                  <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-2xl backdrop-blur-xl space-y-4">
                    <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-300 tracking-wider border-b border-slate-100 dark:border-[#242424] pb-2.5 mb-2">
                      Key Ratios & Statistics
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono">
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><TrendingUp size={12} className="text-blue-500 dark:text-blue-400" /> Market Cap</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.marketCap, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Layers size={12} className="text-indigo-500 dark:text-indigo-400" /> EV</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.enterpriseValue, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Users size={12} className="text-purple-500 dark:text-purple-400" /> Shares Out.</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.sharesOutstanding)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><DollarSign size={12} className="text-emerald-500 dark:text-emerald-400" /> Price to Book</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.priceToBook)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Activity size={12} className="text-blue-600 dark:text-blue-500" /> Forward PE</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.forwardPe)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Activity size={12} className="text-teal-500 dark:text-teal-400" /> Enterprise / EBITDA</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.enterpriseToEbitda)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Activity size={12} className="text-pink-500 dark:text-pink-400" /> Beta</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.beta)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><DollarSign size={12} className="text-yellow-600 dark:text-yellow-500" /> Price to Sales</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.statistics.priceToSales)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Financial Health Grid */}
                  <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-2xl backdrop-blur-xl space-y-4">
                    <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-350 tracking-wider border-b border-slate-100 dark:border-[#242424] pb-2.5 mb-2">
                      Financial Condition
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono">
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><DollarSign size={12} className="text-emerald-500 dark:text-emerald-400" /> Total Cash</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.financialHealth.cash, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Briefcase size={12} className="text-rose-500 dark:text-rose-400" /> Total Debt</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.financialHealth.debt, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><TrendingUp size={12} className="text-blue-500 dark:text-blue-400" /> Revenue</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.financialHealth.revenue, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Activity size={12} className="text-indigo-500 dark:text-indigo-400" /> EBITDA</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.financialHealth.ebitda, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Activity size={12} className="text-yellow-600 dark:text-yellow-500" /> Oper. Margin</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.financialHealth.operatingMargin * 100, false, true)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-[#242424]/60 hover:bg-slate-50 dark:hover:bg-slate-800/15 px-2 rounded-lg transition-all">
                        <span className="text-slate-500 font-sans flex items-center gap-2"><Activity size={12} className="text-pink-500 dark:text-pink-400" /> Prof. Margin</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{formatVal(data.financialHealth.profitMargin * 100, false, true)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}



            {/* ANALYST TARGETS */}
            {activeTab === "analysts" && data && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Panel 1: Rating Metrics & Consensus Gauge */}
                  <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-md relative overflow-hidden">
                    <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-350 border-b border-slate-100 dark:border-[#242424] pb-2 mb-6 tracking-wider">
                      Analyst Recommendation Rating
                    </h4>

                    <div className="flex items-center justify-between mb-8">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-black block">Consensus Rating</span>
                        <span className="text-3xl font-black text-slate-900 dark:text-white mt-1 block capitalize font-sans">
                          {data.analysts.recommendationKey && data.analysts.recommendationKey.toLowerCase() !== "none" ? data.analysts.recommendationKey : "N/A"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-black block">Mean Score (1-5)</span>
                        <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block font-mono">
                          {typeof data.analysts.recommendationMean === 'number' && data.analysts.recommendationMean > 0
                            ? data.analysts.recommendationMean.toFixed(2)
                            : "N/A"}
                        </span>
                      </div>
                    </div>

                    {/* Consensus Gauge Track */}
                    {typeof data.analysts.recommendationMean === 'number' && data.analysts.recommendationMean > 0 && (
                      <div className="space-y-4 mb-6">
                        <div className="consensus-gauge-track relative h-2.5 bg-gradient-to-r from-emerald-500 via-yellow-400 to-rose-500 rounded-full w-full shadow-inner border border-black/10 dark:border-white/10">
                          {/* Glowing Pointer */}
                          <div
                            className="absolute -top-1.5 -ml-2.5 w-5 h-5 bg-white border-2 border-[#242424] dark:border-slate-950 rounded-full shadow-lg shadow-black/30 flex items-center justify-center transition-all duration-500 z-10"
                            style={{ left: `${Math.max(0, Math.min(100, ((data.analysts.recommendationMean - 1) / 4) * 100))}%` }}
                          >
                            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                          </div>
                        </div>
                        <div className="flex justify-between text-[9px] text-slate-500 font-black uppercase tracking-wider">
                          <span>Strong Buy (1.0)</span>
                          <span>Hold (3.0)</span>
                          <span>Strong Sell (5.0)</span>
                        </div>
                      </div>
                    )}

                    <div className="bg-slate-50 dark:bg-[#141414] p-4 rounded-xl border border-slate-200/80 dark:border-[#242424] flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider block">Coverage Pool</span>
                        <span className="text-slate-600 dark:text-slate-300 text-xs mt-0.5 block font-sans">Based on professional analyst evaluations</span>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{data.analysts.numberOfAnalysts || 0}</span>
                        <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider block">Analysts</span>
                      </div>
                    </div>
                  </div>

                  {/* Panel 2: Price Targets Spectrum */}
                  {(() => {
                    const low = Number(data.analysts.targetLow);
                    const high = Number(data.analysts.targetHigh);
                    const current = Number(data.statistics.price);
                    const median = Number(data.analysts.targetMedian);
                    const mean = Number(data.analysts.targetMeanPrice);
                    const refTarget = mean > 0 ? mean : median;
                    const impliedPct = current > 0 && refTarget > 0 ? ((refTarget - current) / current) * 100 : null;

                    const hasSpectrum = !isNaN(low) && !isNaN(high) && !isNaN(current) && low > 0 && high >= low;
                    let currentPct = 50, lowPct = 15, medianPct = 50, highPct = 85;
                    if (hasSpectrum) {
                      const rawMin = Math.min(low, current > 0 ? current : low);
                      const rawMax = Math.max(high, current > 0 ? current : high);
                      const span = rawMax - rawMin || rawMax * 0.1 || 1;
                      const pad = span * 0.08;
                      const minVal = rawMin - pad;
                      const range = rawMax + pad - minVal || 1;
                      const getPct = (val: number) => Math.max(2, Math.min(98, ((val - minVal) / range) * 100));
                      currentPct = current > 0 ? getPct(current) : 50;
                      lowPct = getPct(low);
                      medianPct = median > 0 ? getPct(median) : (lowPct + highPct) / 2;
                      highPct = getPct(high);
                    }

                    return (
                      <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-md space-y-5">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#242424] pb-3">
                          <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                            Price Target Thresholds
                          </h4>
                          {impliedPct !== null && (
                            <span
                              className={`text-[11px] font-bold font-mono px-2 py-0.5 rounded-md border ${
                                impliedPct >= 0
                                  ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                                  : "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
                              }`}
                            >
                              {impliedPct >= 0 ? "+" : ""}{impliedPct.toFixed(1)}% vs {mean > 0 ? "Mean" : "Median"}
                            </span>
                          )}
                        </div>

                        {/* Price Targets Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          {[
                            { label: "Low", value: formatVal(data.analysts.targetLow, true) },
                            { label: "Median", value: formatVal(data.analysts.targetMedian, true) },
                            { label: "Mean", value: formatVal(data.analysts.targetMeanPrice, true) },
                            { label: "High", value: formatVal(data.analysts.targetHigh, true) },
                          ].map((item) => (
                            <div
                              key={item.label}
                              className="bg-slate-50 dark:bg-[#141414] p-3 sm:p-3.5 rounded-xl border border-slate-200/80 dark:border-[#242424] text-left sm:text-center"
                            >
                              <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider block">
                                {item.label}
                              </span>
                              <span className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white block mt-1">
                                {item.value}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Price Target spectrum visualization */}
                        {hasSpectrum && (
                          <div className="pt-4 border-t border-slate-100 dark:border-[#242424] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {current > 0 && (
                                <span className="target-current-chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold font-mono">
                                  <span className="ownership-bar-inst w-2 h-2 rounded-full shrink-0" />
                                  <span>Current: {formatVal(current, true)}</span>
                                </span>
                              )}
                              {current > 0 && (
                                <span
                                  className={`text-[11px] font-semibold ${
                                    current < low
                                      ? "text-rose-600 dark:text-rose-400"
                                      : current > high
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-slate-500 dark:text-slate-400"
                                  }`}
                                >
                                  {current < low
                                    ? `${(((low - current) / low) * 100).toFixed(1)}% below low target`
                                    : current > high
                                      ? `${(((current - high) / high) * 100).toFixed(1)}% above high target`
                                      : "Within analyst target range"}
                                </span>
                              )}
                            </div>

                            <div className="relative h-6 flex items-center">
                              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden" />
                              <div
                                className="target-range-track absolute h-2 rounded-full pointer-events-none"
                                style={{
                                  left: `${lowPct}%`,
                                  width: `${Math.max(2, highPct - lowPct)}%`,
                                }}
                              />
                              {current > 0 && (
                                <div
                                  className="target-current-dot absolute w-4 h-4 rounded-full -translate-x-1/2 z-10 transition-all duration-300"
                                  style={{ left: `${currentPct}%` }}
                                  title={`Current: ${formatVal(current, true)}`}
                                />
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                              <div className="text-left">
                                <span className="text-[9px] font-sans font-bold uppercase text-slate-400 block">Low</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">{formatVal(low, true)}</span>
                              </div>
                              {median > 0 && Math.abs(high - low) >= 0.01 * median && (
                                <div className="text-center">
                                  <span className="text-[9px] font-sans font-bold uppercase text-slate-400 block">Median</span>
                                  <span className="font-bold text-slate-800 dark:text-slate-200">{formatVal(median, true)}</span>
                                </div>
                              )}
                              <div className="text-right">
                                <span className="text-[9px] font-sans font-bold uppercase text-emerald-600 dark:text-emerald-400 block">High</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatVal(high, true)}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* MARKET SENTIMENT */}
            {activeTab === "sentiment" && data && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Sentiment Score Card */}
                  <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-md flex flex-col items-center justify-center relative overflow-hidden">

                    <span className="text-xs font-black uppercase text-slate-500 mt-2">Sentiment Score</span>

                    {sentimentLoading ? (
                      <div className="py-6 flex flex-col items-center gap-3">
                        <Loader2 className="w-8 h-8 text-blue-600 dark:text-blue-600 animate-spin" />
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">Analyzing with AI...</span>
                      </div>
                    ) : (
                      <>
                        <span className="text-5xl font-black text-slate-900 dark:text-white mt-4 font-mono">{sentiment.score}%</span>
                        <div className="flex items-center gap-2 mt-3">
                          <span className={`text-sm font-black uppercase tracking-wide ${sentiment.label === "Bullish" ? "text-emerald-600 dark:text-emerald-400" : sentiment.label === "Bearish" ? "text-rose-600 dark:text-rose-400" : "text-amber-500"
                            }`}>
                            {sentiment.label}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Sentiment Analysis Parameters */}
                  <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-md md:col-span-2 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#242424] pb-2">
                      <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-350 tracking-wider flex items-center gap-2">
                        <Activity className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                        Sentiment Analysis Parameters
                      </h4>
                      {sentimentLoading && (
                        <span className="text-[10px] text-blue-600 dark:text-blue-600 font-mono flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" /> Live AI Analysis
                        </span>
                      )}
                    </div>

                    {sentimentLoading ? (
                      <div className="py-8 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400 text-xs">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-600" />
                        <span>Querying real-time AI sentiment drivers for {symbol}...</span>
                      </div>
                    ) : (
                      <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-350">
                        {sentiment.reasons && sentiment.reasons.length > 0 ? (
                          sentiment.reasons.map((reason: string, i: number) => (
                            <li key={i} className="flex items-start gap-2.5 leading-relaxed bg-slate-50 dark:bg-[#141414] p-3 rounded-xl border border-slate-200/80 dark:border-[#242424]">
                              <span className="ownership-bar-inst h-1.5 w-1.5 rounded-full mt-1.5 shrink-0" />
                              <span className="text-slate-800 dark:text-slate-200">{reason}</span>
                            </li>
                          ))
                        ) : (
                          <li className="text-slate-500 italic py-2">No key sentiment drivers detected for this asset currently.</li>
                        )}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* OWNERSHIP TAB */}
            {activeTab === "ownership" && data && (
              <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-md space-y-5 sm:space-y-6">
                <h3 className="text-xs font-black uppercase text-slate-500 dark:text-slate-300 border-b border-slate-100 dark:border-[#242424] pb-3 tracking-wider">
                  Share Ownership Breakdown
                </h3>

                {(() => {
                  const inst = Number(data.ownership.institutionOwnership) * 100 || 0;
                  const insider = Number(data.ownership.insiderOwnership) * 100 || 0;
                  const retail = Math.max(0, 100 - (inst + insider));
                  const instFloat = Number(data.ownership.institutionsFloatPercentHeld) * 100 || 0;
                  const instCount = data.ownership.institutionsCount || "N/A";

                  return (
                    <div className="space-y-5 sm:space-y-6">
                      {/* Visual Progress Bar Chart */}
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider">
                          <span>Holding Distribution</span>
                          <span>Total: 100%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-[#0A0A0A] rounded-full h-3 flex overflow-hidden border border-slate-200 dark:border-[#242424]">
                          {inst > 0 && (
                            <div style={{ width: `${inst}%` }} className="ownership-bar-inst h-full transition-all duration-500" title={`Institutions: ${inst.toFixed(2)}%`} />
                          )}
                          {insider > 0 && (
                            <div style={{ width: `${insider}%` }} className="ownership-bar-insider h-full transition-all duration-500" title={`Insiders: ${insider.toFixed(2)}%`} />
                          )}
                          {retail > 0 && (
                            <div style={{ width: `${retail}%` }} className="ownership-bar-retail h-full transition-all duration-500" title={`Retail/Public: ${retail.toFixed(2)}%`} />
                          )}
                        </div>

                        {/* Legend */}
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[11px] sm:text-[10px] font-bold text-slate-600 dark:text-slate-400">
                          <span className="flex items-center gap-1.5">
                            <span className="ownership-bar-inst w-2.5 h-2.5 inline-block rounded-full shrink-0" />
                            Institutions ({inst.toFixed(2)}%)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="ownership-bar-insider w-2.5 h-2.5 inline-block rounded-full shrink-0" />
                            Corporate Insiders ({insider.toFixed(2)}%)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="ownership-bar-retail w-2.5 h-2.5 inline-block rounded-full shrink-0" />
                            Retail & Public ({retail.toFixed(2)}%)
                          </span>
                        </div>
                      </div>

                      {/* Detailed Statistics Cards */}
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                        <div className="bg-slate-50 dark:bg-[#141414] p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-[#242424] flex flex-col justify-between">
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider leading-tight">Institutional Holdings</span>
                          <span className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white font-mono mt-2 sm:mt-3">{inst > 0 ? `${inst.toFixed(2)}%` : "N/A"}</span>
                        </div>

                        <div className="bg-slate-50 dark:bg-[#141414] p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-[#242424] flex flex-col justify-between">
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider leading-tight">Insider Holdings</span>
                          <span className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white font-mono mt-2 sm:mt-3">{insider > 0 ? `${insider.toFixed(2)}%` : "N/A"}</span>
                        </div>

                        <div className="bg-slate-50 dark:bg-[#141414] p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-[#242424] flex flex-col justify-between">
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider leading-tight">Retail & Public</span>
                          <span className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white font-mono mt-2 sm:mt-3">{retail > 0 ? `${retail.toFixed(2)}%` : "N/A"}</span>
                        </div>

                        <div className="bg-slate-50 dark:bg-[#141414] p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-[#242424] flex flex-col justify-between">
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider leading-tight">Institutional Float / Count</span>
                          <span className="text-xs font-black text-slate-700 dark:text-slate-300 font-mono mt-2 sm:mt-3 block leading-tight">
                            Float: {instFloat > 0 ? `${instFloat.toFixed(2)}%` : "N/A"}<br />
                            Holders: {instCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
            {/* CALENDAR EVENTS TAB */}
            {activeTab === "events" && data && (
              <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-md space-y-5">
                <div className="border-b border-slate-100 dark:border-[#242424] pb-3 flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                    Calendar Events &amp; Estimates
                  </h3>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
                  {/* Col 1: Date Timeline / Cards */}
                  <div className="lg:col-span-1 space-y-3">
                    <h4 className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider">Upcoming Schedule</h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                      {renderCalendarCard(
                        data.events.earnings?.earningsDate?.[0],
                        "Earnings Date",
                        "Expected financial results release",
                        "blue"
                      )}
                      {renderCalendarCard(
                        data.events.exDividendDate,
                        "Ex-Dividend Date",
                        "Dividend eligibility cut-off",
                        "purple"
                      )}
                    </div>
                  </div>

                  {/* Col 2: EPS Estimates */}
                  <div className="lg:col-span-1">
                    {renderRangeTrack(
                      "EPS Estimate",
                      data.events.earnings?.earningsAverage,
                      data.events.earnings?.earningsLow,
                      data.events.earnings?.earningsHigh,
                      true
                    )}
                  </div>

                  {/* Col 3: Revenue Estimates */}
                  <div className="lg:col-span-1">
                    {renderRangeTrack(
                      "Revenue Estimate",
                      data.events.earnings?.revenueAverage,
                      data.events.earnings?.revenueLow,
                      data.events.earnings?.revenueHigh,
                      true
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TECHNICALS TAB */}
            {activeTab === "technicals" && data && (
              <div className="space-y-6">
                {/* Consensus Gauge Card */}
                {(() => {
                  const price = meta?.price || Number(data.statistics?.price) || 0;
                  const rsi = Number(data.technicals?.rsi) || 50;
                  const macd = Number(data.technicals?.macd) || 0;
                  const macdSignal = Number(data.technicals?.macdSignal) || Number(data.technicals?.signal) || 0;

                  let buyCount = 0;
                  let sellCount = 0;
                  let neutralCount = 0;

                  // RSI
                  if (rsi < 30) buyCount++;
                  else if (rsi > 70) sellCount++;
                  else neutralCount++;



                  // MACD
                  if (macd !== 0 || macdSignal !== 0) {
                    if (macd > macdSignal) buyCount++;
                    else sellCount++;
                  }

                  const high = Number(data.statistics?.dayHigh) || Number(data.statistics?.fiftyTwoWeekHigh) || price;
                  const low = Number(data.statistics?.dayLow) || Number(data.statistics?.fiftyTwoWeekLow) || price;
                  const close = Number(data.statistics?.previousClose) || price;

                  const hasKeyLevels = price > 0 && high > 0 && low > 0;
                  let PP = 0, R1 = 0, S1 = 0, R2 = 0, S2 = 0;
                  let keyVerdict = "Neutral";
                  let verdictBadgeColor = "text-slate-400 bg-slate-500/10 border-slate-500/20";

                  if (hasKeyLevels) {
                    PP = (high + low + close) / 3;
                    R1 = (2 * PP) - low;
                    S1 = (2 * PP) - high;
                    R2 = PP + (high - low);
                    S2 = PP - (high - low);

                    if (price > R1) {
                      keyVerdict = "Bullish";
                      verdictBadgeColor = "text-emerald-450 bg-emerald-500/10 border-emerald-500/20";
                    } else if (price < S1) {
                      keyVerdict = "Bearish";
                      verdictBadgeColor = "text-rose-455 bg-rose-500/10 border-rose-500/20";
                    } else {
                      keyVerdict = "Neutral";
                      verdictBadgeColor = "text-amber-450 bg-amber-500/10 border-amber-500/20";
                    }
                  }

                  let summaryVerdict = "NEUTRAL";
                  let verdictColor = "bg-slate-50 dark:bg-[#111111] border-slate-200 dark:border-[#242424] text-slate-800 dark:text-slate-300";

                  if (buyCount === 2) {
                    summaryVerdict = "STRONG BUY";
                    verdictColor = "bg-emerald-50 dark:bg-[#111111] border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-400";
                  } else if (buyCount === 1 && sellCount === 0) {
                    summaryVerdict = "BUY";
                    verdictColor = "bg-blue-50 dark:bg-[#111111] border-blue-200 dark:border-blue-600/40 text-blue-700 dark:text-blue-500";
                  } else if (sellCount === 2) {
                    summaryVerdict = "STRONG SELL";
                    verdictColor = "bg-rose-50 dark:bg-[#111111] border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-400";
                  } else if (sellCount === 1 && buyCount === 0) {
                    summaryVerdict = "SELL";
                    verdictColor = "bg-orange-50 dark:bg-[#111111] border-orange-200 dark:border-orange-500/40 text-orange-700 dark:text-orange-400";
                  }

                  const totalSignals = buyCount + sellCount + neutralCount;

                  return (
                    <div className="space-y-6">
                      {/* Summary Banner */}
                      <div className={`border rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm dark:shadow-md ${verdictColor}`}>
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider leading-none">Consensus Verdict</span>
                          <h4 className="text-2xl font-black mt-2 tracking-tight">{summaryVerdict}</h4>
                        </div>
                        <div className="flex items-center gap-6">
                          <div className="text-center">
                            <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider">Buy</span>
                            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono block mt-0.5">{buyCount}</span>
                          </div>
                          <div className="text-center border-l border-slate-200 dark:border-[#242424] pl-6">
                            <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider">Neutral</span>
                            <span className="text-lg font-black text-slate-600 dark:text-slate-400 font-mono block mt-0.5">{neutralCount}</span>
                          </div>
                          <div className="text-center border-l border-slate-200 dark:border-[#242424] pl-6">
                            <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider">Sell</span>
                            <span className="text-lg font-black text-rose-600 dark:text-rose-400 font-mono block mt-0.5">{sellCount}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-6">
                        {/* Oscillators */}
                        <div className="w-full">
                          <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-md space-y-6">
                            <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-355 border-b border-slate-100 dark:border-[#242424] pb-3 tracking-wider">
                              Oscillators
                            </h4>

                            {/* RSI (14) */}
                            <div className="space-y-2.5">
                              <div className="flex justify-between text-xs font-mono">
                                <span className="text-slate-600 dark:text-slate-400 font-sans font-bold">RSI (14)</span>
                                <span className={`font-black ${rsi < 30 ? "text-emerald-600 dark:text-emerald-400" : rsi > 70 ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-200"}`}>
                                  {rsi.toFixed(2)} ({rsi < 30 ? "Oversold" : rsi > 70 ? "Overbought" : "Neutral"})
                                </span>
                              </div>
                              <div className="relative w-full rounded-full h-2.5 overflow-visible" style={{ backgroundColor: "rgba(148, 163, 184, 0.3)" }}>
                                <div className="absolute inset-0 rounded-full overflow-hidden flex">
                                  <div className="w-[30%] h-full bg-emerald-500/80 dark:bg-emerald-500/70" />
                                  <div className="w-[40%] h-full" style={{ backgroundColor: "rgba(148, 163, 184, 0.45)" }} />
                                  <div className="w-[30%] h-full bg-rose-500/80 dark:bg-rose-500/70" />
                                </div>
                                <div
                                  style={{ left: `${Math.min(97, Math.max(3, rsi))}%` }}
                                  className="absolute -translate-x-1/2 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-white rounded-full z-10 pointer-events-none"
                                />
                              </div>
                              <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                                <span>Oversold (30)</span>
                                <span>Neutral</span>
                                <span>Overbought (70)</span>
                              </div>
                            </div>

                            {/* MACD */}
                            <div className="space-y-4 pt-2">
                              <div className="flex justify-between text-xs font-mono">
                                <span className="text-slate-600 dark:text-slate-500 font-sans font-bold">MACD Crossover</span>
                                <span className={`font-black ${macd > macdSignal ? "text-emerald-600 dark:text-emerald-450" : "text-rose-600 dark:text-rose-455"}`}>
                                  {macd > macdSignal ? "Bullish Crossover" : "Bearish Crossover"}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-3 sm:gap-4 text-center font-mono">
                                <div className="bg-slate-50 dark:bg-[#0A0A0A] p-3 rounded-xl border border-slate-200/80 dark:border-[#242424]">
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider block">Value</span>
                                  <span className="text-sm font-black text-slate-800 dark:text-slate-200 block mt-1">{macd.toFixed(3)}</span>
                                </div>
                                <div className="bg-slate-50 dark:bg-[#0A0A0A] p-3 rounded-xl border border-slate-200/80 dark:border-[#242424]">
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider block">Signal</span>
                                  <span className="text-sm font-black text-slate-800 dark:text-slate-200 block mt-1">{macdSignal.toFixed(3)}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Major Key Levels (Structural Levels) - Rendered full-width below oscillators and MAs */}
                      {hasKeyLevels ? (
                        <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-6 shadow-sm dark:shadow-md space-y-4 w-full">
                          <div className="flex justify-between items-center border-b border-slate-100 dark:border-[#242424] pb-3">
                            <h4 className="text-xs font-black uppercase text-slate-500 dark:text-slate-355 tracking-wider">
                              Major Key Levels (Structural Levels)
                            </h4>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${verdictBadgeColor}`}>
                              {keyVerdict}
                            </span>
                          </div>

                                <div className="space-y-2 pt-2">
                                  {[
                                    { label: "R2 (Resistance 2)", value: R2, textClass: "text-rose-600 dark:text-rose-455", bgClass: "hover:bg-rose-500/5" },
                                    { label: "R1 (Resistance 1)", value: R1, textClass: "text-rose-500 dark:text-rose-400", bgClass: "hover:bg-rose-500/5" },
                                    { label: "PP (Pivot Point)", value: PP, textClass: "text-blue-600 dark:text-blue-400", bgClass: "bg-blue-500/5 border border-blue-500/10" },
                                    { label: "S1 (Support 1)", value: S1, textClass: "text-emerald-600 dark:text-emerald-455", bgClass: "hover:bg-emerald-500/5" },
                                    { label: "S2 (Support 2)", value: S2, textClass: "text-emerald-500 dark:text-emerald-400", bgClass: "hover:bg-emerald-500/5" },
                                  ].map((lvl, idx) => {
                                    const isAbove = price >= lvl.value;
                                    return (
                                      <div
                                        key={idx}
                                        className={`flex justify-between items-center px-3 py-1.5 rounded-xl transition-all duration-200 ${lvl.bgClass}`}
                                      >
                                        <span className={`font-sans font-bold text-xs ${lvl.textClass}`}>{lvl.label}</span>
                                        <div className="flex items-center gap-3 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                                          <span>{formatVal(lvl.value, true)}</span>
                                          <span className={`text-[10px] font-sans px-2 py-0.5 rounded-full ${isAbove ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                                            {isAbove ? "Above" : "Below"}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                        </div>
                      ) : (
                        <div className="bg-[#111111] border border-[#242424] rounded-2xl p-6 shadow-md text-center text-xs text-slate-500 py-8 w-full">
                          No price data available to compute pivot levels.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* PERFORMANCE COMPARISON TAB */}
            {activeTab === "performance" && meta && (
              <div className="space-y-6">
                {/* Performance Summary Banner */}
                {(() => {
                  const p1y = meta.performance?.["1Y"];
                  const p5y = meta.performance?.["5Y"];
                  const pAll = meta.performance?.["All Time"];

                  const primaryGrowth = p5y ?? p1y ?? pAll ?? 0;

                  return (
                    <div className={`border rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm dark:shadow-md transition-all duration-300 ${primaryGrowth >= 0
                        ? "bg-emerald-50/60 dark:bg-[#111111] border-emerald-200 dark:border-emerald-500/30"
                        : "bg-rose-50/60 dark:bg-[#111111] border-rose-200 dark:border-rose-500/30"
                      }`}>
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider block">Return Analysis</span>
                        <h4 className="text-xl font-black text-slate-900 dark:text-slate-200">
                          {primaryGrowth >= 20
                            ? "Exceptional Long-Term Growth"
                            : primaryGrowth >= 0
                              ? "Steady Wealth Growth"
                              : "Undergoing Asset Consolidation"}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed mt-1">
                          This asset has delivered a cumulative return of <span className={`font-bold ${primaryGrowth >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{primaryGrowth >= 0 ? "+" : ""}{primaryGrowth.toFixed(1)}%</span> over the multi-year cycle.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:flex gap-3 sm:gap-4 w-full md:w-auto shrink-0 font-mono">
                        <div className="bg-white dark:bg-[#141414] p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-[#242424] text-center sm:min-w-[110px] shadow-sm dark:shadow-none">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider block">1-Year Return</span>
                          <span className={`text-sm sm:text-base font-black block mt-1 ${p1y >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                            {p1y != null ? `${p1y >= 0 ? "+" : ""}${p1y.toFixed(2)}%` : "N/A"}
                          </span>
                        </div>
                        <div className="bg-white dark:bg-[#141414] p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-[#242424] text-center sm:min-w-[110px] shadow-sm dark:shadow-none">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider block">5-Year Return</span>
                          <span className={`text-sm sm:text-base font-black block mt-1 ${p5y >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                            {p5y != null ? `${p5y >= 0 ? "+" : ""}${p5y.toFixed(2)}%` : "N/A"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Return Horizon Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
                  {[
                    { label: "1D", key: "1D" },
                    { label: "1W", key: "1W" },
                    { label: "3M", key: "3M" },
                    { label: "6M", key: "6M" },
                    { label: "YTD", key: "YTD" },
                    { label: "1Y", key: "1Y" },
                    { label: "5Y", key: "5Y" },
                    { label: "All Time", key: "All Time" }
                  ].map((item, idx) => {
                    const val = meta.performance?.[item.key];
                    const hasVal = val !== undefined && val !== null;
                    const isPositive = val >= 0;

                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-2xl border transition-all duration-300 flex flex-col justify-between h-28 relative overflow-hidden group shadow-sm dark:shadow-none ${hasVal
                            ? isPositive
                              ? "bg-emerald-50/40 dark:bg-emerald-500/[0.02] border-emerald-200 dark:border-emerald-950/60 hover:border-emerald-400 dark:hover:border-emerald-500/30 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/[0.04]"
                              : "bg-rose-50/40 dark:bg-rose-500/[0.02] border-rose-200 dark:border-rose-950/60 hover:border-rose-400 dark:hover:border-rose-500/30 hover:bg-rose-50/70 dark:hover:bg-rose-500/[0.04]"
                            : "bg-slate-50 dark:bg-[#0A0A0A]/30 border-slate-200 dark:border-[#242424] text-slate-400 dark:text-slate-655"
                          }`}
                      >
                        {/* Period label */}
                        <div className="flex justify-between items-center z-10">
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider">{item.label}</span>
                          {hasVal && (
                            <span className={`text-[10px] font-bold ${isPositive ? "text-emerald-600 dark:text-emerald-455" : "text-rose-600 dark:text-rose-455"}`}>
                              {isPositive ? "▲" : "▼"}
                            </span>
                          )}
                        </div>

                        {/* Visual bar/track of performance magnitude */}
                        {hasVal && (
                          <div className="w-full bg-slate-200 dark:bg-[#0A0A0A]/80 rounded-full h-1 my-1 overflow-hidden border border-slate-300/60 dark:border-[#242424]">
                            <div
                              className={`h-full rounded-full ${isPositive ? "bg-emerald-500" : "bg-rose-500"}`}
                              style={{ width: `${Math.min(100, Math.abs(val) * (item.key === "1D" || item.key === "1W" ? 10 : 1))}%` }}
                            />
                          </div>
                        )}

                        {/* Value */}
                        <div className="z-10 mt-auto">
                          <span className={`text-sm font-mono font-black block tracking-tight ${hasVal ? (isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400") : "text-slate-400 dark:text-slate-600"
                            }`}>
                            {hasVal ? `${isPositive ? "+" : ""}${val.toFixed(2)}%` : "N/A"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* NEWS TAB */}
            {activeTab === "news" && data && (
              (() => {
                const newsItems = (data.news || []).slice(0, 10);
                const leftColNews = newsItems.slice(0, 5);
                const rightColNews = newsItems.slice(5, 10);

                const renderNewsTable = (items: any[]) => (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] shadow-sm dark:shadow-md">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-[#242424] bg-slate-50 dark:bg-[#141414]">
                          <th className="px-5 py-3 text-[10px] uppercase font-black tracking-wider text-slate-500">Headline</th>
                          <th className="px-4 py-3 text-[10px] uppercase font-black tracking-wider text-slate-500 w-16 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-900/60">
                        {items.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-950/40 transition-colors">
                            <td className="px-5 py-3.5 align-middle space-y-1">
                              <span className="text-[9px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                                {item.publisher || "General News"}
                              </span>
                              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-200 line-clamp-1 leading-snug">
                                {item.title}
                              </h4>
                              <p className="text-[10px] text-slate-600 dark:text-slate-400 line-clamp-1 font-normal leading-relaxed">
                                {item.summary || item.title}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 align-middle text-center">
                              <a
                                href={item.link}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 hover:text-blue-700 dark:hover:text-blue-300 transition-all shadow-sm dark:shadow-none"
                                title="Read Article"
                              >
                                <ExternalLink size={12} className="stroke-[2.5]" />
                              </a>
                            </td>
                          </tr>
                        ))}
                        {items.length === 0 && (
                          <tr>
                            <td colSpan={2} className="px-4 py-8 text-center text-xs text-slate-500">
                              No articles found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                );

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <h4 className="text-[10px] text-slate-500 uppercase font-black tracking-wider pl-1">Latest Coverage</h4>
                      {renderNewsTable(leftColNews)}
                    </div>
                    <div className="space-y-3">
                      <h4 className="text-[10px] text-slate-500 uppercase font-black tracking-wider pl-1">Market Sentiment</h4>
                      {renderNewsTable(rightColNews)}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}
      </div>
    </div>
  );
}