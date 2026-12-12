import { useMemo, useState, useEffect } from "react";
import CandlestickChart from "../../../components/charts/CandlestickChart";
import { TrendingUp, ArrowUpRight, ArrowDownRight, Wallet, TrendingDown, DollarSign } from "lucide-react";
import { Link } from "react-router-dom";

interface Props {
  data: {
    month: string;
    value: number;
    invested: number;
    profit: number;
  }[];
  currencySymbol?: string;
}

export default function PortfolioPerformanceChart({
  data: initialData,
  currencySymbol = "$",
}: Props) {
  const hasNoData = !initialData || initialData.length === 0;

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Keep the API's month labels aligned with the chart's real calendar dates.
  const mappedChartData = useMemo(() => {
    if (!initialData || initialData.length === 0) return [];
    return initialData.map((d, index) => {
      const match = d.month.match(/^([A-Z][a-z]{2}) '(\d{2})$/);
      const monthIndex = match ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(match[1]) : -1;
      const date = monthIndex >= 0 && match
        ? new Date(Date.UTC(2000 + Number(match[2]), monthIndex, 1))
        : new Date(Date.UTC(2025, index, 1));
      const timeStr = date.toISOString().split("T")[0];
      return {
        time: timeStr,
        invested: d.invested,
        value: d.value
      };
    });
  }, [initialData]);

  const seriesKeys = useMemo(() => [
    { key: "invested", color: "#3b82f6" }, // Blue line for how much is invested
    { key: "value", color: "#10b981" }      // Green line for how much is made (current value)
  ], []);

  if (hasNoData) {
    return (
      <div className="glass-panel p-6 flex flex-col justify-center items-center py-20 text-center">
        <TrendingUp className="h-10 w-10 text-slate-300 dark:text-slate-700 mb-3" />
        <h3 className="font-extrabold text-base text-slate-750 dark:text-white">
          Portfolio Performance History
        </h3>
        <p className="text-xs text-slate-400 mt-1.5 max-w-xs">
          No transaction history found. Your performance chart will generate automatically once you add your first transaction.
        </p>
      </div>
    );
  }

  // Calculate summary stats using the last available data point
  const lastPoint = initialData[initialData.length - 1];
  const totalInvested = lastPoint?.invested ?? 0;
  const currentValue = lastPoint?.value ?? 0;
  const totalProfit = lastPoint?.profit ?? (currentValue - totalInvested);
  const profitPercentage = totalInvested > 0 ? (totalProfit / totalInvested) * 100 : 0;
  const isProfit = totalProfit >= 0;

  return (
    <div className="glass-panel p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center justify-between w-full md:w-auto gap-4">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Portfolio Performance
            </h2>
          </div>
          <Link
            to="/performance"
            className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.02] text-slate-500 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white transition-all shadow-sm flex items-center gap-1 shrink-0"
          >
            <span>Compare Benchmarks</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        
        {/* Performance Legend & Quick Stats */}
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded bg-blue-500" />
            <span className="text-slate-500 dark:text-slate-400 font-semibold">Invested Amount</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded bg-emerald-500" />
            <span className="text-slate-500 dark:text-slate-400 font-semibold">Current Value (Made)</span>
          </div>
        </div>
      </div>

      <div className="w-full pb-4">
        <CandlestickChart
          customMultiData={mappedChartData}
          seriesKeys={seriesKeys}
          chartType="multiline"
          height={isMobile ? 220 : 320}
          currencySymbol={currencySymbol}
        />
      </div>
    </div>
  );
}