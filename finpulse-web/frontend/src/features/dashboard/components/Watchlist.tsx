import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  TrendingUp, TrendingDown, Plus, Trash2,
  Download, Star, Info, Search, Loader2,
  LayoutGrid, List, Pencil, RefreshCw, ArrowUp, ArrowDown, X, FileText
} from "lucide-react";
import {
  useWatchlists, useCreateWatchlist, useAddWatchlistItem, useRemoveWatchlistItem,
  useUpdateWatchlistItem, useDeleteWatchlist, useRenameWatchlist, useWatchlistAIRankings
} from "../../../hooks/useDashboard";
import AIRankingCard from "./AIRankingCard";
import toast from "react-hot-toast";
import API_BASE_URL from "../../../config/api";
import { useChart } from "../../../context/ChartContext";
import PageLoader from "../../../components/ui/PageLoader";
import { dashboardService } from "../../../services/dashboardService";

const DEFAULT_PLACEHOLDER_NOTES = new Set([
  "Added to watchlist",
  "Added from Details Page",
  "Added from Charts",
  "Added from Screener",
]);

const FILTER_CHIPS = [
  { id: "all", label: "All" },
  { id: "gainers", label: "Gainers" },
  { id: "losers", label: "Losers" },
] as const;

function hasCustomNote(notes: unknown): notes is string {
  return typeof notes === "string" && notes.trim().length > 0 && !DEFAULT_PLACEHOLDER_NOTES.has(notes.trim());
}

function sanitizeCsvField(value: unknown) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

export default function Watchlist() {
  const { openAsset } = useChart();
  const { data: watchlistsData, isLoading, isFetching, refetch } = useWatchlists();
  const queryClient = useQueryClient();

  const watchlists = useMemo(() => {
    return Array.isArray(watchlistsData) ? watchlistsData : [];
  }, [watchlistsData]);

  const createListMutation = useCreateWatchlist();
  const deleteListMutation = useDeleteWatchlist();
  const renameListMutation = useRenameWatchlist();
  const addItemMutation = useAddWatchlistItem();
  const removeItemMutation = useRemoveWatchlistItem();
  const updateItemMutation = useUpdateWatchlistItem();

  const [activeListId, setActiveListId] = useState<string>("");

  const [isCreatingList, setIsCreatingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [isRenamingList, setIsRenamingList] = useState(false);
  const [renameListName, setRenameListName] = useState("");
  const [newAssetSymbol, setNewAssetSymbol] = useState("");
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [selectedAssetInfo, setSelectedAssetInfo] = useState<any>(null);
  const [viewMode, setViewMode] = useState<"grid" | "table">(() => {
    const saved = localStorage.getItem("finpulse_watchlist_view");
    return saved === "table" ? "table" : "grid";
  });

  // Tracks which item is mid-request so only that row's button shows a
  // spinner, instead of disabling/animating the whole list on any change.
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"remove" | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ id: string; name: string } | null>(null);
  const [noteEditor, setNoteEditor] = useState<{ id: string; symbol: string; notes: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterPreset, setFilterPreset] = useState<"all" | "gainers" | "losers">("all");
  const [sortField, setSortField] = useState<string>("position");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    if (watchlists.length > 0) {
      if (!activeListId || !watchlists.some((w) => w.id === activeListId)) {
        setActiveListId(watchlists[0].id);
      }
    } else if (activeListId) {
      setActiveListId("");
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
      },
      onError: (err: any) => {
        toast.error(`Failed to create watchlist: ${err.message || err}`);
      }
    });
  };

  const startRenameWatchlist = () => {
    if (!activeWatchlist?.id) return;
    setIsCreatingList(false);
    setRenameListName(activeWatchlist.name || "");
    setIsRenamingList(true);
  };

  const handleRenameWatchlist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameListName.trim();
    if (!trimmed || !activeWatchlist?.id) return;
    renameListMutation.mutate(
      { id: activeWatchlist.id, name: trimmed },
      {
        onSuccess: () => {
          setIsRenamingList(false);
        },
        onError: (err: any) => {
          toast.error(`Failed to rename watchlist: ${err.message || err}`);
        },
      }
    );
  };

  const handleViewModeChange = (mode: "grid" | "table") => {
    setViewMode(mode);
    localStorage.setItem("finpulse_watchlist_view", mode);
  };

  const handleRefreshQuotes = async () => {
    try {
      await refetch();
      toast.success("Live quotes refreshed");
    } catch {
      toast.error("Failed to refresh quotes");
    }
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

  const openNoteEditor = (item: any) => {
    const initialNote = hasCustomNote(item.notes) ? item.notes : "";
    setNoteEditor({ id: item.id, symbol: item.symbol, notes: initialNote });
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteEditor) return;
    updateItemMutation.mutate(
      { itemId: noteEditor.id, data: { notes: noteEditor.notes.trim() } },
      {
        onSuccess: () => setNoteEditor(null),
        onError: (err: any) => toast.error(`Failed to save note: ${err.message || err}`),
      }
    );
  };

  // Escape embedded quotes and sanitize formula prefixes (CWE-1236)
  const csvEscape = (value: unknown) => `"${sanitizeCsvField(value).replace(/"/g, '""')}"`;

  const handleExportCSV = () => {
    const items = activeWatchlist.items || [];
    const headers = "Symbol,Name,Exchange,Price,Change %,Notes\n";
    const rows = items
      .map((i: any) => [
        csvEscape(i.symbol),
        csvEscape(i.name || ''),
        csvEscape(i.exchange || 'GLOBAL'),
        csvEscape(typeof i.price === 'number' ? i.price.toFixed(2) : ''),
        csvEscape(typeof i.changePercent === 'number' ? `${i.changePercent.toFixed(2)}%` : ''),
        csvEscape(hasCustomNote(i.notes) ? i.notes : ''),
      ].join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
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
    const q = searchQuery.trim().toLowerCase();

    const filtered = items.filter((item: any) => {
      if (q) {
        const symbolMatch = item.symbol.toLowerCase().includes(q);
        const nameMatch = (item.name || "").toLowerCase().includes(q);
        const notesMatch = hasCustomNote(item.notes) && item.notes.toLowerCase().includes(q);
        if (!symbolMatch && !nameMatch && !notesMatch) return false;
      }

      const pct = typeof item.changePercent === 'number'
        ? item.changePercent
        : parseFloat(String(item.changePercent || "").replace(/[^0-9.-]+/g, ""));
      if (filterPreset === "gainers") return Number.isFinite(pct) && pct > 0;
      if (filterPreset === "losers") return Number.isFinite(pct) && pct < 0;
      return true;
    });

    filtered.sort((a: any, b: any) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (sortField === "price" || sortField === "changePercent") {
        const rawA = a[sortField];
        const rawB = b[sortField];
        valA = rawA === null || rawA === undefined ? -Infinity : parseFloat(String(rawA).replace(/[^0-9.-]+/g, ""));
        valB = rawB === null || rawB === undefined ? -Infinity : parseFloat(String(rawB).replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(valA)) valA = -Infinity;
        if (Number.isNaN(valB)) valB = -Infinity;
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }

      if (sortField === "symbol") {
        const cmp = String(valA || "").localeCompare(String(valB || ""), undefined, { sensitivity: "base" });
        return sortDirection === "asc" ? cmp : -cmp;
      }

      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      return sortDirection === "asc" ? (valA < valB ? -1 : valA > valB ? 1 : 0) : (valA > valB ? -1 : valA < valB ? 1 : 0);
    });
    return filtered;
  }, [activeWatchlist.items, searchQuery, filterPreset, sortField, sortDirection]);

  const getAvatarColor = (sym: string) => {
    const colors = ["from-blue-500 to-indigo-600", "from-blue-600 to-blue-400", "from-emerald-500 to-teal-600", "from-violet-500 to-purple-600", "from-rose-500 to-pink-600"];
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
    let gainers = 0;
    let losers = 0;
    let sumChange = 0;
    let loadedCount = 0;
    let topGainer: { symbol: string; pct: number } | null = null;
    let topLoser: { symbol: string; pct: number } | null = null;

    if (Array.isArray(items)) {
      items.forEach((item: any) => {
        const raw = item.changePercent;
        const hasQuote = typeof raw === "number" || (typeof raw === "string" && raw.trim() !== "");
        if (!hasQuote) return;
        const change = parseFloat(String(raw).replace(/[^0-9.-]+/g, ""));
        if (!Number.isFinite(change)) return;

        loadedCount++;
        if (change > 0) gainers++;
        else if (change < 0) losers++;
        sumChange += change;

        if (!topGainer || change > topGainer.pct) {
          topGainer = { symbol: item.symbol, pct: change };
        }
        if (!topLoser || change < topLoser.pct) {
          topLoser = { symbol: item.symbol, pct: change };
        }
      });
    }

    const totalCount = Array.isArray(items) ? items.length : 0;
    const avg = loadedCount > 0 ? sumChange / loadedCount : 0;
    return {
      total: totalCount,
      gainers,
      losers,
      avgChange: `${avg.toFixed(2)}%`,
      topGainer: topGainer as { symbol: string; pct: number } | null,
      topLoser: topLoser as { symbol: string; pct: number } | null,
    };
  }, [activeWatchlist]);

  const quotesBySymbol = useMemo(() => {
    const map: Record<string, { name?: string; exchange?: string }> = {};
    (activeWatchlist.items || []).forEach((item: any) => {
      if (item?.symbol) {
        map[String(item.symbol).toUpperCase()] = {
          name: item.name,
          exchange: item.exchange,
        };
      }
    });
    return map;
  }, [activeWatchlist.items]);

  const avgMoveValue = parseFloat(stats.avgChange) || 0;

  if (isLoading && watchlists.length === 0) {
    return <PageLoader title="Loading Watchlists" message="Analyzing watchlists and active tickers..." />;
  }

  return (
    <div className="space-y-4 sm:space-y-7 w-full max-w-7xl mx-auto px-0 sm:px-2 md:px-1 relative animate-fadeIn">
      {/* HEADER SECTION */}
      <div className="flex flex-col gap-2 sm:gap-3 border-b border-slate-100 dark:border-[#242424] pb-3 sm:pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
                Watchlists
              </h1>
              {(addItemMutation.isPending || removeItemMutation.isPending || updateItemMutation.isPending) && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                  <Loader2 className="h-3 w-3 animate-spin" /> Saving…
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-neutral-400 mt-0.5">
              Track saved symbols, daily moves, and notes.
            </p>
          </div>
        </div>
      </div>

      {/* HERO WATCHLIST SUMMARY */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
        {[
          {
            label: "Tracked Symbols",
            val: `${stats.total} ${stats.total === 1 ? "Symbol" : "Symbols"}`,
            valueClass: "text-slate-900 dark:text-white",
            caption: `List: ${activeWatchlist.name || "Watchlist"}`,
            spanClass: ""
          },
          {
            label: "Session Breadth",
            val: `${stats.gainers} Advancing`,
            valueClass: "text-emerald-600 dark:text-emerald-400",
            caption: `${stats.gainers} up · ${stats.losers} down`,
            spanClass: ""
          },
          {
            label: "Average Daily Move",
            val: `${avgMoveValue > 0 ? "+" : ""}${stats.avgChange}`,
            valueClass: avgMoveValue >= 0
              ? "text-blue-600 dark:text-blue-400"
              : "text-rose-600 dark:text-rose-400",
            caption: stats.topGainer && stats.topLoser && stats.topGainer.symbol !== stats.topLoser.symbol
              ? `Best: ${stats.topGainer.symbol} (${stats.topGainer.pct >= 0 ? "+" : ""}${stats.topGainer.pct.toFixed(2)}%) · Low: ${stats.topLoser.symbol} (${stats.topLoser.pct >= 0 ? "+" : ""}${stats.topLoser.pct.toFixed(2)}%)`
              : "Mean percentage change today",
            spanClass: "col-span-2 sm:col-span-1"
          }
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-3 sm:p-4 md:p-5 shadow-xs space-y-0.5 sm:space-y-1 ${card.spanClass}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 truncate">
              {card.label}
            </p>
            <h3 className={`text-sm sm:text-xl md:text-2xl font-extrabold tracking-tight truncate ${card.valueClass}`}>
              {card.val}
            </h3>
            <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-neutral-400 block truncate">
              {card.caption}
            </span>
          </div>
        ))}
      </div>

      {/* WATCHLIST SWITCHER & CONTROLS */}
      <div className="watchlist-controls relative z-30 rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-3 sm:p-4 md:p-5 flex flex-col gap-2.5 sm:gap-3.5 shadow-xs">
        <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-2.5 sm:gap-4 w-full">
          {/* List selection row: scrollable tabs + pinned management buttons (never clipped) */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            {isCreatingList ? (
              <form onSubmit={handleCreateWatchlist} className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#161616] p-1 rounded-lg border border-slate-200 dark:border-[#242424] w-full sm:w-auto">
                <input
                  autoFocus
                  type="text"
                  placeholder="New list name..."
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242424] px-2.5 py-1 text-xs rounded-md focus:outline-none flex-1 min-w-0 sm:w-40 text-slate-900 dark:text-white font-medium"
                />
                <button type="submit" disabled={createListMutation.isPending} className="bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 disabled:opacity-60 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors flex items-center gap-1 shrink-0 cursor-pointer">
                  {createListMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Create
                </button>
                <button type="button" onClick={() => setIsCreatingList(false)} className="text-slate-500 hover:text-slate-700 dark:hover:text-white text-xs font-medium px-1.5 shrink-0 cursor-pointer">Cancel</button>
              </form>
            ) : isRenamingList ? (
              <form onSubmit={handleRenameWatchlist} className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#161616] p-1 rounded-lg border border-slate-200 dark:border-[#242424] w-full sm:w-auto">
                <input
                  autoFocus
                  type="text"
                  placeholder="Rename watchlist..."
                  value={renameListName}
                  onChange={(e) => setRenameListName(e.target.value)}
                  className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242424] px-2.5 py-1 text-xs rounded-md focus:outline-none flex-1 min-w-0 sm:w-44 text-slate-900 dark:text-white font-medium"
                />
                <button type="submit" disabled={renameListMutation.isPending || !renameListName.trim()} className="bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 disabled:opacity-60 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors flex items-center gap-1 shrink-0 cursor-pointer">
                  {renameListMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Save
                </button>
                <button type="button" onClick={() => setIsRenamingList(false)} className="text-slate-500 hover:text-slate-700 dark:hover:text-white text-xs font-medium px-1.5 shrink-0 cursor-pointer">Cancel</button>
              </form>
            ) : (
              <>
                <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                  {watchlists.map((list) => {
                    const isActive = activeListId === list.id;
                    return (
                      <button
                        key={list.id}
                        type="button"
                        onClick={() => setActiveListId(list.id)}
                        className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border shrink-0 min-h-[32px] sm:min-h-[34px] ${isActive
                          ? "watchlist-active-tab bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500 shadow-2xs"
                          : "bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border-slate-200 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] dark:text-neutral-300 dark:hover:text-white dark:border-[#242424]"
                          }`}
                      >
                        <span className="truncate max-w-[110px] sm:max-w-[180px]">{list.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${isActive ? "bg-white/20 text-white" : "bg-slate-200/70 dark:bg-[#242424] text-slate-600 dark:text-neutral-400"
                          }`}>
                          {list.items?.length || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRenamingList(false);
                      setIsCreatingList(true);
                    }}
                    className="inline-flex items-center justify-center h-8 w-8 sm:h-[34px] sm:w-[34px] rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 dark:bg-blue-400/10 dark:hover:bg-blue-400/20 dark:text-blue-400 transition-colors border border-blue-200/80 dark:border-blue-400/25 shrink-0 cursor-pointer"
                    title="Create new watchlist"
                    aria-label="Create new watchlist"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  {activeWatchlist?.id && (
                    <button
                      type="button"
                      onClick={startRenameWatchlist}
                      className="inline-flex items-center justify-center h-8 w-8 sm:h-[34px] sm:w-[34px] rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] dark:text-neutral-300 transition-colors border border-slate-200 dark:border-[#242424] shrink-0 cursor-pointer"
                      title={`Rename "${activeWatchlist.name}"`}
                      aria-label={`Rename ${activeWatchlist.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {watchlists.length > 1 && activeWatchlist?.id && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteWatchlist(e, activeWatchlist.id, activeWatchlist.name)}
                      className="inline-flex items-center justify-center h-8 w-8 sm:h-[34px] sm:w-[34px] rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 dark:bg-[#161616] dark:hover:bg-rose-500/10 dark:text-neutral-400 dark:hover:text-rose-400 transition-colors border border-slate-200 dark:border-[#242424] hover:border-rose-200 dark:hover:border-rose-500/30 shrink-0 cursor-pointer"
                      title={`Delete "${activeWatchlist.name}"`}
                      aria-label={`Delete ${activeWatchlist.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="shrink-0 w-full lg:w-auto grid grid-cols-3 sm:flex sm:flex-row gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowAddAsset((current) => !current)}
              className="watchlist-add justify-center px-2 sm:px-3.5 py-1.5 border border-blue-600 bg-blue-600 text-white hover:bg-blue-700 dark:border-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors h-8 sm:h-[34px] cursor-pointer whitespace-nowrap"
              title="Add an asset to this watchlist"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Add Asset</span>
            </button>
            <button
              type="button"
              onClick={handleRefreshQuotes}
              disabled={isFetching}
              className="justify-center px-2 sm:px-3.5 py-1.5 border border-slate-200 dark:border-[#242424] bg-slate-50 hover:bg-slate-100 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] text-slate-700 dark:text-neutral-200 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors h-8 sm:h-[34px] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              title="Refresh live watchlist quotes"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="watchlist-export justify-center px-2 sm:px-3.5 py-1.5 border border-slate-200 dark:border-blue-400/35 bg-white hover:bg-slate-50 dark:bg-blue-400/10 dark:hover:bg-blue-400/15 text-slate-700 hover:text-blue-600 dark:text-blue-400 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors h-8 sm:h-[34px] cursor-pointer whitespace-nowrap"
              title="Download watchlist items as CSV file"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Export</span>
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
                className="w-full bg-white dark:bg-[#141414] border border-slate-200 dark:border-[#242424] px-4 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 pl-10 pr-20 text-slate-800 dark:text-white disabled:opacity-60 transition-all font-semibold placeholder:text-slate-400/80 dark:placeholder:text-slate-500"
                placeholder="Search symbol or asset name"
              />
              {addItemMutation.isPending ? (
                <Loader2 className="absolute left-3.5 top-3 h-4 w-4 text-blue-500 dark:text-blue-400 animate-spin" />
              ) : (
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400 dark:text-slate-500" />
              )}
              <button type="submit" disabled={addItemMutation.isPending || !newAssetSymbol.trim()} className="absolute right-1.5 top-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 disabled:opacity-40 cursor-pointer">
                Add
              </button>
            </div>
          </form>

          {/* Auto Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 top-full mt-2 w-full max-w-xl bg-white dark:bg-[#141414] border border-slate-200 dark:border-[#242424] rounded-xl shadow-2xl z-[100] max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-[#242424]">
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

        {/* Filter & Sort Controls */}
        {(activeWatchlist.items || []).length > 0 && (
          <div className="pt-2.5 sm:pt-3 border-t border-slate-100 dark:border-[#1f1f1f] flex flex-col gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="relative flex-1 min-w-0 md:max-w-[260px]">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter tickers..."
                  className="w-full h-8 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] pl-8 pr-7 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-blue-500 dark:focus:border-blue-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    aria-label="Clear filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="hidden md:flex items-center gap-1 flex-1 overflow-x-auto scrollbar-none">
                {FILTER_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilterPreset(chip.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${filterPreset === chip.id
                      ? "bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] dark:text-neutral-300 dark:border-[#242424]"
                      }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <label htmlFor="watchlist-sort" className="hidden sm:inline text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                  Sort
                </label>
                <select
                  id="watchlist-sort"
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] px-2 sm:px-2.5 text-xs font-medium text-slate-800 dark:text-neutral-200 focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 cursor-pointer"
                >
                  <option value="position">Order</option>
                  <option value="symbol">Symbol</option>
                  <option value="price">Price</option>
                  <option value="changePercent">% Move</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 hover:bg-slate-100 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  title={sortDirection === "asc" ? "Ascending" : "Descending"}
                  aria-label="Toggle sort direction"
                >
                  {sortDirection === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex md:hidden items-center gap-1 overflow-x-auto scrollbar-none">
              {FILTER_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilterPreset(chip.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border shrink-0 ${filterPreset === chip.id
                    ? "bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] dark:text-neutral-300 dark:border-[#242424]"
                    }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* STOCK CARDS / TABLE */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider">
            Active Watchlist Stocks ({processedItems.length})
          </span>

          <div
            role="tablist"
            aria-label="Watchlist view"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#161616] border border-slate-200 dark:border-[#242424]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "grid"}
              onClick={() => handleViewModeChange("grid")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${viewMode === "grid"
                ? "bg-white dark:bg-[#242424] text-slate-900 dark:text-white shadow-2xs"
                : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "table"}
              onClick={() => handleViewModeChange("table")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${viewMode === "table"
                ? "bg-white dark:bg-[#242424] text-slate-900 dark:text-white shadow-2xs"
                : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>
        </div>

        {processedItems.length === 0 ? (
          <div className="text-center py-10 bg-white dark:bg-[#111111] rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs">
            <Star className="h-8 w-8 text-slate-300 dark:text-neutral-700 mx-auto mb-2" />
            <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-white tracking-tight">
              {(activeWatchlist.items || []).length > 0 ? "No matching symbols" : "No assets found"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
              {(activeWatchlist.items || []).length > 0
                ? "Try clearing your search or filter selection."
                : "Use Add Asset above to start tracking a market."}
            </p>
            {(activeWatchlist.items || []).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilterPreset("all");
                }}
                className="mt-3 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 hover:bg-slate-100 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] text-xs font-semibold text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    <th className="py-3 px-4">Asset</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-right">Day Move</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Exchange</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1f1f1f]">
                  {processedItems.map((item: any) => {
                    const isPositive = parseFloat(String(item.changePercent || "0").replace(/[^0-9.-]+/g, "")) >= 0;
                    const currencySymbol = item.symbol.endsWith('.NS') || item.symbol.endsWith('.BO') || item.symbol === '^NSEI' || item.symbol === '^BSESN' ? '₹' : '$';
                    const formattedPrice = typeof item.price === 'number'
                      ? `${currencySymbol}${item.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : null;
                    const formattedPercent = typeof item.changePercent === 'number'
                      ? `${item.changePercent >= 0 ? '+' : ''}${item.changePercent.toFixed(2)}%`
                      : item.changePercent;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => openAsset({
                          symbol: item.symbol,
                          yahooSymbol: item.symbol,
                          name: item.name || "Stock Asset",
                          exchange: item.exchange || "GLOBAL",
                          type: "Stock",
                        })}
                        className="hover:bg-slate-50 dark:hover:bg-[#161616] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">{item.symbol}</div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate max-w-[160px] sm:max-w-[260px]">
                            {item.name || "Stock Asset"}
                          </div>
                          {hasCustomNote(item.notes) && (
                            <div className="text-[10px] text-slate-400 dark:text-neutral-500 truncate max-w-[160px] sm:max-w-[260px] mt-0.5">
                              {item.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-xs sm:text-sm text-slate-900 dark:text-white whitespace-nowrap">
                          {formattedPrice || "—"}
                        </td>
                        <td className={`py-3 px-4 text-right font-mono font-semibold text-xs whitespace-nowrap ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {formattedPercent || "—"}
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-[#1c1c1c] text-slate-600 dark:text-neutral-300 uppercase">
                            {item.exchange || "GLOBAL"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openNoteEditor(item);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-500/10 transition-colors cursor-pointer"
                              title={hasCustomNote(item.notes) ? "Edit note" : "Add note"}
                            >
                              <FileText className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveAsset(item.id);
                              }}
                              disabled={pendingItemId === item.id}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Remove from watchlist"
                            >
                              {pendingItemId === item.id && pendingAction === "remove" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4">
            <AnimatePresence>
              {processedItems.map((item: any) => {
                const isPositive = parseFloat(String(item.changePercent || "0").replace(/[^0-9.-]+/g, "")) >= 0;
                const currencySymbol = item.symbol.endsWith('.NS') || item.symbol.endsWith('.BO') || item.symbol === '^NSEI' || item.symbol === '^BSESN' ? '₹' : '$';
                const formattedPrice = typeof item.price === 'number'
                  ? `${currencySymbol}${item.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : null;
                const formattedPercent = typeof item.changePercent === 'number' ? `${item.changePercent >= 0 ? '+' : ''}${item.changePercent.toFixed(2)}%` : item.changePercent;
                const formattedChange = typeof item.change === 'number'
                  ? `${item.change >= 0 ? '+' : '-'}${currencySymbol}${Math.abs(item.change).toFixed(2)}`
                  : null;

                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.2 }}
                    className="group rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-3.5 sm:p-4 shadow-xs hover:border-blue-500/40 dark:hover:border-blue-400/40 transition-colors flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      {/* Top bar with symbol + exchange + live price & daily move */}
                      <div className="flex justify-between items-start gap-2.5">
                        <div
                          className="cursor-pointer min-w-0 flex-1"
                          onClick={() => openAsset({
                            symbol: item.symbol,
                            yahooSymbol: item.symbol,
                            name: item.name || "Stock Asset",
                            exchange: item.exchange || "GLOBAL",
                            type: "Stock",
                          })}
                          title="Click to inspect asset details"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h3 className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white leading-tight transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                              {item.symbol}
                            </h3>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1a1a1a] text-slate-500 dark:text-neutral-400 uppercase tracking-wider shrink-0">
                              {item.exchange || "GLOBAL"}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 truncate font-medium mt-0.5">
                            {item.name || "Stock Asset"}
                          </p>
                        </div>

                        {/* Live Quote Price & Daily Move */}
                        {(formattedPrice || formattedPercent) && (
                          <div className="text-right shrink-0">
                            {formattedPrice && (
                              <div className="font-mono font-extrabold text-sm sm:text-base leading-tight text-slate-900 dark:text-white">
                                {formattedPrice}
                              </div>
                            )}
                            {formattedPercent && (
                              <div className={`text-[11px] font-bold flex items-center justify-end gap-1 font-mono mt-0.5 ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                {isPositive ? <TrendingUp className="h-3 w-3 shrink-0" /> : <TrendingDown className="h-3 w-3 shrink-0" />}
                                <span>
                                  {formattedPercent}
                                  {formattedChange ? ` (${formattedChange})` : ''}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Slim Note & Actions Bar */}
                    <div className="pt-2 border-t border-slate-100 dark:border-[#1f1f1f] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openNoteEditor(item)}
                        className="min-w-0 flex-1 text-left inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        title={hasCustomNote(item.notes) ? "Edit note" : "Add note"}
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {hasCustomNote(item.notes) ? item.notes : "Add note"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveAsset(item.id)}
                        disabled={pendingItemId === item.id}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                        title="Remove from watchlist"
                      >
                        {pendingItemId === item.id && pendingAction === "remove" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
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
        quotesBySymbol={quotesBySymbol}
        onSelectAsset={(asset) => openAsset({
          symbol: asset.symbol,
          yahooSymbol: asset.symbol,
          name: asset.name || "Stock Asset",
          exchange: asset.exchange || "GLOBAL",
          type: "Stock",
        })}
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
              className="fixed inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-6 rounded-xl shadow-2xl z-10 flex flex-col gap-4 overflow-hidden"
            >
              <div className="flex flex-col gap-1">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Delete Watchlist
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Are you sure you want to delete the watchlist <strong className="text-slate-800 dark:text-neutral-200">"{deleteConfirmation.name}"</strong>? This action cannot be undone.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmation(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#242424] hover:bg-slate-100 dark:hover:bg-[#1a1a1a] text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteWatchlist}
                  disabled={deleteListMutation.isPending}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {deleteListMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Note Modal */}
      <AnimatePresence>
        {noteEditor && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNoteEditor(null)}
              className="fixed inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={handleSaveNote}
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-6 rounded-xl shadow-2xl z-10 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                    Note for {noteEditor.symbol}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Save thesis, target levels, or reminders (up to 500 characters).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNoteEditor(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  aria-label="Close note editor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <textarea
                autoFocus
                rows={4}
                maxLength={500}
                value={noteEditor.notes}
                onChange={(e) => setNoteEditor((prev) => (prev ? { ...prev, notes: e.target.value } : null))}
                placeholder="Write a note for this ticker..."
                className="w-full rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] p-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 resize-none"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-slate-400 dark:text-neutral-500">
                  {noteEditor.notes.length}/500
                </span>
                <div className="flex items-center gap-2">
                  {noteEditor.notes.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setNoteEditor((prev) => (prev ? { ...prev, notes: "" } : null))}
                      className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNoteEditor(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#242424] hover:bg-slate-100 dark:hover:bg-[#1a1a1a] text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updateItemMutation.isPending}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 disabled:opacity-60 text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {updateItemMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                    Save Note
                  </button>
                </div>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}