import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { createChart, ColorType, type IChartApi } from "lightweight-charts";
import {
  ArrowLeftRight,
  Building2,
  BarChart3,
  Landmark,
  Target,
  Brain,
  PieChart,
  TrendingUp,
  Layers,
  Calendar,
  Newspaper,
  Search,
  Loader2,
  ExternalLink,
  X,
  EyeOff,
} from "lucide-react";
import {
  getUnifiedAssetDetails,
  getStockSentiment,
  getTechnicals,
  getCompanyNews,
  getStockCandles,
  searchAssets,
} from "../services/marketService";
import { isIndexSymbol } from "../utils/assetUtils";

function isIndexOrEtf(symbol: string, unified: any): boolean {
  if (!symbol) return false;
  if (isIndexSymbol(symbol)) return true;
  const qt = (unified?.quote?.quoteType || "").toUpperCase();
  if (qt === "INDEX" || qt === "ETF") return true;
  const nameUpper = (unified?.profile?.name || "").toUpperCase();
  const symUpper = symbol.toUpperCase();
  return (
    symUpper.includes("ETF") ||
    nameUpper.includes("ETF") ||
    nameUpper.includes("EXCHANGE TRADED FUND")
  );
}

type FilterCategory = "all" | "fundamentals" | "technicals" | "sentiment";

interface LiveAssetData {
  symbol: string;
  loading: boolean;
  error: string | null;
  unified: any;
  sentiment: any;
  technicals: any;
  news: any[];
}

const fmtNum = (val: any, decimals = 2, prefix = "", suffix = ""): string => {
  if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "N/A";
  return `${prefix}${Number(val).toFixed(decimals)}${suffix}`;
};

const fmtPctFromDecimal = (val: any, decimals = 2): string => {
  if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "N/A";
  return `${(Number(val) * 100).toFixed(decimals)}%`;
};

const fmtCompact = (val: any, prefix = ""): string => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/A";
  const n = Number(val);
  if (Math.abs(n) >= 1e12) return `${prefix}${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9) return `${prefix}${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e7) return `${prefix}${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e6) return `${prefix}${(n / 1e6).toFixed(2)}M`;
  return `${prefix}${n.toLocaleString()}`;
};

const fmtStr = (val: any): string => {
  if (val === null || val === undefined || val === "" || val === "Not Available") return "N/A";
  return String(val);
};

const fmtDate = (val: any): string => {
  if (!val) return "N/A";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

async function fetchAssetBundle(symbol: string): Promise<LiveAssetData> {
  const [uRes, tRes, sRes, nRes] = await Promise.allSettled([
    getUnifiedAssetDetails(symbol),
    getTechnicals(symbol),
    getStockSentiment(symbol),
    getCompanyNews(symbol),
  ]);

  const unified = uRes.status === "fulfilled" ? uRes.value : null;
  const technicals = tRes.status === "fulfilled" ? tRes.value : null;
  const sentiment = sRes.status === "fulfilled" ? sRes.value : unified?.sentiment ?? null;
  const newsRaw = nRes.status === "fulfilled" ? nRes.value : unified?.news ?? [];
  const news = Array.isArray(newsRaw) ? newsRaw : Array.isArray(newsRaw?.articles) ? newsRaw.articles : [];

  return {
    symbol,
    loading: false,
    error: !unified ? "Unable to load live data" : null,
    unified,
    sentiment,
    technicals,
    news,
  };
}

export default function ComparisonPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [hideNA, setHideNA] = useState(false);

  const symbolsParam = searchParams.get("symbols") || "";
  const [leftSymbol, rightSymbol] = useMemo(() => {
    const parts = symbolsParam
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    return [parts[0] || "", parts[1] || ""];
  }, [symbolsParam]);

  const [leftData, setLeftData] = useState<LiveAssetData>({
    symbol: leftSymbol,
    loading: false,
    error: null,
    unified: null,
    sentiment: null,
    technicals: null,
    news: [],
  });

  const [rightData, setRightData] = useState<LiveAssetData>({
    symbol: rightSymbol,
    loading: false,
    error: null,
    unified: null,
    sentiment: null,
    technicals: null,
    news: [],
  });

  const [leftInput, setLeftInput] = useState(leftSymbol);
  const [rightInput, setRightInput] = useState(rightSymbol);
  const [timeframe, setTimeframe] = useState<"1D" | "5D" | "1M" | "6M" | "YTD" | "1Y">("6M");
  const [chartMode, setChartMode] = useState<"overlay" | "split">("overlay");
  const [leftCandles, setLeftCandles] = useState<any[]>([]);
  const [rightCandles, setRightCandles] = useState<any[]>([]);
  const [chartsLoading, setChartsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<{ side: "left" | "right"; items: any[] }>({
    side: "left",
    items: [],
  });

  useEffect(() => {
    setLeftInput(leftSymbol);
    setRightInput(rightSymbol);
  }, [leftSymbol, rightSymbol]);

  useEffect(() => {
    if (!leftSymbol) {
      setLeftData({ symbol: "", loading: false, error: null, unified: null, sentiment: null, technicals: null, news: [] });
      return;
    }
    let cancelled = false;
    setLeftData((prev) => ({ ...prev, symbol: leftSymbol, loading: true, error: null }));
    fetchAssetBundle(leftSymbol).then((res) => {
      if (!cancelled) setLeftData(res);
    });
    return () => {
      cancelled = true;
    };
  }, [leftSymbol]);

  useEffect(() => {
    if (!rightSymbol) {
      setRightData({ symbol: "", loading: false, error: null, unified: null, sentiment: null, technicals: null, news: [] });
      return;
    }
    let cancelled = false;
    setRightData((prev) => ({ ...prev, symbol: rightSymbol, loading: true, error: null }));
    fetchAssetBundle(rightSymbol).then((res) => {
      if (!cancelled) setRightData(res);
    });
    return () => {
      cancelled = true;
    };
  }, [rightSymbol]);

  const leftIsIndexOrEtf = isIndexOrEtf(leftSymbol, leftData.unified);
  const rightIsIndexOrEtf = isIndexOrEtf(rightSymbol, rightData.unified);
  const showComparisonChart =
    Boolean(leftSymbol || rightSymbol) &&
    (!leftSymbol || leftIsIndexOrEtf) &&
    (!rightSymbol || rightIsIndexOrEtf);

  useEffect(() => {
    if (!showComparisonChart || (!leftSymbol && !rightSymbol)) {
      setLeftCandles([]);
      setRightCandles([]);
      setChartsLoading(false);
      return;
    }
    let cancelled = false;
    setChartsLoading(true);
    const extract = (val: any) => {
      if (!val) return [];
      const raw = Array.isArray(val)
        ? val
        : Array.isArray(val.quotes)
        ? val.quotes
        : Array.isArray(val.candles)
        ? val.candles
        : [];
      return raw.filter((c: any) => c && typeof c.close === "number");
    };

    (async () => {
      try {
        if (leftSymbol) {
          const lVal = await getStockCandles(leftSymbol, timeframe).catch(() => null);
          if (cancelled) return;
          setLeftCandles(extract(lVal));
        } else {
          setLeftCandles([]);
        }
        if (leftSymbol && rightSymbol) {
          await new Promise((r) => setTimeout(r, 250));
          if (cancelled) return;
        }
        if (rightSymbol) {
          const rVal = await getStockCandles(rightSymbol, timeframe).catch(() => null);
          if (cancelled) return;
          setRightCandles(extract(rVal));
        } else {
          setRightCandles([]);
        }
      } finally {
        if (!cancelled) setChartsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [leftSymbol, rightSymbol, timeframe, showComparisonChart]);

  const handleSearchChange = async (side: "left" | "right", val: string) => {
    if (side === "left") setLeftInput(val);
    else setRightInput(val);
    if (val.trim().length < 2) {
      setSuggestions({ side, items: [] });
      return;
    }
    try {
      const res = await searchAssets(val.trim());
      setSuggestions({ side, items: Array.isArray(res) ? res.slice(0, 5) : [] });
    } catch {
      setSuggestions({ side, items: [] });
    }
  };

  const applySymbol = (side: "left" | "right", sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setSuggestions({ side, items: [] });
    const nextLeft = side === "left" ? clean : leftSymbol;
    const nextRight = side === "right" ? clean : rightSymbol;
    const joined = [nextLeft, nextRight].filter(Boolean).join(",");
    setSearchParams(joined ? { symbols: joined } : {});
  };

  const clearSymbol = (side: "left" | "right") => {
    setSuggestions({ side, items: [] });
    if (side === "left") setLeftInput("");
    else setRightInput("");
    const nextLeft = side === "left" ? "" : leftSymbol;
    const nextRight = side === "right" ? "" : rightSymbol;
    const joined = [nextLeft, nextRight].filter(Boolean).join(",");
    setSearchParams(joined ? { symbols: joined } : {});
  };

  const swapSymbols = () => {
    if (!leftSymbol && !rightSymbol) return;
    const swapped = [rightSymbol, leftSymbol].filter(Boolean).join(",");
    setSearchParams(swapped ? { symbols: swapped } : {});
  };

  const showCategory = (cat: FilterCategory) => filter === "all" || filter === cat;
  const isLoading = leftData.loading || rightData.loading;

  const lu = leftData.unified || {};
  const ru = rightData.unified || {};
  const lp = lu.profile || {};
  const rp = ru.profile || {};
  const lsStat = lu.statistics || {};
  const rsStat = ru.statistics || {};
  const lq = lu.quote || {};
  const rq = ru.quote || {};
  const lh = lu.financialHealth || {};
  const rh = ru.financialHealth || {};
  const la = lu.analysts || {};
  const ra = ru.analysts || {};
  const ls = leftData.sentiment || lu.sentiment || {};
  const rs = rightData.sentiment || ru.sentiment || {};
  const lt = leftData.technicals || {};
  const rt = rightData.technicals || {};
  const lo = lu.ownership || {};
  const ro = ru.ownership || {};
  const lPerf = lsStat.performance || {};
  const rPerf = rsStat.performance || {};
  const lEvents = lu.events || {};
  const rEvents = ru.events || {};

  const lCur = lq.currency === "USD" ? "$" : "₹";
  const rCur = rq.currency === "USD" ? "$" : "₹";

  return (
    <div className="space-y-5 sm:space-y-8 w-full max-w-7xl mx-auto px-2 sm:px-3 md:px-1 relative animate-fadeIn text-slate-900 dark:text-slate-100 transition-colors">
      {/* HEADER & ASSET SEARCH BAR - Harmonized with Performance Analytics */}
      <div className="flex flex-col gap-3.5 sm:gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3.5 sm:gap-4">
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h1 className="text-lg sm:text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white font-display">
                Asset Comparison
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300 border border-blue-500/20 dark:border-cyan-400/30 shrink-0">
                {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Side-by-Side Terminal</span>
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-200 mt-1">
              Head-to-head valuation ratios, financial health, consensus targets &amp; technical levels.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto min-w-0">
            {/* Left Asset Search */}
            <div className="relative flex-1 lg:flex-initial min-w-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applySymbol("left", leftInput);
                }}
                className="flex items-center h-9 px-3 rounded-xl border border-blue-500/35 dark:border-cyan-500/35 bg-white dark:bg-white/[0.04] gap-2 focus-within:border-blue-600 dark:focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-blue-500/15 dark:focus-within:ring-cyan-500/15 transition-all shadow-2xs"
              >
                <Search className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400 shrink-0" />
                <input
                  value={leftInput}
                  onChange={(e) => handleSearchChange("left", e.target.value)}
                  placeholder="Asset 1"
                  className="bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none w-full min-w-0 sm:w-36 md:w-44"
                />
                {leftInput && (
                  <button
                    type="button"
                    onClick={() => clearSymbol("left")}
                    title="Clear Asset 1"
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
              {suggestions.side === "left" && suggestions.items.length > 0 && (
                <div className="absolute left-0 top-11 z-30 w-64 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111111] shadow-xl overflow-hidden">
                  {suggestions.items.map((item) => (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => applySymbol("left", item.symbol)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-between transition-colors"
                    >
                      <span className="font-mono font-black text-blue-600 dark:text-cyan-400">{item.symbol}</span>
                      <span className="text-slate-500 dark:text-slate-400 truncate ml-2">{item.shortname || item.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={swapSymbols}
              disabled={!leftSymbol && !rightSymbol}
              title="Swap assets"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-white dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 hover:bg-slate-50 dark:hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            {/* Right Asset Search */}
            <div className="relative flex-1 lg:flex-initial min-w-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applySymbol("right", rightInput);
                }}
                className="flex items-center h-9 px-3 rounded-xl border border-violet-500/35 dark:border-purple-500/35 bg-white dark:bg-white/[0.04] gap-2 focus-within:border-violet-600 dark:focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-violet-500/15 transition-all shadow-2xs"
              >
                <Search className="w-3.5 h-3.5 text-violet-600 dark:text-purple-400 shrink-0" />
                <input
                  value={rightInput}
                  onChange={(e) => handleSearchChange("right", e.target.value)}
                  placeholder="Asset 2"
                  className="bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none w-full min-w-0 sm:w-36 md:w-44"
                />
                {rightInput && (
                  <button
                    type="button"
                    onClick={() => clearSymbol("right")}
                    title="Clear Asset 2"
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
              {suggestions.side === "right" && suggestions.items.length > 0 && (
                <div className="absolute right-0 left-auto top-11 z-30 w-64 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111111] shadow-xl overflow-hidden">
                  {suggestions.items.map((item) => (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => applySymbol("right", item.symbol)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-between transition-colors"
                    >
                      <span className="font-mono font-black text-violet-600 dark:text-purple-400">{item.symbol}</span>
                      <span className="text-slate-500 dark:text-slate-400 truncate ml-2">{item.shortname || item.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Empty State when no stocks are selected */}
      {!leftSymbol && !rightSymbol ? (
        <div className="rounded-2xl sm:rounded-3xl border border-dashed border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-8 sm:p-14 text-center space-y-5 shadow-xs">
          <div className="h-12 w-12 sm:h-14 sm:w-14 mx-auto rounded-2xl bg-blue-500/10 dark:bg-cyan-500/10 flex items-center justify-center border border-blue-500/20 dark:border-cyan-500/20">
            <ArrowLeftRight className="h-6 w-6 text-blue-600 dark:text-cyan-400" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Select two assets above to compare side by side
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Search for any two stocks, ETFs, or indices in the Asset 1 and Asset 2 inputs, or try a popular pair:
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {[
              { label: "BSE.NS vs MCX.NS", symbols: "BSE.NS,MCX.NS" },
              { label: "RELIANCE.NS vs TCS.NS", symbols: "RELIANCE.NS,TCS.NS" },
              { label: "AAPL vs MSFT", symbols: "AAPL,MSFT" },
              { label: "Nifty 50 vs S&P 500", symbols: "^NSEI,^GSPC" },
            ].map((preset) => (
              <button
                key={preset.symbols}
                type="button"
                onClick={() => setSearchParams({ symbols: preset.symbols })}
                className="px-3.5 py-2 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-xs font-mono font-bold text-blue-600 dark:text-cyan-400 hover:border-blue-500/40 dark:hover:border-cyan-500/40 shadow-2xs transition-all cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
      <>
      {/* Side-by-Side Live Asset Quote Strip */}
      <section aria-label="Asset quote summary" className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        {[
          { side: "left" as const, data: leftData, p: lp, s: lsStat, cur: lCur, dotColor: "#2563EB", titleClass: "text-blue-600 dark:text-cyan-400", placeholder: "Select Asset 1 above" },
          { side: "right" as const, data: rightData, p: rp, s: rsStat, cur: rCur, dotColor: "#9333EA", titleClass: "text-violet-600 dark:text-purple-400", placeholder: "Select Asset 2 above to compare" },
        ].map(({ side, data, p, s, cur, dotColor, titleClass, placeholder }) => {
          if (!data.symbol) {
            return (
              <div
                key={side}
                className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.02] p-4 sm:p-5 flex items-center justify-center text-xs font-semibold text-slate-400 dark:text-slate-500"
              >
                {placeholder}
              </div>
            );
          }

          const change = Number(s.change ?? 0);
          const changePct = Number(s.changePercent ?? 0);
          const isPos = change >= 0;
          return (
            <motion.article
              key={side}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              whileHover={{ y: -2 }}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-3.5 sm:p-5 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)] hover:border-blue-500/30 dark:hover:border-cyan-500/20 hover:shadow-md transition-all duration-300 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                <button
                  type="button"
                  onClick={() => navigate(`/asset/${encodeURIComponent(data.symbol)}`)}
                  className={`text-sm sm:text-lg font-black tracking-tight ${titleClass} hover:underline text-left truncate cursor-pointer flex items-center gap-1.5`}
                  title={`Open ${data.symbol} details`}
                >
                  <span className="truncate">{p.name || data.symbol}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                </button>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline">
                  {data.symbol}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-sm sm:text-xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {s.price != null ? `${cur}${Number(s.price).toFixed(2)}` : data.loading ? "..." : "N/A"}
                </span>
                {s.change != null && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] sm:text-[11px] font-bold tabular-nums border ${
                      isPos
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                        : "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                    }`}
                  >
                    {isPos ? "+" : ""}
                    {change.toFixed(2)} ({isPos ? "+" : ""}
                    {changePct.toFixed(2)}%)
                  </span>
                )}
              </div>
            </motion.article>
          );
        })}
      </section>

      {/* Interactive Price Comparison Charts (Indices & ETFs only) */}
      {showComparisonChart && (
      <section className="rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-4 sm:p-5 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)] flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 dark:border-cyan-500/20 dark:bg-cyan-500/10 dark:text-cyan-400 shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h2 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">Price Comparison Chart</h2>
            {chartsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-cyan-400" />}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 dark:bg-white/[0.03]">
              {(["1D", "5D", "1M", "6M", "YTD", "1Y"] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[10px] sm:text-[11px] font-black transition-all cursor-pointer ${
                    timeframe === tf
                      ? "bg-blue-600 text-white shadow-xs dark:bg-cyan-500/20 dark:text-cyan-300"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={() => setChartMode("overlay")}
                className={`px-3 py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  chartMode === "overlay"
                    ? "bg-blue-600 text-white shadow-xs dark:bg-cyan-500/20 dark:text-cyan-300"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Overlay (%)
              </button>
              <button
                type="button"
                onClick={() => setChartMode("split")}
                className={`px-3 py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  chartMode === "split"
                    ? "bg-violet-600 text-white shadow-xs dark:bg-purple-500/20 dark:text-purple-300"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Side-by-Side
              </button>
            </div>
          </div>
        </div>

        {chartMode === "overlay" ? (
          <CandleComparisonView
            mode="overlay"
            leftSym={leftSymbol}
            rightSym={rightSymbol}
            leftCandles={leftCandles}
            rightCandles={rightCandles}
            lCur={lCur}
            rCur={rCur}
            loading={chartsLoading}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CandleComparisonView
              mode="single"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              leftCandles={leftCandles}
              rightCandles={[]}
              lCur={lCur}
              rCur={rCur}
              loading={chartsLoading}
              accentColor="#3B82F6"
            />
            <CandleComparisonView
              mode="single"
              leftSym={rightSymbol}
              rightSym={leftSymbol}
              leftCandles={rightCandles}
              rightCandles={[]}
              lCur={rCur}
              rCur={lCur}
              loading={chartsLoading}
              accentColor="#A855F7"
            />
          </div>
        )}
      </section>
      )}

      {/* Category Filter Tabs & Hide N/A Toggle */}
      <nav aria-label="Comparison category filter" className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-1 px-1 -mx-1 max-w-full">
          {(
            [
              { id: "all", label: "All Modules (10)" },
              { id: "fundamentals", label: "Profile & Financials" },
              { id: "technicals", label: "Targets, Levels & Performance" },
              { id: "sentiment", label: "Sentiment, Ownership & News" },
            ] as { id: FilterCategory; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap min-h-[32px] sm:min-h-[36px] cursor-pointer shrink-0 border ${
                  active
                    ? "performance-tab-active bg-blue-600 text-white border-blue-600 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/40 dark:shadow-[0_0_12px_rgba(6,182,212,0.25)]"
                    : "performance-tab-inactive bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200/90 shadow-2xs dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-white dark:border-[#242424]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setHideNA((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border text-[10px] sm:text-xs font-black uppercase tracking-wider min-h-[32px] sm:min-h-[36px] transition-all shrink-0 cursor-pointer ${
            hideNA
              ? "border-blue-600/40 bg-blue-500/10 text-blue-600 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-300"
              : "border-slate-200/90 dark:border-[#242424] bg-white dark:bg-white/[0.04] text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white shadow-2xs"
          }`}
        >
          <EyeOff className="w-3.5 h-3.5" />
          <span>{hideNA ? "Showing Data Only" : "Hide N/A Rows"}</span>
        </button>
      </nav>

      {/* Main 10-Module Side-by-Side Comparison Grid */}
      <main className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        {/* 1. Company Profile */}
        {showCategory("fundamentals") && (
          <ModuleCard icon={<Building2 className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Company Profile" tag="PROFILE">
            <ComparisonTable
              colHeader="Attribute"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              hideNA={hideNA}
              rows={[
                { label: "Sector", left: fmtStr(lp.sector), right: fmtStr(rp.sector) },
                { label: "Industry", left: fmtStr(lp.industry), right: fmtStr(rp.industry) },
                { label: "Country", left: fmtStr(lp.country), right: fmtStr(rp.country) },
                { label: "Employees", left: fmtCompact(lp.employees), right: fmtCompact(rp.employees) },
              ]}
            />
          </ModuleCard>
        )}

        {/* 2. Key Ratios & Statistics */}
        {showCategory("fundamentals") && (
          <ModuleCard icon={<BarChart3 className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Key Ratios & Statistics" tag="VALUATION">
            <ComparisonTable
              colHeader="Metric"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "Market Cap", left: fmtCompact(lsStat.marketCap, lCur), right: fmtCompact(rsStat.marketCap, rCur), better: "higher" },
                { label: "Enterprise Value", left: fmtCompact(lsStat.enterpriseValue, lCur), right: fmtCompact(rsStat.enterpriseValue, rCur) },
                { label: "Forward PE", left: fmtNum(lsStat.forwardPe), right: fmtNum(rsStat.forwardPe), better: "lower" },
                { label: "Price to Book", left: fmtNum(lsStat.priceToBook), right: fmtNum(rsStat.priceToBook), better: "lower" },
                { label: "Enterprise / EBITDA", left: fmtNum(lsStat.enterpriseToEbitda), right: fmtNum(rsStat.enterpriseToEbitda), better: "lower" },
                { label: "Beta", left: fmtNum(lsStat.beta, 3), right: fmtNum(rsStat.beta, 3) },
              ]}
            />
          </ModuleCard>
        )}

        {/* 3. Financial Condition */}
        {showCategory("fundamentals") && (
          <ModuleCard icon={<Landmark className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Financial Condition" tag="HEALTH & CAPITAL">
            <ComparisonTable
              colHeader="Condition"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "Total Cash", left: fmtCompact(lh.cash, lCur), right: fmtCompact(rh.cash, rCur), better: "higher" },
                { label: "Total Debt", left: fmtCompact(lh.debt, lCur), right: fmtCompact(rh.debt, rCur), better: "lower" },
                { label: "Revenue", left: fmtCompact(lh.revenue, lCur), right: fmtCompact(rh.revenue, rCur), better: "higher" },
                { label: "EBITDA", left: fmtCompact(lh.ebitda, lCur), right: fmtCompact(rh.ebitda, rCur), better: "higher" },
                { label: "Oper. Margin", left: fmtPctFromDecimal(lh.operatingMargin), right: fmtPctFromDecimal(rh.operatingMargin), better: "higher" },
                { label: "Prof. Margin", left: fmtPctFromDecimal(lh.profitMargin), right: fmtPctFromDecimal(rh.profitMargin), better: "higher" },
              ]}
            />
          </ModuleCard>
        )}

        {/* 4. Analysts Target */}
        {showCategory("technicals") && (
          <ModuleCard icon={<Target className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Analysts Target" tag="CONSENSUS">
            <ComparisonTable
              colHeader="Metric"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "Consensus Rating", left: fmtStr(la.recommendationKey), right: fmtStr(ra.recommendationKey) },
                { label: "Mean Score (1-5)", left: fmtNum(la.recommendationMean), right: fmtNum(ra.recommendationMean), better: "lower" },
                { label: "Low Target", left: fmtNum(la.targetLow, 2, lCur), right: fmtNum(ra.targetLow, 2, rCur) },
                { label: "Median Target", left: fmtNum(la.targetMedian, 2, lCur), right: fmtNum(ra.targetMedian, 2, rCur) },
                { label: "Mean Target", left: fmtNum(la.targetMeanPrice, 2, lCur), right: fmtNum(ra.targetMeanPrice, 2, rCur) },
                { label: "High Target", left: fmtNum(la.targetHigh, 2, lCur), right: fmtNum(ra.targetHigh, 2, rCur) },
                { label: "Analysts", left: fmtStr(la.numberOfAnalysts), right: fmtStr(ra.numberOfAnalysts), better: "higher" },
              ]}
            />
          </ModuleCard>
        )}

        {/* 5. Sentiment */}
        {showCategory("sentiment") && (
          <ModuleCard icon={<Brain className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Sentiment" tag="MARKET & FLOW">
            <ComparisonTable
              colHeader="Signal"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "Overall Sentiment", left: fmtStr(ls.label || ls.sentiment), right: fmtStr(rs.label || rs.sentiment) },
                { label: "Sentiment Score", left: fmtNum(ls.score), right: fmtNum(rs.score), better: "higher" },
                { label: "Exchange", left: fmtStr(lq.exchangeName), right: fmtStr(rq.exchangeName) },
                { label: "Market State", left: fmtStr(lq.marketState), right: fmtStr(rq.marketState) },
              ]}
            />
          </ModuleCard>
        )}

        {/* 6. Ownership */}
        {showCategory("sentiment") && (
          <ModuleCard icon={<PieChart className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Ownership" tag="SHAREHOLDING %">
            <ComparisonTable
              colHeader="Holder"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "Institutional Ownership", left: fmtPctFromDecimal(lo.institutionOwnership), right: fmtPctFromDecimal(ro.institutionOwnership), better: "higher" },
                { label: "Insider Ownership", left: fmtPctFromDecimal(lo.insiderOwnership), right: fmtPctFromDecimal(ro.insiderOwnership) },
                { label: "Inst. Float Held", left: fmtPctFromDecimal(lo.institutionsFloatPercentHeld), right: fmtPctFromDecimal(ro.institutionsFloatPercentHeld) },
                { label: "Institutions Count", left: fmtStr(lo.institutionsCount), right: fmtStr(ro.institutionsCount), better: "higher" },
              ]}
            />
          </ModuleCard>
        )}

        {/* 7. Structural Levels */}
        {showCategory("technicals") && (
          <ModuleCard icon={<Layers className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Structural Levels" tag="PIVOTS & 52W">
            <ComparisonTable
              colHeader="Level"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "52-Week High", left: fmtNum(lsStat.fiftyTwoWeekHigh, 2, lCur), right: fmtNum(rsStat.fiftyTwoWeekHigh, 2, rCur) },
                { label: "52-Week Low", left: fmtNum(lsStat.fiftyTwoWeekLow, 2, lCur), right: fmtNum(rsStat.fiftyTwoWeekLow, 2, rCur) },
                { label: "RSI (14)", left: fmtRsiBadge(lt.rsi), right: fmtRsiBadge(rt.rsi) },
              ]}
            />
            <FiftyTwoWeekRangeBars
              items={[
                { sym: leftSymbol, price: lsStat.price, low: lsStat.fiftyTwoWeekLow, high: lsStat.fiftyTwoWeekHigh, barClass: "bg-blue-600 dark:bg-cyan-400", textClass: "text-blue-600 dark:text-cyan-400" },
                { sym: rightSymbol, price: rsStat.price, low: rsStat.fiftyTwoWeekLow, high: rsStat.fiftyTwoWeekHigh, barClass: "bg-violet-500 dark:bg-purple-400", textClass: "text-violet-600 dark:text-purple-400" },
              ]}
            />
          </ModuleCard>
        )}

        {/* 8. Performance */}
        {showCategory("technicals") && (
          <ModuleCard icon={<TrendingUp className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Performance" tag="TRAILING RETURNS">
            <ComparisonTable
              colHeader="Horizon"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "1 Day", left: fmtNum(lPerf["1D"], 2, "", "%"), right: fmtNum(rPerf["1D"], 2, "", "%"), better: "higher" },
                { label: "1 Week", left: fmtNum(lPerf["1W"], 2, "", "%"), right: fmtNum(rPerf["1W"], 2, "", "%"), better: "higher" },
                { label: "3 Months", left: fmtNum(lPerf["3M"], 2, "", "%"), right: fmtNum(rPerf["3M"], 2, "", "%"), better: "higher" },
                { label: "6 Months", left: fmtNum(lPerf["6M"], 2, "", "%"), right: fmtNum(rPerf["6M"], 2, "", "%"), better: "higher" },
                { label: "YTD", left: fmtNum(lPerf["YTD"], 2, "", "%"), right: fmtNum(rPerf["YTD"], 2, "", "%"), better: "higher" },
                { label: "1 Year", left: fmtNum(lPerf["1Y"], 2, "", "%"), right: fmtNum(rPerf["1Y"], 2, "", "%"), better: "higher" },
                { label: "5 Years", left: fmtNum(lPerf["5Y"], 2, "", "%"), right: fmtNum(rPerf["5Y"], 2, "", "%"), better: "higher" },
              ]}
            />
          </ModuleCard>
        )}

        {/* 9. Calendar Events */}
        {showCategory("fundamentals") && (
          <ModuleCard icon={<Calendar className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="Calendar Events" tag="UPCOMING CATALYSTS">
            <ComparisonTable
              colHeader="Event"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={[
                { label: "Next Earnings Date", left: fmtDate(lEvents.earnings?.earningsDate?.[0]), right: fmtDate(rEvents.earnings?.earningsDate?.[0]) },
                { label: "Earnings Est. (Avg)", left: fmtNum(lEvents.earnings?.earningsAverage, 2, lCur), right: fmtNum(rEvents.earnings?.earningsAverage, 2, rCur) },
                { label: "Revenue Est. (Avg)", left: fmtCompact(lEvents.earnings?.revenueAverage, lCur), right: fmtCompact(rEvents.earnings?.revenueAverage, rCur) },
                { label: "Ex-Dividend Date", left: fmtDate(lEvents.exDividendDate), right: fmtDate(rEvents.exDividendDate) },
              ]}
            />
          </ModuleCard>
        )}

        {/* 10. News Feed */}
        {showCategory("sentiment") && (
          <ModuleCard icon={<Newspaper className="w-4 h-4 text-blue-600 dark:text-cyan-400" />} title="News Feed" tag="LATEST WIRE">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { sym: leftSymbol, items: leftData.news, color: "text-blue-600 dark:text-cyan-400" },
                { sym: rightSymbol, items: rightData.news, color: "text-violet-600 dark:text-purple-400" },
              ].filter((c) => Boolean(c.sym)).map((col) => (
                <div key={col.sym} className="flex flex-col gap-2">
                  {col.items.length === 0 ? (
                    <div className="rounded-xl border border-slate-200/80 dark:border-white/5 bg-slate-50/70 dark:bg-white/[0.03] p-3 text-xs text-slate-500 dark:text-slate-400">
                      No recent news for {col.sym}
                    </div>
                  ) : (
                    col.items.slice(0, 2).map((item, idx) => (
                      <a
                        key={idx}
                        href={item.link || item.url || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-slate-200/80 dark:border-white/5 bg-slate-50/70 dark:bg-white/[0.03] p-3 flex flex-col gap-1 hover:border-blue-500/40 dark:hover:border-cyan-500/40 transition-colors"
                      >
                        <span className={`text-[11px] font-bold ${col.color}`}>
                          {col.sym} · {item.publisher || item.source || "Wire"}
                        </span>
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-3">
                          {item.title || item.headline}
                        </p>
                      </a>
                    ))
                  )}
                </div>
              ))}
            </div>
          </ModuleCard>
        )}
      </main>
      </>
      )}
    </div>
  );
}

function ModuleCard({
  icon,
  title,
  tag,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  tag: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="h-full rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-4 sm:p-5 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)] hover:border-blue-500/30 dark:hover:border-cyan-500/20 flex flex-col gap-3 transition-all duration-300"
    >
      <header className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 dark:border-cyan-500/20 dark:bg-cyan-500/10 dark:text-cyan-400 shrink-0">
            {icon}
          </div>
          <h2 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">{title}</h2>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
          {tag}
        </span>
      </header>
      {children}
    </motion.section>
  );
}

function parseComparableNumber(val: string): number | null {
  if (!val || val === "N/A") return null;
  const cleaned = val.replace(/[₹$,%\s]/g, "");
  let mult = 1;
  let numStr = cleaned;
  if (cleaned.endsWith("Cr")) {
    mult = 1e7;
    numStr = cleaned.slice(0, -2);
  } else if (cleaned.endsWith("T")) {
    mult = 1e12;
    numStr = cleaned.slice(0, -1);
  } else if (cleaned.endsWith("B")) {
    mult = 1e9;
    numStr = cleaned.slice(0, -1);
  } else if (cleaned.endsWith("M")) {
    mult = 1e6;
    numStr = cleaned.slice(0, -1);
  }
  const n = Number(numStr);
  return Number.isFinite(n) ? n * mult : null;
}

function fmtRsiBadge(val: any): string {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/A";
  const n = Number(val);
  const tag = n >= 70 ? "Overbought" : n <= 30 ? "Oversold" : "Neutral";
  return `${n.toFixed(1)} (${tag})`;
}

function FiftyTwoWeekRangeBars({
  items,
}: {
  items: { sym: string; price: any; low: any; high: any; barClass: string; textClass: string }[];
}) {
  const valid = items.filter(
    (it) =>
      it.sym &&
      typeof it.price === "number" &&
      typeof it.low === "number" &&
      typeof it.high === "number" &&
      it.high > it.low
  );
  if (valid.length === 0) return null;

  return (
    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/70 space-y-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        52-Week Range Position
      </div>
      {valid.map((it) => {
        const pct = Math.max(0, Math.min(100, ((it.price - it.low) / (it.high - it.low)) * 100));
        return (
          <div key={it.sym} className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className={`font-bold ${it.textClass}`}>{it.sym}</span>
              <span className="text-slate-500 dark:text-slate-400">{pct.toFixed(0)}% of 52W range</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full rounded-full ${it.barClass}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ComparisonTable({
  colHeader,
  leftSym,
  rightSym,
  rows,
  alignRight = false,
  hideNA = false,
}: {
  colHeader: string;
  leftSym: string;
  rightSym: string;
  alignRight?: boolean;
  hideNA?: boolean;
  rows: { label: string; left: string; right: string; better?: "higher" | "lower" }[];
}) {
  const visibleRows = hideNA
    ? rows.filter((r) => r.left !== "N/A" || r.right !== "N/A")
    : rows;

  if (visibleRows.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
        No metrics available for this comparison.
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-transparent">
            <th className="py-2 pr-2 text-[9px] sm:text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em]">
              {colHeader}
            </th>
            <th className={`py-2 px-2 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] ${alignRight ? "text-right" : ""}`}>
              {leftSym ? (
                <span className="text-blue-600 dark:text-cyan-400">{leftSym}</span>
              ) : null}
            </th>
            <th className={`py-2 pl-2 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] ${alignRight ? "text-right" : ""}`}>
              {rightSym ? (
                <span className="text-violet-600 dark:text-purple-400">{rightSym}</span>
              ) : null}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {visibleRows.map((r) => {
            let winner: "left" | "right" | null = null;
            if (r.better && leftSym && rightSym) {
              const ln = parseComparableNumber(r.left);
              const rn = parseComparableNumber(r.right);
              if (ln !== null && rn !== null && ln !== rn) {
                winner =
                  r.better === "higher"
                    ? ln > rn
                      ? "left"
                      : "right"
                    : ln < rn
                    ? "left"
                    : "right";
              }
            }

            return (
              <tr key={r.label} className="bg-transparent hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                <td className="py-2.5 pr-2 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {r.label}
                </td>
                <td
                  className={`py-2.5 px-2 font-mono text-[13px] font-semibold tabular-nums whitespace-nowrap ${
                    winner === "left"
                      ? "text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-slate-900 dark:text-slate-100"
                  } ${alignRight ? "text-right" : ""}`}
                >
                  {r.left}
                </td>
                <td
                  className={`py-2.5 pl-2 font-mono text-[13px] font-semibold tabular-nums whitespace-nowrap ${
                    winner === "right"
                      ? "text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-slate-900 dark:text-slate-100"
                  } ${alignRight ? "text-right" : ""}`}
                >
                  {r.right}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function toChartTime(raw: any): number {
  if (typeof raw === "number") return raw > 1e12 ? Math.floor(raw / 1000) : raw;
  const parsed = Date.parse(String(raw));
  return Number.isNaN(parsed) ? 0 : Math.floor(parsed / 1000);
}

function normalizeCandles(candles: any[]) {
  const seen = new Set<number>();
  const out: { time: number; open: number; high: number; low: number; close: number }[] = [];
  for (const c of candles) {
    const t = toChartTime(c.time ?? c.date ?? c.timestamp);
    if (!t || seen.has(t)) continue;
    if ([c.open, c.high, c.low, c.close].some((v) => typeof v !== "number" || Number.isNaN(v))) continue;
    seen.add(t);
    out.push({ time: t, open: c.open, high: c.high, low: c.low, close: c.close });
  }
  return out.sort((a, b) => a.time - b.time);
}

function CandleComparisonView({
  mode,
  leftSym,
  rightSym,
  leftCandles,
  rightCandles,
  lCur,
  rCur,
  loading,
  accentColor = "#3B82F6",
}: {
  mode: "overlay" | "single";
  leftSym: string;
  rightSym: string;
  leftCandles: any[];
  rightCandles: any[];
  lCur: string;
  rCur: string;
  loading: boolean;
  accentColor?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    left?: { price: number; pct: number };
    right?: { price: number; pct: number };
  } | null>(null);

  const lNorm = useMemo(() => normalizeCandles(leftCandles), [leftCandles]);
  const rNorm = useMemo(() => normalizeCandles(rightCandles), [rightCandles]);

  const commonStart = useMemo(() => {
    if (mode !== "overlay" || lNorm.length === 0 || rNorm.length === 0) return 0;
    return Math.max(lNorm[0].time, rNorm[0].time);
  }, [mode, lNorm, rNorm]);

  const lAligned = useMemo(
    () => (commonStart > 0 ? lNorm.filter((c) => c.time >= commonStart) : lNorm),
    [lNorm, commonStart]
  );
  const rAligned = useMemo(
    () => (commonStart > 0 ? rNorm.filter((c) => c.time >= commonStart) : rNorm),
    [rNorm, commonStart]
  );

  const lLatest = lAligned.length > 0 ? lAligned[lAligned.length - 1] : null;
  const rLatest = rAligned.length > 0 ? rAligned[rAligned.length - 1] : null;
  const lBase = lAligned.length > 0 ? lAligned[0].open || lAligned[0].close : 1;
  const rBase = rAligned.length > 0 ? rAligned[0].open || rAligned[0].close : 1;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || lAligned.length === 0) return;

    const isDark = document.documentElement.classList.contains("dark");
    const chart: IChartApi = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: isDark ? "#94A3B8" : "#64748B",
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: isDark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.06)" },
        horzLines: { color: isDark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.06)" },
      },
      crosshair: { mode: 1 },
      rightPriceScale: {
        borderVisible: false,
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
      },
      height: mode === "overlay" ? 300 : 240,
      width: el.clientWidth,
    });

    const lRawMap = new Map(lAligned.map((c) => [c.time, c]));
    const rRawMap = new Map(rAligned.map((c) => [c.time, c]));

    const isLeftPurple = accentColor.toUpperCase() === "#A855F7";
    const lSeries = chart.addCandlestickSeries({
      upColor: isLeftPurple ? "#A855F7" : "#3B82F6",
      downColor: isLeftPurple ? "#7E22CE" : "#1D4ED8",
      borderVisible: true,
      borderUpColor: isLeftPurple ? "#A855F7" : "#3B82F6",
      borderDownColor: isLeftPurple ? "#6B21A8" : "#1E40AF",
      wickUpColor: isLeftPurple ? "#C084FC" : "#60A5FA",
      wickDownColor: isLeftPurple ? "#A855F7" : "#3B82F6",
      priceFormat:
        mode === "overlay"
          ? { type: "custom", formatter: (p: number) => `${p >= 0 ? "+" : ""}${p.toFixed(2)}%` }
          : { type: "price", precision: 2, minMove: 0.01 },
    });

    const lPlotData =
      mode === "overlay"
        ? lAligned.map((c) => ({
            time: c.time as any,
            open: ((c.open - lBase) / lBase) * 100,
            high: ((c.high - lBase) / lBase) * 100,
            low: ((c.low - lBase) / lBase) * 100,
            close: ((c.close - lBase) / lBase) * 100,
          }))
        : lAligned.map((c) => ({ ...c, time: c.time as any }));

    lSeries.setData(lPlotData);

    if (mode === "overlay" && rAligned.length > 0) {
      const rSeries = chart.addCandlestickSeries({
        upColor: "#A855F7",
        downColor: "#7E22CE",
        borderVisible: true,
        borderUpColor: "#A855F7",
        borderDownColor: "#6B21A8",
        wickUpColor: "#C084FC",
        wickDownColor: "#A855F7",
        priceFormat: { type: "custom", formatter: (p: number) => `${p >= 0 ? "+" : ""}${p.toFixed(2)}%` },
      });
      rSeries.setData(
        rAligned.map((c) => ({
          time: c.time as any,
          open: ((c.open - rBase) / rBase) * 100,
          high: ((c.high - rBase) / rBase) * 100,
          low: ((c.low - rBase) / rBase) * 100,
          close: ((c.close - rBase) / rBase) * 100,
        }))
      );
    }

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverInfo(null);
        return;
      }
      const t = Number(param.time);
      const lc = lRawMap.get(t);
      const rc = rRawMap.get(t);
      setHoverInfo({
        left: lc ? { price: lc.close, pct: ((lc.close - lBase) / lBase) * 100 } : undefined,
        right: rc ? { price: rc.close, pct: ((rc.close - rBase) / rBase) * 100 } : undefined,
      });
    });

    const ro = new ResizeObserver(() => {
      if (el) chart.applyOptions({ width: el.clientWidth });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [lAligned, rAligned, mode, lBase, rBase, accentColor]);

  const lShow = hoverInfo?.left ?? (lLatest ? { price: lLatest.close, pct: ((lLatest.close - lBase) / lBase) * 100 } : null);
  const rShow = hoverInfo?.right ?? (rLatest ? { price: rLatest.close, pct: ((rLatest.close - rBase) / rBase) * 100 } : null);

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-white/5 bg-slate-50/70 dark:bg-white/[0.03] p-3">
      {/* Live OHLC + % + Price Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accentColor }} />
            <span className={`font-bold ${accentColor.toUpperCase() === "#A855F7" ? "text-violet-600 dark:text-purple-400" : "text-blue-600 dark:text-cyan-400"}`}>{leftSym}</span>
            {lShow && (
              <span className="text-slate-600 dark:text-slate-300">
                {lCur}{lShow.price.toFixed(2)}{" "}
                <span className={lShow.pct >= 0 ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-rose-600 dark:text-rose-400 font-bold"}>
                  ({lShow.pct >= 0 ? "+" : ""}{lShow.pct.toFixed(2)}%)
                </span>
              </span>
            )}
          </div>

          {mode === "overlay" && rShow && (
            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
              <span className="w-2 h-2 rounded-full bg-violet-500" />
              <span className="font-bold text-violet-600 dark:text-purple-400">{rightSym}</span>
              <span className="text-slate-600 dark:text-slate-300">
                {rCur}{rShow.price.toFixed(2)}{" "}
                <span className={rShow.pct >= 0 ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-rose-600 dark:text-rose-400 font-bold"}>
                  ({rShow.pct >= 0 ? "+" : ""}{rShow.pct.toFixed(2)}%)
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      {lNorm.length === 0 ? (
        <div className="h-[240px] flex items-center justify-center text-xs text-slate-500">
          {loading ? "Loading candlestick data..." : "No candlestick data available"}
        </div>
      ) : (
        <div ref={containerRef} className="w-full" />
      )}
    </div>
  );
}
