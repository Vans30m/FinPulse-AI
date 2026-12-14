import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  RefreshCcw,
  Trophy,
} from "lucide-react";
import type { CagrTimeframe, RollingCagrPoint } from "./rollingCagrTypes";
import RollingCagrKpiCards from "./RollingCagrKpiCards";
import RollingCagrChart from "./RollingCagrChart";
import API_BASE_URL from "../../../../config/api";
import toast from "react-hot-toast";

const timeframeOptions: CagrTimeframe[] = ["1Y", "3Y", "5Y", "10Y", "MAX"];

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function exportChartSeries(data: RollingCagrPoint[], timeframe: CagrTimeframe) {
  const rows = ["Period,Portfolio,NIFTY50,SP500,NASDAQ,Gold,Bitcoin"];
  data.forEach((item) => {
    rows.push(`${item.period},${item.portfolio},${item.nifty50},${item.sp500},${item.nasdaq},${item.gold},${item.bitcoin}`);
  });
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `rolling-cagr-chart-${timeframe.toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  toast.success("Rolling CAGR data exported!");
}

export default function RollingCagrSection() {
  const [timeframe, setTimeframe] = useState<CagrTimeframe>("5Y");
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [cagrData, setCagrData] = useState<{ series: RollingCagrPoint[], kpis: any[] } | null>(null);

  useEffect(() => {
    setLoading(true);
    const storedUser = JSON.parse(localStorage.getItem('finpulse-user') || '{}');
    const userId = storedUser.id;
    const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token');
    const headers: any = {};
    if (userId) headers['X-User-Id'] = userId;
    if (token) headers['Authorization'] = `Bearer ${token}`;

    fetch(`${API_BASE_URL}/api/portfolio/rolling-cagr?timeframe=${timeframe}`, { headers })
      .then(res => res.json())
      .then(data => {
        setCagrData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [timeframe]);

  const data = cagrData?.series || [];
  const kpis = cagrData?.kpis || [];

  const latest = data[data.length - 1];
  const empty = data.length === 0;

  const benchmarkComparison = latest
    ? [
        { label: "NIFTY 50", value: latest.nifty50 },
        { label: "S&P 500", value: latest.sp500 },
        { label: "NASDAQ", value: latest.nasdaq },
        { label: "Gold", value: latest.gold },
        { label: "Bitcoin", value: latest.bitcoin },
      ].map((item) => {
        const diff = latest.portfolio - item.value;
        return {
          ...item,
          diff,
          outperform: diff >= 0,
        };
      })
    : [];

  const portfolioValues = data.map((point) => point.portfolio);
  const highest = portfolioValues.length ? Math.max(...portfolioValues) : 0;
  const lowest = portfolioValues.length ? Math.min(...portfolioValues) : 0;
  const avg = portfolioValues.length ? portfolioValues.reduce((a, b) => a + b, 0) / portfolioValues.length : 0;
  const med = median(portfolioValues);
  const bestPeriod = data.find((d) => d.portfolio === highest)?.period ?? "-";
  const worstPeriod = data.find((d) => d.portfolio === lowest)?.period ?? "-";

  const stats = [
    { label: "Highest CAGR", value: `${highest.toFixed(2)}%` },
    { label: "Lowest CAGR", value: `${lowest.toFixed(2)}%` },
    { label: "Average CAGR", value: `${avg.toFixed(2)}%` },
    { label: "Median CAGR", value: `${med.toFixed(2)}%` },
    { label: "Best Period", value: bestPeriod },
    { label: "Worst Period", value: worstPeriod },
  ];

  const outperformingBenchmarks = benchmarkComparison.filter((item) => item.outperform).map((item) => item.label);
  const underperformingBenchmarks = benchmarkComparison.filter((item) => !item.outperform).map((item) => item.label);
  const niftyComparison = benchmarkComparison.find((item) => item.label === "NIFTY 50");
  const insights = [
    `Portfolio CAGR outpaced ${outperformingBenchmarks.join(", ") || "no selected benchmarks"}${underperformingBenchmarks.length > 0 ? `, but lagged ${underperformingBenchmarks.join(", ")}` : ""}.`,
    niftyComparison
      ? `Portfolio CAGR ${niftyComparison.outperform ? "outperformed" : "underperformed"} NIFTY 50 by ${niftyComparison.diff >= 0 ? "+" : "-"}${Math.abs(niftyComparison.diff).toFixed(2)}% in the latest rolling window.`
      : "NIFTY 50 comparison is unavailable for the latest rolling window.",
    "Bitcoin remains the most volatile comparator; use it as a risk ceiling benchmark.",
    "Median CAGR staying close to average suggests relatively stable compounding quality.",
  ];

  return (
    <section className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-3.5 sm:p-5 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-3 border-b border-slate-100 dark:border-[#242424] pb-3">
        <div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight uppercase">Rolling CAGR</h3>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">Compounded annual growth trajectory across rolling windows and benchmark overlays.</p>
        </div>

        <div className="flex bg-slate-50 dark:bg-[#141414] p-1 rounded-xl border border-slate-200 dark:border-[#242424] w-fit">
          {timeframeOptions.map((option) => (
            <button
              key={option}
              onClick={() => {
                setLoading(true);
                setTimeout(() => {
                  setTimeframe(option);
                  setLoading(false);
                }, 180);
              }}
              className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-wider transition-all ${
                timeframe === option ? "bg-gradient-to-r from-blue-600 to-blue-500 dark:from-blue-500 dark:to-blue-400 text-white shadow-xs" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl border border-slate-205 dark:border-[#242424] bg-slate-50 dark:bg-[#141414]" />
            ))}
          </div>
          <div className="h-[360px] rounded-2xl border border-slate-205 dark:border-[#242424] bg-slate-50 dark:bg-[#141414]" />
        </div>
      ) : empty ? (
        <div className="rounded-2xl border border-slate-205 dark:border-[#242424] bg-slate-50 dark:bg-[#141414] p-10 text-center">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No CAGR series available for selected range.</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 250);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-blue-500/20 dark:border-blue-400/25 bg-blue-600/10 dark:bg-blue-400/15 px-4 py-2 text-xs font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 hover:bg-blue-600/20 dark:hover:bg-blue-400/25 transition-colors"
          >
            <RefreshCcw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      ) : (
        <>
          <div className="mt-3.5 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <div className="bg-slate-50/70 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-3.5">
              <div className="flex items-center gap-1.5 mb-2.5 border-b border-slate-200/70 dark:border-[#242424] pb-2">
                <Trophy className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">Benchmark Comparison</span>
              </div>

              <div className="space-y-1.5 sm:space-y-2">
                {benchmarkComparison.map((item) => (
                  <div key={item.label} className="flex items-center justify-between rounded-lg border border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#141414] px-2.5 py-1.5 sm:px-3 sm:py-2">
                    <div>
                      <p className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white">{item.label}</p>
                      <p className="text-[9px] sm:text-[10px] text-slate-400 font-medium">Benchmark CAGR {item.value.toFixed(2)}%</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-[11px] sm:text-xs font-black font-mono ${item.outperform ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                        {item.diff >= 0 ? "+" : ""}{item.diff.toFixed(2)}%
                      </p>
                      <span className={`text-[8px] sm:text-[9px] font-bold uppercase tracking-wider ${item.outperform ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                        {item.outperform ? "Outperform" : "Underperform"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-50/70 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-3.5">
              <div className="flex items-center gap-1.5 mb-2.5 border-b border-slate-200/70 dark:border-[#242424] pb-2">
                <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">CAGR Statistics</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {stats.map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#141414] p-2 sm:p-2.5">
                    <p className="text-[8px] sm:text-[9px] text-slate-400 uppercase font-bold tracking-wider">{stat.label}</p>
                    <p className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white font-mono mt-0.5">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3.5 bg-slate-50/70 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-3 sm:p-3.5">
            <div className="flex items-center gap-1.5 border-b border-slate-200/70 dark:border-[#242424] pb-2 mb-2.5">
              <Trophy className="h-3.5 w-3.5 text-purple-500" />
              <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">AI CAGR Insights</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-2.5">
              {insights.map((insight) => (
                <div key={insight} className="rounded-lg border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.02] p-2 sm:p-2.5 text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 font-medium leading-relaxed shadow-2xs">
                  {insight}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-205 dark:border-[#242424] bg-slate-50 dark:bg-[#141414] overflow-hidden">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-left"
            >
              <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                <Info className="h-3.5 w-3.5 text-indigo-400" /> What is CAGR?
              </span>
              <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>

            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="px-4 pb-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed border-t border-slate-205 dark:border-[#242424]">
                    CAGR (Compound Annual Growth Rate) reflects the smoothed annual growth of an investment over a period, assuming profits are reinvested.
                    It helps compare strategies across different horizons by normalizing volatile returns into a consistent annualized metric.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:flex sm:flex-row sm:justify-end gap-2">
            <button
              onClick={() => exportChartSeries(data, timeframe)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#141414] hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-205 dark:border-[#242424] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
            >
              <FileText className="h-3.5 w-3.5 text-blue-400" /> Export CSV
            </button>
            <button
              onClick={() => exportChartSeries(data, timeframe)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#141414] hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-205 dark:border-[#242424] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" /> Export Excel
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#141414] hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-205 dark:border-[#242424] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
            >
              <Download className="h-3.5 w-3.5 text-purple-400" /> Export PDF
            </button>
            <button
              onClick={() => exportChartSeries(data, timeframe)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#141414] hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-205 dark:border-[#242424] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
            >
              <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Download Chart
            </button>
          </div>
        </>
      )}
    </section>
  );
}
