import { useEffect, useState, useRef } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { getAIPickOfTheDay, type AIPickOfTheDayData } from "../../../services/marketService";
import { useChart } from "../../../context/ChartContext";

export default function AIPickOfTheDay({ className = "" }: { className?: string }) {
  const { openAsset } = useChart();
  const [data, setData] = useState<AIPickOfTheDayData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchPick = async (forceRefresh = false) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      if (!forceRefresh) {
        const cached = sessionStorage.getItem("aiPickOfTheDay");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.symbol && typeof parsed.aiScore === "number") {
            setData(parsed);
            setIsLoading(false);
            // Do not return early — continue fetching fresh data in background
          }
        }
      }

      const result = await getAIPickOfTheDay(forceRefresh);
      if (!result || !result.symbol || typeof result.aiScore !== "number") {
        throw new Error("Invalid schema received from AI Pick of the Day service");
      }

      sessionStorage.setItem("aiPickOfTheDay", JSON.stringify(result));
      setData(result);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      console.error("AI Pick of the Day error:", err);

      const backup = sessionStorage.getItem("aiPickOfTheDay");
      if (backup) {
        setData(JSON.parse(backup));
      } else {
        setErrorMsg("Unable to generate AI Pick of the Day.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPick();
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);
  if (isLoading) {
    return (
      <div className="bg-white dark:bg-[#111111] p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs flex items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight block">Market Pick of the Day</span>
          <p className="text-xs text-slate-500 dark:text-neutral-400">Loading daily highlight…</p>
        </div>
        <div className="h-7 w-20 bg-slate-100 dark:bg-[#1C1C1C] rounded-md animate-pulse shrink-0" />
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div className="bg-white dark:bg-[#111111] p-5 rounded-xl border border-rose-200 dark:border-rose-950 shadow-xs flex flex-col items-center justify-center text-center gap-3">
        <AlertCircle className="h-8 w-8 text-rose-500" />
        <p className="text-xs text-slate-500 dark:text-neutral-400 font-semibold">{errorMsg}</p>
        <button
          type="button"
          onClick={() => fetchPick(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" /> Retry Scan
        </button>
      </div>
    );
  }

  const brief = data!;

  const getCurrencySymbol = (symbol: string) => {
    const sym = (symbol || '').toUpperCase();
    if (sym.endsWith('.NS') || sym.endsWith('.BO')) return '₹';
    if (sym.endsWith('.L')) return '£';
    if (sym.endsWith('.DE')) return '€';
    return '$';
  };

  const cSymbol = getCurrencySymbol(brief.symbol);
  const basePrice = brief.currentPrice > 0 ? brief.currentPrice : brief.stopLoss;
  const upsidePct = basePrice > 0 ? ((brief.target - basePrice) / basePrice) * 100 : 0;

  const getRecColors = (rec: string) => {
    const r = (rec || "").toLowerCase();
    if (r.includes("strong buy") || r.includes("buy")) return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25";
    if (r.includes("hold")) return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25";
    return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25";
  };

  const getRiskColors = (risk: string) => {
    const r = (risk || "").toLowerCase();
    if (r === "low") return "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20";
    if (r === "high") return "text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20";
    return "text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20";
  };

  return (
    <div className={`bg-white dark:bg-[#111111] p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs transition-colors relative overflow-hidden ${className}`}>
      <div className="flex flex-col justify-between h-full gap-3.5 sm:gap-4 z-10 w-full">

        {/* Top Header Controls */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#242424] pb-3.5">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
              Market Pick of the Day
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Daily equity spotlight selected from quantitative screeners
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchPick(true)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#171717] text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Generate New Pick"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Stock Info Row */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              openAsset({
                symbol: brief.symbol,
                yahooSymbol: brief.symbol,
                name: brief.company,
                exchange: "Global",
                type: "Stock",
                price: brief.currentPrice,
              })
            }
            className="flex flex-wrap items-baseline gap-2 text-left group cursor-pointer min-w-0"
            title={`View ${brief.symbol} charts and details`}
          >
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors tracking-tight">
              {brief.symbol}
            </h3>
            <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium group-hover:text-slate-700 dark:group-hover:text-neutral-200 transition-colors truncate">
              {brief.company}
            </span>
          </button>

          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-md border uppercase tracking-wider shrink-0 ${getRecColors(brief.recommendation)}`}>
            {brief.recommendation}
          </span>
        </div>

        {/* Description text */}
        <p className="text-slate-600 dark:text-neutral-300 font-normal text-xs sm:text-[13px] leading-relaxed">
          {brief.summary}
        </p>

        {/* Bottom Section: Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Box 1: Target Price & Stop Loss */}
          <div className="bg-slate-50/70 dark:bg-[#141414] p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] flex justify-between items-center gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider block">Target Price</span>
              <p className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">{cSymbol}{brief.target.toFixed(2)}</p>
            </div>
            {brief.currentPrice > 0 && (
              <>
                <div className="h-7 w-px bg-slate-200 dark:bg-[#242424]" />
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider block">Current</span>
                  <p className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5">{cSymbol}{brief.currentPrice.toFixed(2)}</p>
                </div>
              </>
            )}
            <div className="h-7 w-px bg-slate-200 dark:bg-[#242424]" />
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider block">Stop Loss</span>
              <p className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-0.5">{cSymbol}{brief.stopLoss.toFixed(2)}</p>
            </div>
          </div>

          {/* Box 2: Risk & Holding Profile */}
          <div className="bg-slate-50/70 dark:bg-[#141414] p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] flex justify-between items-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block tracking-wider">Holding Period</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 block mt-0.5">{brief.holdingPeriod}</span>
            </div>
            <div className="h-7 w-px bg-slate-200 dark:bg-[#242424]" />
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block tracking-wider">Risk Profile</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase leading-tight mt-0.5 inline-block ${getRiskColors(brief.risk)}`}>
                {brief.risk}
              </span>
            </div>
          </div>

          {/* Box 3: Score & Upside Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-50/70 dark:bg-[#141414] p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] flex flex-col justify-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block tracking-wider">Quant Score</span>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <p className="text-base font-extrabold font-mono text-slate-900 dark:text-white">{brief.aiScore}</p>
                <span className="text-[10px] font-mono text-slate-400 dark:text-neutral-500">/100</span>
              </div>
            </div>
            <div className="bg-slate-50/70 dark:bg-[#141414] p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] flex flex-col justify-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 block tracking-wider">Potential Upside</span>
              <p className={`text-base font-extrabold font-mono mt-0.5 ${upsidePct >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                {upsidePct >= 0 ? "+" : ""}{upsidePct.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Box 4: Confidence Bar */}
          <div className="bg-slate-50/70 dark:bg-[#141414] p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] flex flex-col justify-center">
            <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider mb-1.5">
              <span>Target Confidence</span>
              <span className="text-slate-900 dark:text-white font-mono font-bold">{brief.confidence}%</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-[#222222] rounded-full h-1.5 relative overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full"
                style={{ width: `${brief.confidence}%` }}>
              </div>
            </div>
          </div>
        </div>

        {/* Last Updated Timestamp */}
        <div className="pt-2.5 text-center text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-neutral-500 border-t border-slate-100 dark:border-[#242424]">
          Updated: {new Date(brief.generatedAt).toLocaleString()}
        </div>
      </div>
    </div>
  );
}