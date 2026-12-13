import { useEffect, useState, useRef } from "react";
import { AlertCircle, RotateCcw, TrendingUp, TrendingDown } from "lucide-react";
import { getAIFearGreed, type AIFearGreedData } from "../../../services/marketService";

export default function FearGreedIndex({ className = "" }: { className?: string }) {
  const [data, setData] = useState<AIFearGreedData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [animatedScore, setAnimatedScore] = useState<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchIndex = async (forceRefresh = false) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      if (!forceRefresh) {
        const cached = sessionStorage.getItem("fearGreedIndex");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed.score === "number" && parsed.sentiment) {
            setData(parsed);
            animateValue(parsed.score);
            setIsLoading(false);
            // Do not return early — continue fetching fresh data in background
          }
        }
      }

      const result = await getAIFearGreed(forceRefresh);
      if (!result || typeof result.score !== "number" || !result.sentiment) {
        throw new Error("Invalid schema received from AI Fear & Greed service");
      }

      sessionStorage.setItem("fearGreedIndex", JSON.stringify(result));
      setData(result);
      animateValue(result.score);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      console.error("Fear Greed Index error:", err);

      const backup = sessionStorage.getItem("fearGreedIndex");
      if (backup) {
        const parsed = JSON.parse(backup);
        setData(parsed);
        animateValue(parsed.score);
      } else {
        setErrorMsg("Unable to calculate Fear & Greed Index.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const animateValue = (target: number) => {
    const duration = 1200;
    const startTime = performance.now();

    const update = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOutCubic = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.floor(easeOutCubic * target));

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    };
    requestAnimationFrame(update);
  };

  useEffect(() => {
    fetchIndex();
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-[#111111] p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">Fear &amp; Greed Index</h3>
          <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">Loading sentiment score…</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-7 w-14 rounded-md bg-slate-100 dark:bg-[#1C1C1C] animate-pulse" />
        </div>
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
          onClick={() => fetchIndex(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" /> Retry Index Calculation
        </button>
      </div>
    );
  }

  const brief = data!;

  const getLabelColors = (sentiment: string) => {
    const s = (sentiment || "").toLowerCase();
    if (s.includes("extreme greed") || s.includes("greed")) return "text-emerald-500";
    if (s.includes("neutral")) return "text-amber-500";
    if (s.includes("fear")) return "text-rose-500";
    return "text-amber-500";
  };

  const getHistoricalLabel = (val: number) => {
    if (val <= 24) return "Extreme Fear";
    if (val <= 44) return "Fear";
    if (val <= 54) return "Neutral";
    if (val <= 74) return "Greed";
    return "Extreme Greed";
  };

  const pathScoreValue = Math.min(100, animatedScore + 1.5);
  const pathAngleRad = Math.PI - (Math.PI * (pathScoreValue / 100));
  const pathX = 50 + 40 * Math.cos(pathAngleRad);
  const pathY = 50 - 40 * Math.sin(pathAngleRad);

  return (
    <div className={`bg-white dark:bg-[#111111] p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs transition-colors flex flex-col ${className}`}>
      {/* Top Header Controls */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#242424] pb-3.5">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
            Fear &amp; Greed Index
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
            Real-time market sentiment and investor positioning
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchIndex(true)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#171717] text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
          title="Refresh Fear & Greed"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 mt-4 items-stretch">

        {/* Left Column: Gauge Visualization */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 sm:p-5 rounded-lg bg-slate-50/70 dark:bg-[#141414] border border-slate-200 dark:border-[#242424]">
          {/* ARC Gauge visualization */}
          <div className="relative flex flex-col items-center justify-center w-full max-w-[190px] sm:max-w-[260px]">
            <svg className="w-full" viewBox="0 0 100 55">
              {/* Background Arc */}
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="7"
                strokeLinecap="round"
                className="dark:stroke-[#242424]"
              />
              {/* Active colored path */}
              <path
                d={`M 10 50 A 40 40 0 0 1 ${pathX} ${pathY}`}
                fill="none"
                stroke="url(#fearGreedGradient)"
                strokeWidth="7"
                strokeLinecap="round"
              />

              <defs>
                <linearGradient id="fearGreedGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#ef4444" />
                  <stop offset="25%" stopColor="#f97316" />
                  <stop offset="50%" stopColor="#eab308" />
                  <stop offset="75%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#0d9488" />
                </linearGradient>
              </defs>
            </svg>

            {/* Score & Label Overlay */}
            <div className="absolute bottom-1 sm:bottom-2 text-center flex flex-col items-center">
              <span className="text-3xl sm:text-5xl font-black font-mono text-slate-900 dark:text-white tracking-tight">
                {animatedScore}
              </span>
              <span className={`text-[10px] font-bold tracking-wider uppercase mt-1 sm:mt-1.5 bg-white dark:bg-[#111111] px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-md border border-slate-200 dark:border-[#242424] ${getLabelColors(brief.sentiment)}`}>
                {brief.sentiment}
              </span>
            </div>
          </div>

          {/* Description */}
          <p className="text-[11px] sm:text-xs text-center text-slate-600 dark:text-neutral-400 mt-5 px-2 leading-relaxed">
            {brief.description}
          </p>
        </div>

        {/* Right Column: Key Takeaways, Opportunities/Risks, and History */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-3.5 sm:gap-4">

          {/* Takeaways Section */}
          <div className="p-3.5 sm:p-4 rounded-lg bg-slate-50/70 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] space-y-2.5">
            <h4 className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              Key Takeaways &amp; Strategy
            </h4>
            <ul className="space-y-2">
              {brief.investorTakeaways.map((item: string, index: number) => (
                <li key={index} className="text-xs flex items-start gap-2.5 text-slate-700 dark:text-neutral-200 leading-relaxed">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400 mt-1.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Main Opportunity & Risk Panels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.03] p-3.5 sm:p-4 transition-colors">
              <span className="text-[11px] uppercase font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 tracking-wider">
                <TrendingUp className="h-3.5 w-3.5 shrink-0" /> Opportunity
              </span>
              <p className="text-xs text-slate-700 dark:text-neutral-300 mt-1.5 leading-relaxed">{brief.opportunity}</p>
            </div>

            <div className="rounded-lg border border-rose-500/20 bg-rose-500/[0.03] p-3.5 sm:p-4 transition-colors">
              <span className="text-[11px] uppercase font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 tracking-wider">
                <TrendingDown className="h-3.5 w-3.5 shrink-0" /> Monitor Risk
              </span>
              <p className="text-xs text-slate-700 dark:text-neutral-300 mt-1.5 leading-relaxed">{brief.risk}</p>
            </div>
          </div>

          {/* Historical indicators */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center text-xs">
            <div className="flex flex-col bg-slate-50/70 dark:bg-[#141414] p-2.5 sm:p-3 rounded-lg border border-slate-200 dark:border-[#242424]">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider">Yesterday</span>
              <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white mt-0.5 block">
                {brief.yesterday}
              </span>
              <span className={`text-[10px] font-semibold mt-0.5 ${getLabelColors(getHistoricalLabel(brief.yesterday))}`}>
                {getHistoricalLabel(brief.yesterday)}
              </span>
            </div>

            <div className="flex flex-col bg-slate-50/70 dark:bg-[#141414] p-2.5 sm:p-3 rounded-lg border border-slate-200 dark:border-[#242424]">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider">Last Week</span>
              <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white mt-0.5 block">
                {brief.lastWeek}
              </span>
              <span className={`text-[10px] font-semibold mt-0.5 ${getLabelColors(getHistoricalLabel(brief.lastWeek))}`}>
                {getHistoricalLabel(brief.lastWeek)}
              </span>
            </div>

            <div className="flex flex-col bg-slate-50/70 dark:bg-[#141414] p-2.5 sm:p-3 rounded-lg border border-slate-200 dark:border-[#242424]">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider">Last Month</span>
              <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white mt-0.5 block">
                {brief.lastMonth}
              </span>
              <span className={`text-[10px] font-semibold mt-0.5 ${getLabelColors(getHistoricalLabel(brief.lastMonth))}`}>
                {getHistoricalLabel(brief.lastMonth)}
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* Last Updated Timestamp */}
      <div className="pt-3 mt-4 text-center text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-neutral-500 border-t border-slate-100 dark:border-[#242424]">
        Updated: {new Date(brief.generatedAt).toLocaleString()}
      </div>
    </div>
  );
}