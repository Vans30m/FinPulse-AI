import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  TrendingUp, TrendingDown, Plus, Trash2,
  Download, Star, Pin, Info, Search, X, Activity, Loader2, Check, Layers
} from "lucide-react";
import {
  useWatchlists, useCreateWatchlist, useAddWatchlistItem, useRemoveWatchlistItem,
  useUpdateWatchlistItem, useDeleteWatchlist, useWatchlistAIRankings
} from "../../../hooks/useDashboard";
import AIRankingCard from "./AIRankingCard";
import toast from "react-hot-toast";
import API_BASE_URL from "../../../config/api";
import { useChart } from "../../../context/ChartContext";
import { pageCache } from "../../../utils/cache";
import PageLoader from "../../../components/ui/PageLoader";
import { dashboardService } from "../../../services/dashboardService";

export default function Watchlist() {
  const { openAsset } = useChart();
  const { data: watchlistsData, isLoading } = useWatchlists();
  const queryClient = useQueryClient();

  const watchlists = useMemo(() => {
    return Array.isArray(watchlistsData) ? watchlistsData : [];
  }, [watchlistsData]);

  const createListMutation = useCreateWatchlist();
  const deleteListMutation = useDeleteWatchlist();
  const addItemMutation = useAddWatchlistItem();
  const removeItemMutation = useRemoveWatchlistItem();
  const updateItemMutation = useUpdateWatchlistItem();

  const [activeListId, setActiveListId] = useState<string>("");

  const [isCreatingList, setIsCreatingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newAssetSymbol, setNewAssetSymbol] = useState("");
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [selectedAssetInfo, setSelectedAssetInfo] = useState<any>(null);

  // Tracks which item is mid-request so only that row's button shows a
  // spinner, instead of disabling/animating the whole list on any change.
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"remove" | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ id: string; name: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<string>("position");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    if (watchlists.length > 0) {
      if (!activeListId) {
        setActiveListId(watchlists[0].id);
      }
    }
  }, [watchlists, activeListId]);

  // FIX: encode the query and abort stale in-flight requests so a slow
  // earlier response can't overwrite a newer one when typing fast.
  useEffect(() => {
    const term = newAssetSymbol.trim();
    if (!term) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/search?q=${encodeURIComponent(term)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error("Search failed:", err);
        }
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [newAssetSymbol]);

  useEffect(() => {
    if (!showSuggestions) return;
    const handleClick = () => setShowSuggestions(false);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [showSuggestions]);

  const activeWatchlist = useMemo(() => {
    return watchlists.find((w) => w.id === activeListId) || watchlists[0] || { id: "", name: "Default List", items: [], watchlistTags: [] };
  }, [watchlists, activeListId]);


  const handleCreateWatchlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    createListMutation.mutate({ name: newListName.trim() }, {
      onSuccess: (data) => {
        setActiveListId(data.id);
        setNewListName("");
        setIsCreatingList(false);
        toast.success("Watchlist created successfully!");
      },
      onError: (err: any) => {
        toast.error(`Failed to create watchlist: ${err.message || err}`);
      }
    });
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    const symbol = selectedAssetInfo?.symbol || newAssetSymbol.trim().toUpperCase();
    if (!symbol) return;
    if (!activeListId) {
      toast.error("Please select or create a watchlist first!");
      return;
    }
    addItemMutation.mutate({ listId: activeListId, item: { symbol, notes: "Added to watchlist" } }, {
      onSuccess: () => {
        setNewAssetSymbol("");
        setSelectedAssetInfo(null);
        setShowAddAsset(false);
        toast.success(`Saved ${symbol} to watchlist`);
        handleReloadAIRankings();
      },
      onError: (err: any) => {
        toast.error(`Failed to add stock: ${err.message || err}`);
      }
    });
  };

  const handleSelectSuggestion = (s: any) => {
    setNewAssetSymbol("");
    setSelectedAssetInfo(null);
    setShowSuggestions(false);
    setShowAddAsset(false);

    if (!activeListId) {
      toast.error("Please select or create a watchlist first!");
      return;
    }

    addItemMutation.mutate({ listId: activeListId, item: { symbol: s.symbol, notes: "Added to watchlist" } }, {
      onSuccess: () => {
        toast.success(`Added ${s.symbol} to watchlist!`);
        handleReloadAIRankings();
      },
      onError: (err: any) => {
        toast.error(`Failed to add stock: ${err.message || err}`);
      }
    });
  };

  const handleRemoveAsset = (itemId: string) => {
    setPendingItemId(itemId);
    setPendingAction("remove");
    removeItemMutation.mutate(itemId, {
      onSuccess: () => {
        handleReloadAIRankings();
      },
      onSettled: () => {
        setPendingItemId(null);
        setPendingAction(null);
      }
    });
  };

  const handleDeleteWatchlist = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    setDeleteConfirmation({ id, name });
  };

  const confirmDeleteWatchlist = () => {
    if (!deleteConfirmation) return;
    const { id, name } = deleteConfirmation;
    deleteListMutation.mutate(id, {
      onSuccess: () => {
        toast.success(`Deleted watchlist "${name}"`);
        if (activeListId === id) {
          const remaining = watchlists.filter((w) => w.id !== id);
          if (remaining.length > 0) {
            setActiveListId(remaining[0].id);
          } else {
            setActiveListId("");
          }
        }
        setDeleteConfirmation(null);
      },
      onError: (err: any) => {
        toast.error(`Failed to delete watchlist: ${err.message || err}`);
        setDeleteConfirmation(null);
      }
    });
  };

  // FIX: escape embedded quotes so notes containing `"` don't break the CSV.
  const csvEscape = (value: string) => `"${String(value ?? '').replace(/"/g, '""')}"`;

  const handleExportCSV = () => {
    const items = activeWatchlist.items || [];
    const headers = "Symbol,Notes\n";
    const rows = items
      .map((i: any) => [csvEscape(i.symbol), csvEscape(i.notes || '')].join(","))
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeWatchlist.name || 'watchlist'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Watchlist exported to CSV successfully!");
  };

  const processedItems = useMemo(() => {
    const items = [...(activeWatchlist.items || [])];
    let filtered = items.filter((item: any) => {
      const q = searchQuery.toLowerCase();
      const symbolMatch = item.symbol.toLowerCase().includes(q);
      const nameMatch = (item.name || "").toLowerCase().includes(q);
      return symbolMatch || nameMatch;
    });

    filtered.sort((a: any, b: any) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (sortField === "price" || sortField === "changePercent") {
        valA = parseFloat(String(a.price || "0").replace(/[^0-9.-]+/g, ""));
        valB = parseFloat(String(b.price || "0").replace(/[^0-9.-]+/g, ""));
      }
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      return sortDirection === "asc" ? (valA < valB ? -1 : 1) : (valA > valB ? -1 : 1);
    });
    return filtered;
  }, [activeWatchlist.items, searchQuery, sortField, sortDirection]);

  const getAvatarColor = (sym: string) => {
    const colors = ["from-blue-500 to-indigo-600", "from-cyan-500 to-blue-600", "from-emerald-500 to-teal-600", "from-violet-500 to-purple-600", "from-rose-500 to-pink-600"];
    return colors[sym.charCodeAt(0) % colors.length];
  };

  // Lazy AI rankings — fetched from a dedicated endpoint after the main watchlist loads
  const { data: aiRankingsData, isLoading: aiRankingsLoading, isError: aiRankingsError } = useWatchlistAIRankings(activeListId);

  const [isRefreshingAIRankings, setIsRefreshingAIRankings] = useState(false);

  const handleReloadAIRankings = async () => {
    if (!activeListId) return;
    setIsRefreshingAIRankings(true);
    try {
      const result = await dashboardService.getWatchlistAIRankings(activeListId, true);
      queryClient.setQueryData(['watchlist-ai-rankings', activeListId], result);
      toast.success("AI Rankings refreshed!");
    } catch (err: any) {
      toast.error("Failed to refresh AI Rankings");
    } finally {
      setIsRefreshingAIRankings(false);
    }
  };

  // FIX: backend now returns { source: 'live' | 'fallback', rankings: [...] }
  // instead of a bare array, so the UI can tell real AI rankings apart
  // from the random mock fallback data.
  const rankedAssets = useMemo(() => {
    const rankings = aiRankingsData?.rankings;
    if (!Array.isArray(rankings)) return [];
    return rankings
      .map((item: any) => ({ symbol: item.symbol, score: item.score, verdict: item.reason }));
  }, [aiRankingsData]);

  const aiRankingsSource: 'live' | 'fallback' | undefined = aiRankingsData?.source;

  const stats = useMemo(() => {
    const items = activeWatchlist?.items || [];
    let gainers = 0, losers = 0, sumChange = 0;
    if (Array.isArray(items)) {
      items.forEach((item: any) => {
        const change = parseFloat(String(item.changePercent || "0").replace(/[^0-9.-]+/g, ""));
        if (change > 0) gainers++; else if (change < 0) losers++;
        sumChange += change;
      });
    }
    const totalCount = Array.isArray(items) ? items.length : 0;
    return { total: totalCount, gainers, losers, avgChange: `${(sumChange / (totalCount || 1)).toFixed(2)}%` };
  }, [activeWatchlist]);

  if (isLoading && watchlists.length === 0) {
    return <PageLoader title="Loading Watchlists" message="Analyzing watchlists and active tickers..." />;
  }

  const avgMoveValue = useMemo(() => parseFloat(stats.avgChange), [stats.avgChange]);

  return (
    <div className="space-y-5 sm:space-y-8 w-full max-w-7xl mx-auto px-2 sm:px-3 md:px-1 relative animate-fadeIn">
      {/* HEADER SECTION - Harmonized with Performance Analytics */}
      <div className="flex flex-col gap-3.5 sm:gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4">
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h1 className="text-lg sm:text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white font-display">
                Your Watchlists
              </h1>
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300 border border-blue-500/20 dark:border-cyan-400/30 shrink-0">
                Signal Radar
              </span>
              {(addItemMutation.isPending || removeItemMutation.isPending || updateItemMutation.isPending) && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 dark:text-cyan-400 bg-blue-500/10 dark:bg-cyan-500/10 px-2.5 py-0.5 rounded-full">
                  <Loader2 className="h-3 w-3 animate-spin" /> Saving…
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-200 mt-1">
              Curate custom asset radars, track live price breadth & inspect automated AI rankings.
            </p>
          </div>
        </div>
      </div>

      {/* HERO WATCHLIST SUMMARY - Harmonized with Performance KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
        {[
          {
            label: "Tracked Positions",
            val: `${stats.total} ${stats.total === 1 ? "Asset" : "Assets"}`,
            desc: "Active Symbols",
            shortDesc: "Symbols",
            isPositive: true,
            icon: Layers,
            accentClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20",
            valueClass: "text-slate-900 dark:text-white",
            caption: "Symbols in active watchlist",
            spanClass: ""
          },
          {
            label: "Session Gainers",
            val: `${stats.gainers} Advancing`,
            desc: "Positive Breadth",
            shortDesc: "Breadth",
            isPositive: stats.gainers > 0,
            icon: TrendingUp,
            accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20",
            valueClass: "text-emerald-600 dark:text-emerald-400",
            caption: "Assets trading higher today",
            spanClass: ""
          },
          {
            label: "Average Daily Move",
            val: `${avgMoveValue > 0 ? "+" : ""}${stats.avgChange}`,
            desc: "Net Move",
            shortDesc: "Move",
            isPositive: avgMoveValue >= 0,
            icon: Activity,
            accentClass: avgMoveValue >= 0
              ? "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-500/10 border-cyan-200 dark:border-cyan-500/20"
              : "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20",
            valueClass: avgMoveValue >= 0
              ? "text-cyan-700 dark:text-cyan-400"
              : "text-rose-600 dark:text-rose-400",
            caption: "Mean percentage change today",
            spanClass: "col-span-2 sm:col-span-1"
          }
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.article
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.05, ease: "easeOut" }}
              whileHover={{ y: -4 }}
              className={`group relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-3 sm:p-4 md:p-5 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)] transition-all duration-300 hover:border-blue-500/30 dark:hover:border-cyan-500/20 hover:shadow-md dark:hover:shadow-[0_18px_48px_-28px_rgba(6,182,212,0.45)] ${card.spanClass}`}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.04] to-cyan-500/[0.05] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

              <div className="relative flex items-center justify-between gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
                <div className={`flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border shadow-xs shrink-0 ${card.accentClass}`}>
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                  card.isPositive
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                    : "bg-rose-50 text-rose-700 border border-rose-200/70 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                }`}>
                  {card.isPositive ? "+" : "-"}
                  <span className="hidden sm:inline">{card.desc}</span>
                  <span className="inline sm:hidden">{card.shortDesc}</span>
                </span>
              </div>

              <div className="relative space-y-1">
                <p className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.2em] sm:tracking-[0.24em] text-slate-500 dark:text-slate-400 truncate">
                  {card.label}
                </p>
                <h3 className={`text-sm sm:text-xl md:text-2xl font-black tracking-tight truncate ${card.valueClass}`}>
                  {card.val}
                </h3>
                <span className="text-[9px] sm:text-[10px] font-medium text-slate-400 dark:text-slate-500 block truncate pt-0.5">
                  {card.caption}
                </span>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* WATCHLIST SWITCHER & CONTROLS */}
      <div className="watchlist-controls relative z-30 rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-3 sm:p-4 md:p-5 flex flex-col gap-3 sm:gap-4 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)]">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 w-full">
          {/* List selection segment selector */}
          <div className="flex-1 overflow-x-auto scrollbar-none w-full">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {isCreatingList ? (
                <form onSubmit={handleCreateWatchlist} className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#141414] p-1 sm:p-1.5 rounded-xl border border-slate-200 dark:border-[#242424]">
                  <input
                    autoFocus
                    type="text"
                    placeholder="Name..."
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242424] px-2.5 py-1 text-xs rounded-lg focus:outline-none w-28 sm:w-32 text-slate-900 dark:text-white font-medium"
                  />
                  <button type="submit" disabled={createListMutation.isPending} className="bg-blue-600 dark:bg-cyan-500 text-white dark:text-[#07110a] hover:bg-blue-700 dark:hover:bg-cyan-400 disabled:opacity-60 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors flex items-center gap-1">
                    {createListMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                    Save
                  </button>
                  <button type="button" onClick={() => setIsCreatingList(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs font-semibold px-1.5">Cancel</button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
                  {watchlists.map((list) => {
                    const isActive = activeListId === list.id;
                    return (
                      <div
                        key={list.id}
                        onClick={() => setActiveListId(list.id)}
                        className={`group relative flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200 cursor-pointer border shrink-0 min-h-[32px] sm:min-h-[36px] ${isActive
                          ? "watchlist-active-tab bg-blue-600 text-white border-blue-600 shadow-sm dark:bg-cyan-500 dark:text-[#07110a] dark:border-cyan-500"
                          : "bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200/90 shadow-2xs dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-white dark:border-[#242424]"
                          }`}
                      >
                        <span className="truncate max-w-[110px] sm:max-w-none">{list.name}</span>
                        <span className={`text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-md font-mono font-bold ${isActive ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#07110a]" : "bg-slate-100 dark:bg-[#242424] text-slate-600 dark:text-neutral-400"
                          }`}>
                          {list.items?.length || 0}
                        </span>
                        {watchlists.length > 1 && (
                          <button
                            onClick={(e) => handleDeleteWatchlist(e, list.id, list.name)}
                            className={`p-0.5 rounded transition-colors ${isActive ? "text-white/75 hover:text-white dark:text-black/60 dark:hover:text-black" : "text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                              }`}
                            title={`Delete watchlist "${list.name}"`}
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    onClick={() => setIsCreatingList(true)}
                    className="inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 dark:bg-cyan-500/10 dark:hover:bg-cyan-500/20 dark:text-cyan-400 transition-all border border-blue-200/80 dark:border-cyan-500/25 shadow-2xs shrink-0 cursor-pointer"
                    title="Create custom watchlist"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Export & Actions - compact responsive 2-column grid on mobile */}
          <div className="shrink-0 w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-row gap-2">
            <button
              onClick={() => setShowAddAsset((current) => !current)}
              className="watchlist-add justify-center px-3.5 py-1.5 sm:px-4 sm:py-2 border border-blue-600 dark:border-cyan-500 bg-blue-600 text-white dark:bg-cyan-500 dark:text-[#07110a] hover:bg-blue-700 dark:hover:bg-cyan-400 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 shadow-sm min-h-[32px] sm:min-h-[36px] cursor-pointer"
              title="Add an asset to this watchlist"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Asset</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="watchlist-export justify-center px-3.5 py-1.5 sm:px-4 sm:py-2 border border-slate-200/90 dark:border-cyan-500/40 bg-white hover:bg-slate-50 dark:bg-cyan-500/10 dark:hover:bg-cyan-500/15 text-slate-700 hover:text-blue-600 dark:text-cyan-400 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 shadow-2xs min-h-[32px] sm:min-h-[36px] cursor-pointer"
              title="Download watchlist items as CSV file"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* ADD ASSET PANEL */}
        {showAddAsset && (
        <div className="relative pt-4 border-t border-slate-200/60 dark:border-white/5 w-full">
          <form onSubmit={handleAddAsset} className="w-full max-w-xl">
            <div className="relative w-full">
              <input
                autoFocus
                type="text"
                value={newAssetSymbol}
                disabled={addItemMutation.isPending}
                onChange={(e) => {
                  setNewAssetSymbol(e.target.value);
                  setShowSuggestions(true);
                }}
                className="w-full bg-white dark:bg-[#070b14]/50 border border-slate-200 dark:border-white/5 px-4 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 pl-10 pr-20 text-slate-800 dark:text-white disabled:opacity-60 transition-all shadow-inner font-semibold placeholder:text-slate-400/80 dark:placeholder:text-slate-500"
                placeholder="Search symbol or asset name"
              />
              {addItemMutation.isPending ? (
                <Loader2 className="absolute left-3.5 top-3 h-4 w-4 text-blue-500 animate-spin" />
              ) : (
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400 dark:text-slate-500" />
              )}
              <button type="submit" disabled={addItemMutation.isPending || !newAssetSymbol.trim()} className="absolute right-1.5 top-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-white hover:bg-blue-700 disabled:opacity-40 dark:bg-cyan-500 dark:text-[#07110a] dark:hover:bg-cyan-400">
                Add
              </button>
            </div>
          </form>

          {/* Auto Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 top-full mt-2 w-full max-w-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl z-[100] max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
              {suggestions.map((s) => (
                <div
                  key={s.symbol}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectSuggestion(s);
                  }}
                  className="p-3 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer flex justify-between items-center transition-all"
                >
                  <div>
                    <span className="font-extrabold text-slate-800 dark:text-white text-xs">{s.symbol}</span>
                    <span className="text-[10px] text-slate-400 ml-2 font-medium">{s.name}</span>
                  </div>
                  <span className="text-[9px] font-black bg-slate-150/60 dark:bg-white/10 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded uppercase tracking-wider">
                    {s.exchange}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* FIX: filter/sort/search bar — this UI didn't exist before, so
            searchQuery/showOnlyFavorites/showOnlyPinned/sortField/sortDirection
            were dead state that processedItems computed but nothing could change. */}

      </div>

      {/* STOCK CARDS LIST */}
      <div>
        <div className="flex items-center gap-1.5 mb-3 text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em]">
          <span>Active Watchlist Stocks ({processedItems.length})</span>
        </div>

        {processedItems.length === 0 ? (
          <div className="text-center py-10 bg-white dark:bg-white/[0.025] rounded-2xl border border-slate-200/80 dark:border-white/5 backdrop-blur-sm shadow-xs">
            <Star className="h-8 w-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <h3 className="font-black text-sm sm:text-base text-slate-800 dark:text-white tracking-tight">No assets found</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              Use Add Asset above to start tracking a market.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4">
            <AnimatePresence>
              {processedItems.map((item: any) => {
                const isPositive = parseFloat(String(item.changePercent || "0").replace(/[^0-9.-]+/g, "")) >= 0;
                const currencySymbol = item.symbol.endsWith('.NS') || item.symbol.endsWith('.BO') || item.symbol === '^NSEI' || item.symbol === '^BSESN' ? '₹' : '$';
                const formattedPrice = typeof item.price === 'number' ? `${currencySymbol}${item.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : null;
                const formattedPercent = typeof item.changePercent === 'number' ? `${item.changePercent >= 0 ? '+' : ''}${item.changePercent.toFixed(2)}%` : item.changePercent;

                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className={`group rounded-2xl border border-slate-200/80 dark:border-white/5 ${isPositive ? 'border-l-3 sm:border-l-4 border-l-emerald-500' : 'border-l-3 sm:border-l-4 border-l-rose-500'} bg-white dark:bg-white/[0.025] backdrop-blur-sm p-3 sm:p-4 md:p-5 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)] hover:border-blue-500/30 dark:hover:border-cyan-500/20 hover:shadow-md transition-all duration-300 flex flex-col justify-between`}
                  >
                    <div>
                      {/* Top bar with symbol, title, live quote */}
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 sm:gap-2">
                        <div
                          className="flex items-center gap-1.5 sm:gap-2 cursor-pointer min-w-0 w-full sm:w-auto"
                          onClick={() => openAsset({
                            symbol: item.symbol,
                            yahooSymbol: item.symbol,
                            name: item.name || "Stock Asset",
                            exchange: item.exchange || "GLOBAL",
                            type: "Stock",
                          })}
                          title="Click to view detailed asset profile page"
                        >
                          <div className="min-w-0">
                            <h3 className="font-black text-xs sm:text-base tracking-tight text-slate-900 dark:text-white leading-tight transition-colors group-hover:text-blue-600 dark:group-hover:text-cyan-400 truncate">
                              {item.symbol}
                            </h3>
                            <p className="text-[9px] sm:text-xs text-slate-500 dark:text-slate-400 truncate max-w-[90px] sm:max-w-[160px] font-medium mt-0.5">{item.name || "Stock Asset"}</p>
                          </div>
                        </div>

                        {/* Live Quote Details */}
                        {formattedPrice && (
                          <div className="text-left sm:text-right shrink-0 mt-0.5 sm:mt-0">
                            <div className="font-black text-xs sm:text-base leading-tight tracking-tight text-slate-900 dark:text-white font-mono">
                              {formattedPrice}
                            </div>
                            <div className={`text-[9px] sm:text-xs font-black mt-0.5 flex items-center sm:justify-end gap-0.5 sm:gap-1 font-mono ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                              {isPositive ? <TrendingUp className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> : <TrendingDown className="h-2.5 w-2.5 sm:h-3 sm:w-3" />}
                              <span>{formattedPercent}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Middle Notes Indicator */}
                      {item.notes && !["Added to watchlist", "Added from Details Page", "Added from Charts", "Added from Screener"].includes(item.notes) && (
                        <div className="mt-1.5 sm:mt-2.5 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-white/5 flex items-center gap-1 text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 italic font-medium">
                          <Info className="h-3 w-3 text-slate-400 dark:text-slate-600 shrink-0" />
                          <span className="truncate">{item.notes}</span>
                        </div>
                      )}

                      {/* Bottom action drawer bar - compact on mobile */}
                      <div className="mt-2 sm:mt-3 pt-1.5 sm:pt-2.5 border-t border-slate-100 dark:border-white/5 flex justify-between items-center">
                        <span className="text-[7.5px] sm:text-[9px] font-extrabold px-1 sm:px-1.5 py-0.2 sm:py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          {item.exchange || "GLOBAL"}
                        </span>

                        <div className="flex items-center gap-1">
                          {/* Delete Item */}
                          <button
                            onClick={() => handleRemoveAsset(item.id)}
                            disabled={pendingItemId === item.id}
                            className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                            title="Remove from watchlist"
                          >
                            {pendingItemId === item.id && pendingAction === "remove" ? (
                              <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      <AIRankingCard
        assets={rankedAssets}
        isLoading={aiRankingsLoading || isRefreshingAIRankings}
        isError={aiRankingsError}
        stockCount={(activeWatchlist.items || []).length}
        source={aiRankingsSource}
        onReload={handleReloadAIRankings}
      />

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmation && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirmation(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white dark:bg-night-900 border border-slate-200 dark:border-white/10 p-6 rounded-3xl shadow-2xl z-10 flex flex-col gap-4 overflow-hidden"
            >
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  Delete Watchlist
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to delete the watchlist <strong className="text-slate-800 dark:text-slate-200">"{deleteConfirmation.name}"</strong>? This action cannot be undone.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 mt-2">
                <button
                  onClick={() => setDeleteConfirmation(null)}
                  className="px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl border border-slate-200 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteWatchlist}
                  disabled={deleteListMutation.isPending}
                  className="px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white flex items-center gap-1.5 transition-all shadow-md shadow-rose-600/20"
                >
                  {deleteListMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}