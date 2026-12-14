import { useState } from "react";
import { TrendingUp, TrendingDown, AlertCircle } from "lucide-react";
import { useChart } from "../../../context/ChartContext";
import { useMarketScreener } from "../../../hooks/useMarketScreeners";

interface Stock {
  symbol: string;
  name: string;
  price: string | number;
  change: string | number;
  changePercent: string | number;
}

type TabId = "Gainers" | "Losers";

export default function MarketScreeners() {
  const { openAsset } = useChart();
  const [activeTab, setActiveTab] = useState<TabId>("Gainers");

  const screenerType = activeTab === "Gainers" ? "gainers" : "losers";

  const {
    data: globalStocks = [],
    isLoading,
    error,
  } = useMarketScreener("global", screenerType);

  const tabs = [
    { id: "Gainers", label: "Global Top Gainers", icon: TrendingUp },
    { id: "Losers", label: "Global Top Losers", icon: TrendingDown },
  ] as const;

  if (isLoading) {
    return (
      <div className="w-full space-y-3">
        <div className="h-9 w-full bg-white dark:bg-[#111111] rounded-xl animate-pulse border border-slate-200 dark:border-[#242424]" />
        <div className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="min-w-[160px] sm:min-w-[185px] shrink-0 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl p-3.5 space-y-3">
              <div className="space-y-2">
                <div className="h-4 w-12 bg-slate-200 dark:bg-[#1C1C1C] rounded animate-pulse" />
                <div className="h-3 w-24 bg-slate-200 dark:bg-[#1C1C1C] rounded animate-pulse" />
              </div>
              <div className="space-y-2 pt-2">
                <div className="h-5 w-20 bg-slate-200 dark:bg-[#1C1C1C] rounded animate-pulse" />
                <div className="h-4 w-16 bg-slate-200 dark:bg-[#1C1C1C] rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 flex items-center gap-3 text-rose-500">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <p className="text-xs font-medium">Failed to load market screeners. Please try again later.</p>
      </div>
    );
  }

  const renderScreenerList = (stocks: Stock[]) => {
    if (stocks.length === 0) {
      return (
        <div className="p-6 rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] text-center text-slate-400 dark:text-neutral-500">
          <p className="text-xs">No assets match this criteria right now.</p>
        </div>
      );
    }

    return (
      <div className="flex overflow-x-auto gap-2.5 sm:gap-3 pt-1 pb-2 snap-x snap-mandatory scrollbar-none">
        {stocks.map((stock: Stock) => {
          const isPositive = Number(stock.changePercent) >= 0;

          return (
            <button
              key={stock.symbol}
              type="button"
              onClick={() =>
                openAsset({
                  symbol: stock.symbol,
                  yahooSymbol: stock.symbol,
                  name: stock.name,
                  exchange: "Global",
                  type: "Stock",
                  price: Number(stock.price),
                  change: Number(stock.change),
                  changePercent: Number(stock.changePercent),
                })
              }
              className="min-w-[160px] sm:min-w-[185px] shrink-0 snap-start rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-3.5 text-left hover:border-blue-500/40 dark:hover:border-blue-400/40 cursor-pointer group transition-colors flex flex-col justify-between shadow-xs"
            >
              <div className="mb-2">
                <span className="text-xs font-bold tracking-wide text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors block uppercase">
                  {stock.symbol}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-neutral-400 block truncate mt-0.5 max-w-[135px]" title={stock.name}>
                  {stock.name}
                </span>
              </div>

              <div>
                <span className="text-sm font-bold font-mono tracking-tight text-slate-900 dark:text-white block">
                  $
                  {Number(stock.price).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>

                <div className="flex items-center justify-between gap-1 mt-1">
                  <span className={`text-xs font-mono font-semibold ${isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                    {isPositive ? "+" : "-"}{" "}
                    {Math.abs(Number(stock.change)).toFixed(2)}
                  </span>

                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    isPositive
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                  }`}>
                    {isPositive ? "+" : ""}{Number(stock.changePercent).toFixed(2)}%
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full space-y-3">
      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-[#242424]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 pb-2.5 pt-1 text-xs font-semibold transition-colors relative focus:outline-none px-1 tracking-tight cursor-pointer ${
                isActive
                  ? "text-blue-600 dark:text-blue-400 font-bold"
                  : "text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {isActive && (
                <span className="absolute bottom-[-1px] left-0 w-full h-[2px] bg-blue-600 dark:bg-blue-400 rounded-t-full" />
              )}
            </button>
          );
        })}
      </div>

      {renderScreenerList(globalStocks)}
    </div>
  );
}