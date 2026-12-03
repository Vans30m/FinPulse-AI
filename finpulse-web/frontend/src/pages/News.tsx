import { Calendar } from "lucide-react";
import { useEffect, memo, useMemo, useRef } from "react";
import AlertsTimeline from "../features/dashboard/components/AlertsTimeline";
import { useTheme } from "../context/ThemeContext";

function TradingViewCalendar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();

  // Determine whether effective theme is dark
  const isDarkMode = useMemo(() => {
    if (theme === 'system') {
      return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return theme === 'dark';
  }, [theme]);

  useEffect(() => {
    if (!containerRef.current) return;

    containerRef.current.innerHTML = "";

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-events.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      colorTheme: isDarkMode ? "dark" : "light",
      isTransparent: false,
      width: "100%",
      height: "490",
      locale: "en",
      importanceFilter: "-1,0,1",
      countryFilter: "us,eu,gb,jp,ch,ca,au,nz,in"
    });

    containerRef.current.appendChild(script);
  }, [isDarkMode]);

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-4 sm:p-5 h-[580px] sm:h-[620px] overflow-hidden flex flex-col shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)]">
      <div className="flex items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 dark:border-cyan-500/20 dark:bg-cyan-500/10 dark:text-cyan-400 shrink-0">
            <Calendar className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              Economic Calendar
            </h2>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              Real-time TradingView Events Feed
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
          Macro
        </span>
      </div>

      <div className="tradingview-widget-container flex-1 rounded-xl overflow-hidden border border-slate-200/60 dark:border-white/5" ref={containerRef}>
        <div className="tradingview-widget-container__widget"></div>
      </div>
    </div>
  );
}

const MemoizedTradingViewCalendar = memo(TradingViewCalendar);

export default function News() {
  return (
    <div className="space-y-5 sm:space-y-8 w-full max-w-7xl mx-auto px-2 sm:px-3 md:px-1 relative animate-fadeIn">

      {/* Header Section - Harmonized with Performance Analytics */}
      <div className="flex flex-col gap-3.5 sm:gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div className="min-w-0 max-w-full">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h1 className="text-lg sm:text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white font-display">
              Market News Feed
            </h1>
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300 border border-blue-500/20 dark:border-cyan-400/30 shrink-0">
              Live Wire
            </span>
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-200 mt-1">
            Real-time global coverage aggregated from financial networks &amp; macroeconomic schedules.
          </p>
        </div>
      </div>

      {/* Feed & Calendar Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
        <div className="lg:col-span-2 h-[580px] sm:h-[620px]">
          <AlertsTimeline fullPage />
        </div>
        <div className="lg:col-span-1 h-full">
          <MemoizedTradingViewCalendar />
        </div>
      </div>

    </div>
  );
}