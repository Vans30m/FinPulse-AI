import { useEffect, useState, useRef, useMemo } from "react";
import { RotateCcw, AlertCircle, Brain } from "lucide-react";
import {
  getAIMarketBrief,
  getAIGlobalMarketPulse,
  type AIMarketBriefData,
  type AIGlobalMarketPulseData,
} from "../../../services/marketService";

const getSparklinePath = (score: number) => {
  if (score >= 80) return "M0,15 L10,12 L20,14 L30,6 L40,8 L50,2";
  if (score >= 60) return "M0,12 L10,15 L20,9 L30,11 L40,5 L50,4";
  if (score >= 48) return "M0,10 L10,12 L20,9 L30,11 L40,10 L50,10";
  if (score >= 40) return "M0,8 L10,11 L20,13 L30,10 L40,14 L50,12";
  return "M0,5 L10,8 L20,7 L30,14 L40,12 L50,18";
};

const getSparklineColor = (score: number) => {
  if (score >= 60) return "#10b981";
  if (score >= 48) return "#f59e0b";
  return "#ef4444";
};

interface SectorCardProps {
  sector: string;
  score: number;
  reason: string;
}

function SectorCard({ sector, score, reason }: SectorCardProps) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(score), 150);
    return () => clearTimeout(t);
  }, [score]);

  let barColor = "bg-amber-500";
  let dotColor = "bg-amber-500";
  if (score >= 80) {
    barColor = "bg-emerald-500";
    dotColor = "bg-emerald-500";
  } else if (score >= 60) {
    barColor = "bg-blue-600 dark:bg-blue-500";
    dotColor = "bg-blue-600 dark:bg-blue-400";
  } else if (score >= 40 && score < 48) {
    barColor = "bg-rose-400";
    dotColor = "bg-rose-400";
  } else if (score < 40) {
    barColor = "bg-rose-500";
    dotColor = "bg-rose-500";
  }

  const relativeStrength = score >= 80 ? "Strong" : score >= 60 ? "Moderate" : score >= 48 ? "Neutral" : "Weak";

  return (
    <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] px-3.5 py-3 flex flex-col justify-between gap-2 transition-colors hover:border-slate-300 dark:hover:border-[#333333]">
      <div className="flex justify-between items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-1.5 w-1.5 rounded-full ${dotColor} shrink-0`} />
          <span className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-neutral-100 truncate">
            {sector}
          </span>
        </div>
        <span className="text-xs font-mono font-bold text-slate-900 dark:text-white shrink-0">
          {score}/100
        </span>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 dark:bg-[#222222] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${barColor}`}
            style={{ width: `${width}%` }}
          />
        </div>
        <svg className="w-10 h-4 overflow-visible shrink-0" viewBox="0 0 50 20">
          <path
            d={getSparklinePath(score)}
            fill="none"
            stroke={getSparklineColor(score)}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
        <span className="truncate" title={reason}>{reason}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider shrink-0">{relativeStrength}</span>
      </div>
    </div>
  );
}

export default function AIMarketSentiment() {
  const [data, setData] = useState<AIMarketBriefData | null>(null);
  const [pulseData, setPulseData] = useState<AIGlobalMarketPulseData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestIdRef = useRef<number>(0);

  const fetchBrief = async (forceRefresh = false) => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      if (!forceRefresh) {
        const cachedBrief = sessionStorage.getItem("marketBrief");
        if (cachedBrief) {
          try {
            const parsed = JSON.parse(cachedBrief);
            if (parsed && parsed.marketMood && Array.isArray(parsed.insights)) {
              setData(parsed);
              setIsLoading(false);
            }
          } catch {
            // ignore corrupted session cache
          }
        }
        const cachedPulse = sessionStorage.getItem("globalMarketPulse");
        if (cachedPulse) {
          try {
            const parsedPulse = JSON.parse(cachedPulse);
            if (parsedPulse && parsedPulse.sentiment && Array.isArray(parsedPulse.insights)) {
              setPulseData(parsedPulse);
            }
          } catch {
            // ignore corrupted session cache
          }
        }
      }

      const [briefRes, pulseRes] = await Promise.allSettled([
        getAIMarketBrief(forceRefresh),
        getAIGlobalMarketPulse(forceRefresh),
      ]);

      if (reqId !== requestIdRef.current) return;

      if (pulseRes.status === "fulfilled" && pulseRes.value && Array.isArray(pulseRes.value.insights)) {
        sessionStorage.setItem("globalMarketPulse", JSON.stringify(pulseRes.value));
        setPulseData(pulseRes.value);
      }

      if (briefRes.status === "fulfilled" && briefRes.value && briefRes.value.marketMood && Array.isArray(briefRes.value.sectorStrength)) {
        sessionStorage.setItem("marketBrief", JSON.stringify(briefRes.value));
        setData(briefRes.value);
      } else {
        throw new Error("Invalid schema received from market brief service");
      }
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      console.error("AI Brief fetch error:", err);

      const backup = sessionStorage.getItem("marketBrief");
      if (backup) {
        setData(JSON.parse(backup));
      } else {
        setErrorMsg("Unable to generate market summary right now.");
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchBrief();
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  const normalizedSectors = useMemo(() => {
    const raw = data?.sectorStrength || [];
    const maxScore = Math.max(...raw.map((s) => Number(s.score) || 0), 0);
    // Normalize legacy 0-10 LLM scores to the 0-100 scale in UI without modifying backend
    const scaleFactor = maxScore > 0 && maxScore <= 10 ? 10 : 1;
    return raw
      .map((s) => ({
        ...s,
        score: Math.max(0, Math.min(100, Math.round((Number(s.score) || 0) * scaleFactor))),
      }))
      .sort((a, b) => b.score - a.score);
  }, [data?.sectorStrength]);

  if (isLoading && !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-[#242424] dark:bg-[#111111] animate-pulse space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Brain className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Analyzing global markets…</h2>
              <div className="h-3 w-36 bg-slate-200 dark:bg-[#1C1C1C] rounded mt-1" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="h-16 rounded-lg bg-slate-100 dark:bg-[#141414]" />
          <div className="h-16 rounded-lg bg-slate-100 dark:bg-[#141414]" />
          <div className="h-16 rounded-lg bg-slate-100 dark:bg-[#141414]" />
        </div>
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div className="rounded-xl border border-rose-200 dark:border-rose-950 bg-white dark:bg-[#111111] p-6 flex flex-col items-center justify-center text-center gap-3 shadow-xs">
        <AlertCircle className="h-8 w-8 text-rose-500" />
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Market Summary Unavailable</h3>
          <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1">{errorMsg}</p>
        </div>
        <button
          type="button"
          onClick={() => fetchBrief(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Retry Analysis
        </button>
      </div>
    );
  }

  const brief = data!;
  const strongSectors = normalizedSectors.filter((s) => s.score >= 60);
  const neutralSectors = normalizedSectors.filter((s) => s.score >= 48 && s.score < 60);
  const bearishSectors = normalizedSectors.filter((s) => s.score < 48);

  const sectorBuckets = [
    { key: "high", title: "High Momentum", titleClass: "text-emerald-600 dark:text-emerald-400", items: strongSectors },
    { key: "moderate", title: "Moderate Momentum", titleClass: "text-amber-600 dark:text-amber-400", items: neutralSectors },
    { key: "bearish", title: "Weak Momentum", titleClass: "text-rose-600 dark:text-rose-400", items: bearishSectors },
  ].filter((bucket) => bucket.items.length > 0);

  const bucketGridCols =
    sectorBuckets.length === 1
      ? "grid-cols-1"
      : sectorBuckets.length === 2
        ? "grid-cols-1 lg:grid-cols-2"
        : "grid-cols-1 lg:grid-cols-3";

  const hasPulseSection = Boolean(pulseData && (pulseData.summary || (pulseData.insights && pulseData.insights.length > 0)));

  return (
    <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-4 sm:p-6 rounded-xl shadow-xs relative overflow-hidden transition-colors">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#242424] pb-3.5">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
            Market Summary
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
            Daily market mood, macro session takeaways, sector trends, and key risks
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchBrief(true)}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#202020] text-xs font-semibold transition-colors shrink-0 cursor-pointer disabled:opacity-60"
          title="Refresh summary"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* HERO SECTION: Main Telemetry & Overview */}
      <div className="mt-4 sm:mt-5 grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
        <div className="lg:col-span-5 flex flex-col gap-3">
          {/* Market Mood Card */}
          <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-3.5 sm:p-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">Market Mood</div>
              <div className="mt-0.5 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {brief.marketMood}
              </div>
            </div>
            <div className={`rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border ${brief.marketMood === "Bullish"
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : brief.marketMood === "Bearish"
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
              }`}>
              {brief.marketMood === "Bullish" ? "BUY" : brief.marketMood === "Bearish" ? "SELL" : "HOLD"}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 flex-1">
            <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-3.5 flex flex-col justify-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">Confidence</div>
              <div className="mt-0.5 text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white tracking-tight">
                {brief.confidence}%
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-3.5 flex flex-col justify-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">Risk Level</div>
              <div className={`mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight ${
                brief.riskLevel === "High"
                  ? "text-rose-600 dark:text-rose-400"
                  : brief.riskLevel === "Low"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
              }`}>
                {brief.riskLevel}
              </div>
            </div>
          </div>
        </div>

        {/* Overview Summary */}
        <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-3.5 sm:p-4 flex flex-col justify-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 mb-1.5">
            Market Overview
          </div>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-neutral-200 leading-relaxed font-normal">
            {brief.summary}
          </p>
        </div>
      </div>

      {/* MERGED INSIGHTS: Key Takeaways + Global Market Pulse (UI-only merge) */}
      <div className={`mt-4 sm:mt-5 grid grid-cols-1 gap-3.5 sm:gap-4 ${hasPulseSection ? "lg:grid-cols-2" : ""}`}>
        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
            Key Takeaways
          </h3>
          <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] divide-y divide-slate-200 dark:divide-[#242424]">
            {brief.insights.map((item: string, index: number) => (
              <div key={index} className="flex items-start gap-2.5 p-3 sm:p-3.5">
                <span className="text-[11px] font-mono font-bold text-slate-400 dark:text-neutral-500 mt-0.5 shrink-0">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </div>

        {hasPulseSection && pulseData && (
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Global Market Pulse
              </h3>
              {pulseData.generatedAt && (
                <span className="text-[10px] font-mono text-slate-400 dark:text-neutral-500">
                  {new Date(pulseData.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] divide-y divide-slate-200 dark:divide-[#242424]">
              {pulseData.summary && (
                <div className="p-3 sm:p-3.5 text-xs text-slate-700 dark:text-neutral-200 leading-relaxed border-l-2 border-l-blue-600 dark:border-l-blue-400">
                  {pulseData.summary}
                </div>
              )}
              {(pulseData.insights || []).slice(0, 3).map((bullet: string, index: number) => (
                <div key={index} className="flex items-start gap-2.5 p-3 sm:p-3.5">
                  <span className="text-[11px] font-mono font-bold text-slate-400 dark:text-neutral-500 mt-0.5 shrink-0">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">{bullet}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTOR MOMENTUM (Non-empty buckets only, adaptive columns) */}
      {sectorBuckets.length > 0 && (
        <div className="mt-4 sm:mt-5">
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
            Sector Momentum
          </h3>

          <div className={`grid ${bucketGridCols} gap-3.5 sm:gap-4 items-stretch`}>
            {sectorBuckets.map((bucket) => (
              <div
                key={bucket.key}
                className="bg-slate-50/70 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] p-3.5 sm:p-4 rounded-lg flex flex-col gap-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#242424]">
                  <h4 className={`text-[11px] font-bold uppercase tracking-wider ${bucket.titleClass}`}>
                    {bucket.title}
                  </h4>
                  <span className="text-[10px] font-mono text-slate-400 dark:text-neutral-500">
                    {bucket.items.length}
                  </span>
                </div>
                <div className={
                  sectorBuckets.length === 1
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
                    : "space-y-2.5 max-h-[300px] overflow-y-auto pr-0.5 custom-scrollbar"
                }>
                  {bucket.items.map((sector, index) => (
                    <SectorCard
                      key={`${sector.sector}-${index}`}
                      sector={sector.sector}
                      score={sector.score}
                      reason={sector.reason}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE MARKET THREAT */}
      <div className="mt-4 sm:mt-5 pt-4 border-t border-slate-100 dark:border-[#242424]">
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-3.5">
          <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Primary Risk Watch</span>
          </div>
          <p className="mt-1 text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
            {brief.todayRisk}
          </p>
        </div>
      </div>
    </div>
  );
}