import React from "react";
import type { FundamentalData, DailyMarketMetrics } from "../../services/marketService";

interface PriceInfoBarProps {
  hoveredData: any | null;
  fundamentals: FundamentalData | null;
  metrics: DailyMarketMetrics | null;
}

export const PriceInfoBar: React.FC<PriceInfoBarProps> = ({
  hoveredData,
  fundamentals,
  metrics,
}) => {
  if (!fundamentals || !metrics) {
    return (
      <div className="flex items-center justify-center py-2 px-3 bg-slate-50 dark:bg-[#0A0A0A]/40 rounded-xl border border-slate-100 dark:border-white/5 font-mono text-xs mb-4 text-slate-400">
        Syncing live market data feed...
      </div>
    );
  }

  // Crosshair override state vs. overall daily fundamentals snapshot
  const activePrice = hoveredData ? hoveredData.close : fundamentals.price;
  const activeOpen = hoveredData ? hoveredData.open : (fundamentals.open ?? metrics.previousClose);

  const rawDayHigh = metrics.dayHigh || activePrice;
  const rawDayLow = metrics.dayLow || activePrice;
  const dynamicDayHigh = activePrice > rawDayHigh ? activePrice : rawDayHigh;
  const dynamicDayLow = (activePrice > 0 && activePrice < rawDayLow) ? activePrice : rawDayLow;

  const activeHigh = hoveredData ? hoveredData.high : dynamicDayHigh;
  const activeLow = hoveredData ? hoveredData.low : dynamicDayLow;
  const activeVolume = hoveredData ? hoveredData.volume : metrics.currentVolume;

  const formatPrice = (val: number | null | undefined) => {
    if (val == null || isNaN(val)) return "N/A";
    return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatVolume = (val: number | null | undefined) => {
    if (val == null || isNaN(val)) return "N/A";
    if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
    if (val >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
    return val.toLocaleString();
  };

  // TradingView-style Candle Change & Percentage
  const candleChange = hoveredData
    ? (hoveredData.close != null && hoveredData.open != null ? hoveredData.close - hoveredData.open : 0)
    : (fundamentals.change ?? ((activePrice != null && metrics.previousClose) ? activePrice - metrics.previousClose : 0));

  const candleChangePercent = hoveredData
    ? (hoveredData.open && hoveredData.open !== 0 ? ((hoveredData.close - hoveredData.open) / hoveredData.open) * 100 : 0)
    : (fundamentals.changePercent ?? ((metrics.previousClose && metrics.previousClose !== 0 && activePrice != null) ? ((activePrice - metrics.previousClose) / metrics.previousClose) * 100 : 0));

  const isPositive = candleChange >= 0;
  const changeSign = isPositive ? "+" : "";

  return (
    <div className="flex flex-col gap-1.5 mb-2.5 sm:mb-3">
      {/* Row 1: Main Asset Details */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:flex md:flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1.5 py-1.5 px-2.5 sm:py-2 sm:px-3 bg-slate-50 dark:bg-[#0A0A0A]/40 rounded-xl border border-slate-100 dark:border-white/5 font-mono text-[10px] sm:text-xs">
        <span className="font-extrabold text-blue-600 dark:text-blue-400 uppercase col-span-3 sm:col-span-4 md:col-span-auto md:mr-2 truncate">
          {fundamentals.name || fundamentals.symbol || "Asset"}
        </span>
        
        <div className="flex items-center gap-1">
          <span className="font-bold text-slate-400 dark:text-slate-505 select-none">O:</span>
          <span className="font-extrabold text-slate-700 dark:text-slate-300">{formatPrice(activeOpen)}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-bold text-slate-400 dark:text-slate-505 select-none">H:</span>
          <span className="font-extrabold text-emerald-500">{formatPrice(activeHigh)}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-bold text-slate-400 dark:text-slate-505 select-none">L:</span>
          <span className="font-extrabold text-rose-500">{formatPrice(activeLow)}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-bold text-slate-400 dark:text-slate-505 select-none">C:</span>
          <span className="font-extrabold text-slate-700 dark:text-slate-300">{formatPrice(activePrice)}</span>
        </div>

        {/* TradingView-Style Candle Change & % Badge */}
        <div className="flex items-center gap-1.5 md:border-l md:border-slate-200 md:dark:border-white/10 md:pl-2.5">
          <span className={`font-black ${isPositive ? "text-emerald-500 dark:text-emerald-400" : "text-rose-500 dark:text-rose-400"}`}>
            {changeSign}{formatPrice(candleChange)}
          </span>
          <span className={`px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-black ${
            isPositive
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
          }`}>
            {changeSign}{candleChangePercent.toFixed(2)}%
          </span>
        </div>

        {/* Volume metrics */}
        <div className="flex items-center gap-1 md:border-l md:border-slate-200 md:dark:border-white/10 md:pl-2.5">
          <span className="font-bold text-slate-400 dark:text-slate-505 select-none">V:</span>
          <span className="font-extrabold text-slate-700 dark:text-slate-300">{formatVolume(activeVolume)}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-bold text-slate-400 dark:text-slate-505 select-none">Avg V:</span>
          <span className="font-extrabold text-slate-550 dark:text-slate-400">{formatVolume(metrics.avgVolume)}</span>
        </div>

        {/* Session reference anchors */}
        <div className="contents md:flex md:flex-wrap md:items-center gap-x-2.5 sm:gap-x-3 gap-y-1 md:border-l md:border-slate-200 md:dark:border-white/10 md:pl-2.5">
          <div className="flex items-center gap-1">
            <span className="font-bold text-slate-400 dark:text-slate-505 select-none">
              Prev <span className="hidden md:inline">Close</span>:
            </span>
            <span className="font-extrabold text-slate-550 dark:text-slate-400">{formatPrice(metrics.previousClose)}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="font-bold text-slate-400 dark:text-slate-505 select-none">Day H:</span>
            <span className="font-extrabold text-emerald-500/80">{formatPrice(dynamicDayHigh)}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="font-bold text-slate-400 dark:text-slate-505 select-none">Day L:</span>
            <span className="font-extrabold text-rose-500/80">{formatPrice(dynamicDayLow)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};