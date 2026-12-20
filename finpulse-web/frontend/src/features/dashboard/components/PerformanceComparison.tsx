import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  LineChart as LineChartIcon,
  TrendingUp,
  TrendingDown,
  Activity,
  PieChart as PieIcon,
  Layers,
  AlertCircle,
  CheckCircle as CheckCircle2,
  ChevronDown,
  Check
} from "lucide-react";
import { motion } from "framer-motion";
import RollingCagrSection from "./performance/RollingCagrSection";
import BenchmarkRadarSection from "./performance/BenchmarkRadarSection";
import { getFundamentals } from "../../../services/marketService";
import { getBenchmarkComparison } from "../../../services/portfolioService";
import { processCumulativeData } from "../../../utils/chartUtils";
import CumulativeReturnChart from "./performance/CumulativeReturnChart";
import AIPortfolioAdvisorSection from "../../portfolio/components/AIPortfolioAdvisorSection";
import API_BASE_URL from "../../../config/api";
import { useAppData } from "../../../context/AppDataContext";
import PageLoader from "../../../components/ui/PageLoader";

export default function PerformanceComparison() {
  const navigate = useNavigate();
  const { user } = useAppData();
  const [loading, setLoading] = useState(true);
  const [holdings, setHoldings] = useState<any[]>([]);
  const [usdToInrRate, setUsdToInrRate] = useState<number>(() => {
    const cached = sessionStorage.getItem("usdToInrRate");
    return cached ? parseFloat(cached) : 83.45;
  });
  const [usdToEurRate, setUsdToEurRate] = useState<number>(() => {
    const cached = sessionStorage.getItem("usdToEurRate");
    return cached ? parseFloat(cached) : 0.92;
  });
  const [usdToGbpRate, setUsdToGbpRate] = useState<number>(() => {
    const cached = sessionStorage.getItem("usdToGbpRate");
    return cached ? parseFloat(cached) : 0.79;
  });

  // Benchmark Comparison states
  const [benchmarkTicker, setBenchmarkTicker] = useState<string>("^GSPC");
  const [benchmarkTimeframe, setBenchmarkTimeframe] = useState<string>("1M");
  const [showBenchmarkMenu, setShowBenchmarkMenu] = useState<boolean>(false);
  const benchmarkMenuRef = useRef<HTMLDivElement>(null);
  const lastRefreshAtRef = useRef<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [comparisonLoading, setComparisonLoading] = useState<boolean>(true);
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [comparisonData, setComparisonData] = useState<{ series: any[], stats: any, constituents: any[] } | null>(null);

  // AI Advisor integration state
  const [advisorData, setAdvisorData] = useState<any>(null);
  const [advisorLoading, setAdvisorLoading] = useState<boolean>(true);
  const [isMobileChart, setIsMobileChart] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobileChart(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (benchmarkMenuRef.current && !benchmarkMenuRef.current.contains(event.target as Node)) {
        setShowBenchmarkMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowBenchmarkMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const BENCHMARK_OPTIONS: { name: string; symbol: string; category: "Indices" | "Assets" }[] = [
    { name: "NIFTY 50", symbol: "^NSEI", category: "Indices" },
    { name: "SENSEX", symbol: "^BSESN", category: "Indices" },
    { name: "NASDAQ Composite", symbol: "^IXIC", category: "Indices" },
    { name: "S&P 500", symbol: "^GSPC", category: "Indices" },
    { name: "Dow Jones", symbol: "^DJI", category: "Indices" },
    { name: "Russell 2000", symbol: "^RUT", category: "Indices" },
    { name: "EURO STOXX 50", symbol: "^STOXX50E", category: "Indices" },
    { name: "FTSE 100", symbol: "^FTSE", category: "Indices" },
    { name: "DAX", symbol: "^GDAXI", category: "Indices" },
    { name: "CAC 40", symbol: "^FCHI", category: "Indices" },
    { name: "Nikkei 225", symbol: "^N225", category: "Indices" },
    { name: "Hang Seng", symbol: "^HSI", category: "Indices" },
    { name: "Taiwan Weighted", symbol: "^TWII", category: "Indices" },
    { name: "KOSPI", symbol: "^KS11", category: "Indices" },
    { name: "Gold", symbol: "GC=F", category: "Assets" },
    { name: "Silver", symbol: "SI=F", category: "Assets" },
    { name: "Bitcoin", symbol: "BTC-USD", category: "Assets" },
    { name: "Ethereum", symbol: "ETH-USD", category: "Assets" }
  ];

  const loadPerformanceData = async (silent = false, forceAdvisor = false) => {
    if (!silent) {
      setLoading(true);
    }
    lastRefreshAtRef.current = Date.now();
    try {
      const storedUser = JSON.parse(localStorage.getItem('finpulse-user') || '{}');
      const userId = storedUser.id;
      const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token');
      const headers: any = {};
      if (userId) headers['X-User-Id'] = userId;
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const holdingsRes = await fetch(`${API_BASE_URL}/api/portfolio/holdings`, { headers });

      if (holdingsRes.ok) {
        const data = await holdingsRes.json();
        const allHoldings = (data.sections || []).flatMap((s: any) =>
          (s.holdings || [])
            .filter((h: any) => Math.abs(Number(h.shares) || 0) > 0.0001)
            .map((h: any) => ({ ...h, marketId: s.id }))
        );
        setHoldings(allHoldings);
      }

      // Fetch AI Advisor data on initial load, when uncached, or when explicitly recalculated
      const advisorCacheKey = `portfolioAdvisor:v4:${userId || "anonymous"}`;
      const cachedAdvisor = sessionStorage.getItem(advisorCacheKey);
      if (cachedAdvisor) {
        try {
          setAdvisorData(JSON.parse(cachedAdvisor));
          setAdvisorLoading(false);
        } catch { }
      }

      if (!silent || forceAdvisor || !cachedAdvisor) {
        fetch(`${API_BASE_URL}/api/ai/portfolio-advisor`, { headers })
          .then(async res => {
            if (res.ok) {
              const data = await res.json();
              setAdvisorData(data);
              sessionStorage.setItem(advisorCacheKey, JSON.stringify(data));
            }
          })
          .catch(err => console.error("Advisor load failed:", err))
          .finally(() => setAdvisorLoading(false));
      }
    } catch (err) {
      console.error("Failed to load performance data:", err);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadPerformanceData(false);
    fetchSingleRate('INR');

    // Silent background refresh every 30s without unmounting charts/tabs
    const interval = setInterval(() => {
      if (!document.hidden) {
        loadPerformanceData(true);
      }
    }, 30000);

    const handleFocus = () => {
      if (!document.hidden && Date.now() - lastRefreshAtRef.current > 15000) {
        loadPerformanceData(true);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key.includes('finpulse_virtual_') ||
        e.key.includes('finpulse_token') ||
        e.key.includes('finpulse-user')
      ) {
        loadPerformanceData(true);
      }
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleStorage);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const fetchBenchmarkComparison = async (signal?: AbortSignal, silent = false) => {
    if (!silent) {
      setComparisonLoading(true);
    }
    setComparisonError(null);
    try {
      const data = await getBenchmarkComparison(benchmarkTicker, benchmarkTimeframe, signal);
      setComparisonData(data);
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      setComparisonError(err.message || "Failed to load benchmark comparison");
    } finally {
      if (!signal?.aborted && !silent) {
        setComparisonLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(() => {
      fetchBenchmarkComparison(controller.signal);
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [benchmarkTicker, benchmarkTimeframe]);

  const getCurrencyCode = (currencyString?: string): 'USD' | 'INR' | 'EUR' | 'GBP' => {
    if (!currencyString) return 'INR';
    if (currencyString.toUpperCase().includes('INR') || currencyString.includes('₹')) return 'INR';
    if (currencyString.toUpperCase().includes('USD') || currencyString.includes('$')) return 'USD';
    if (currencyString.toUpperCase().includes('EUR') || currencyString.includes('€')) return 'EUR';
    if (currencyString.toUpperCase().includes('GBP') || currencyString.includes('£')) return 'GBP';
    return 'INR';
  };

  const [portfolioCurrency, setPortfolioCurrency] = useState<'USD' | 'INR' | 'EUR' | 'GBP'>(() => getCurrencyCode(user?.currency));

  useEffect(() => {
    if (user?.currency) {
      setPortfolioCurrency(getCurrencyCode(user.currency));
    }
  }, [user?.currency]);

  const fetchSingleRate = async (code: 'USD' | 'INR' | 'EUR' | 'GBP') => {
    if (code === 'USD') return;
    if (code === 'INR') {
      try {
        const inrData = await getFundamentals('USDINR=X');
        if (inrData && inrData.price) {
          setUsdToInrRate(inrData.price);
          sessionStorage.setItem('usdToInrRate', inrData.price.toString());
        }
      } catch { }
    } else if (code === 'EUR') {
      try {
        const eurData = await getFundamentals('USDEUR=X');
        if (eurData && eurData.price) {
          setUsdToEurRate(eurData.price);
          sessionStorage.setItem('usdToEurRate', eurData.price.toString());
        }
      } catch { }
    } else if (code === 'GBP') {
      try {
        const gbpData = await getFundamentals('USDGBP=X');
        if (gbpData && gbpData.price) {
          setUsdToGbpRate(gbpData.price);
          sessionStorage.setItem('usdToGbpRate', gbpData.price.toString());
        }
      } catch { }
    }
  };

  const handleCurrencyChange = (newCurrency: 'USD' | 'INR' | 'EUR' | 'GBP') => {
    setPortfolioCurrency(newCurrency);
    fetchSingleRate(newCurrency);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        fetchSingleRate(portfolioCurrency),
        portfolioCurrency !== 'INR' ? fetchSingleRate('INR') : Promise.resolve(),
        loadPerformanceData(true, true),
        fetchBenchmarkComparison(undefined, true),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const isDomesticAsset = (marketId?: string, ticker?: string) => {
    const upper = (ticker || '').toUpperCase();
    return marketId === 'domestic' || upper.endsWith('.NS') || upper.endsWith('.BO');
  };

  const processedSeries = useMemo(() => {
    if (!comparisonData || !comparisonData.series) return [];
    return processCumulativeData(comparisonData.series);
  }, [comparisonData]);

  const activeBenchmarkName = useMemo(() => {
    return BENCHMARK_OPTIONS.find(b => b.symbol === benchmarkTicker)?.name || "Benchmark";
  }, [benchmarkTicker]);

  const hasComparisonStats = Boolean(
    comparisonData?.stats &&
    typeof comparisonData.stats.alpha === "number" &&
    typeof comparisonData.stats.portfolioReturn === "number" &&
    typeof comparisonData.stats.benchmarkReturn === "number"
  );

  const TIMEFRAME_OPTIONS = ["1M", "6M", "YTD", "1Y", "ALL"];

  const portfolioStats = useMemo(() => {
    let totalValuation = 0;
    let totalCost = 0;
    let totalGain = 0;

    holdings.forEach(h => {
      const positionUnits = Number(h.shares) || 0;
      const absShares = Math.abs(positionUnits);
      const marketValue = absShares * (Number(h.currentPrice) || 0);
      const costBasis = absShares * (Number(h.avgCost) || 0);
      const gain = positionUnits < 0 ? costBasis - marketValue : marketValue - costBasis;

      let value = h.marketValue ?? (marketValue || 0);
      let cost = h.avgCost !== undefined ? costBasis : 0;
      let pnl = typeof h.totalGain === 'number' ? h.totalGain : gain;

      if (isDomesticAsset(h.marketId, h.ticker)) {
        value = value / usdToInrRate;
        cost = cost / usdToInrRate;
        pnl = pnl / usdToInrRate;
      }

      totalValuation += value;
      totalCost += cost;
      totalGain += pnl;
    });

    const yieldReturn = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;

    return {
      totalValuation,
      totalCost,
      totalGain,
      yieldReturn
    };
  }, [holdings, usdToInrRate]);

  const contributors = useMemo(() => {
    return holdings
      .map((h) => {
        const positionUnits = Number(h.shares) || 0;
        const absShares = Math.abs(positionUnits);
        const marketValue = absShares * (Number(h.currentPrice) || 0);
        const costBasis = absShares * (Number(h.avgCost) || 0);
        const totalGain = typeof h.totalGain === 'number' ? h.totalGain : (positionUnits < 0 ? costBasis - marketValue : marketValue - costBasis);
        const gainPercent = costBasis > 0 ? (totalGain / costBasis) * 100 : 0;

        return {
          ...h,
          numericTotalGain: totalGain,
          numericGainPercent: gainPercent
        };
      })
      .filter(h => h.numericTotalGain > 0)
      .sort((a, b) => b.numericTotalGain - a.numericTotalGain)
      .map(h => ({
        symbol: h.ticker,
        name: h.name,
        marketId: h.marketId,
        profit: h.numericTotalGain,
        return: `${h.numericGainPercent >= 0 ? "+" : ""}${h.numericGainPercent.toFixed(2)}%`
      }));
  }, [holdings]);

  const losses = useMemo(() => {
    return holdings
      .map((h) => {
        const positionUnits = Number(h.shares) || 0;
        const absShares = Math.abs(positionUnits);
        const marketValue = absShares * (Number(h.currentPrice) || 0);
        const costBasis = absShares * (Number(h.avgCost) || 0);
        const totalGain = typeof h.totalGain === 'number' ? h.totalGain : (positionUnits < 0 ? costBasis - marketValue : marketValue - costBasis);
        const gainPercent = costBasis > 0 ? (totalGain / costBasis) * 100 : 0;

        return {
          ...h,
          numericTotalGain: totalGain,
          numericGainPercent: gainPercent
        };
      })
      .filter(h => h.numericTotalGain < 0)
      .sort((a, b) => a.numericTotalGain - b.numericTotalGain)
      .map(h => ({
        symbol: h.ticker,
        name: h.name,
        marketId: h.marketId,
        loss: h.numericTotalGain,
        return: `${h.numericGainPercent.toFixed(2)}%`
      }));
  }, [holdings]);

  const [activeTab, setActiveTab] = useState<"overview" | "metrics" | "ai">("overview");

  if (loading) {
    return <PageLoader title="Performance Center" message="Analyzing risk metrics, calculating CAGR trajectories, and compiling benchmark comparison stats..." />;
  }

  if (holdings.length === 0) {
    return (
      <div className="space-y-6 sm:space-y-8 text-slate-900 dark:text-slate-100 font-sans selection:bg-blue-500/25 selection:text-white px-2 sm:px-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight uppercase">Performance Analytics Center</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Portfolio return analytics, risk attribution, and benchmark tracking.</p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-6 sm:p-16 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl space-y-5 sm:space-y-6">
          <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
            <Activity className="h-7 w-7 sm:h-8 sm:w-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Solvency & Performance Metrics Locked</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
              No assets or transactions found. Please add holdings or transaction logs in the **Portfolio** tab to unlock real-time performance tracking.
            </p>
          </div>
          <button
            onClick={() => navigate("/portfolio")}
            className="px-4 py-2.5 sm:px-6 sm:py-3 bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-blue-600/10"
          >
            Go to Portfolio Dashboard
          </button>
        </div>
      </div>
    );
  }

  const getCurrencySymbol = (currencyCode?: 'USD' | 'INR' | 'EUR' | 'GBP') => {
    if (currencyCode === 'USD') return '$';
    if (currencyCode === 'EUR') return '€';
    if (currencyCode === 'GBP') return '£';
    return '₹';
  };
  const cSymbol = getCurrencySymbol(portfolioCurrency);

  const formatSignedCurrency = (value: number) => {
    const absolute = Math.abs(value).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const sign = value < 0 ? '-' : '+';
    return `${sign}${cSymbol}${absolute}`;
  };

  const formatCurrency = (value: number) => `${cSymbol}${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const normalizeHoldingValueForDisplay = (value: number, marketId?: string, ticker?: string) => {
    if (isDomesticAsset(marketId, ticker)) {
      const valueInUsd = value / usdToInrRate;
      if (portfolioCurrency === 'INR') return value;
      if (portfolioCurrency === 'USD') return valueInUsd;
      if (portfolioCurrency === 'EUR') return valueInUsd * usdToEurRate;
      if (portfolioCurrency === 'GBP') return valueInUsd * usdToGbpRate;
      return value;
    }

    if (portfolioCurrency === 'INR') return value * usdToInrRate;
    if (portfolioCurrency === 'USD') return value;
    if (portfolioCurrency === 'EUR') return value * usdToEurRate;
    if (portfolioCurrency === 'GBP') return value * usdToGbpRate;
    return value;
  };

  const displayGain =
    portfolioCurrency === 'INR' ? portfolioStats.totalGain * usdToInrRate :
      portfolioCurrency === 'EUR' ? portfolioStats.totalGain * usdToEurRate :
        portfolioCurrency === 'GBP' ? portfolioStats.totalGain * usdToGbpRate :
          portfolioStats.totalGain;

  const displayValuation =
    portfolioCurrency === 'INR' ? portfolioStats.totalValuation * usdToInrRate :
      portfolioCurrency === 'EUR' ? portfolioStats.totalValuation * usdToEurRate :
        portfolioCurrency === 'GBP' ? portfolioStats.totalValuation * usdToGbpRate :
          portfolioStats.totalValuation;

  return (
    <div className="space-y-5 sm:space-y-8 w-full max-w-7xl mx-auto px-2 sm:px-3 md:px-1 relative animate-fadeIn">
      {/* HEADER SECTION WITH REFRESH TRIGGER */}
      <div className="flex flex-col gap-3.5 sm:gap-4 border-b border-slate-100 dark:border-[#242424] pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4">
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h1 className="text-lg sm:text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white font-display">
                Performance Analytics
              </h1>
            </div>
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Returns, benchmark comparison, and risk metrics.
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-2.5 flex-wrap w-full md:w-auto">
            {/* Currency Pill Selector (matching portfolio layout) */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar scrollbar-none max-w-full">
              {[
                { code: 'USD', symbol: '$' },
                { code: 'INR', symbol: '₹' },
                { code: 'EUR', symbol: '€' },
                { code: 'GBP', symbol: '£' }
              ].map((cur) => (
                <button
                  key={cur.code}
                  onClick={() => handleCurrencyChange(cur.code as 'USD' | 'INR' | 'EUR' | 'GBP')}
                  aria-pressed={portfolioCurrency === cur.code}
                  className={`currency-selector ${portfolioCurrency === cur.code ? 'currency-selector-active' : ''} px-2 sm:px-2.5 py-1 rounded-md text-[9px] font-bold border transition-all whitespace-nowrap min-h-[28px] sm:min-h-[30px] flex items-center justify-center ${portfolioCurrency === cur.code
                    ? 'bg-blue-600 dark:bg-blue-500 text-white border-transparent font-black shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/5'
                    }`}
                >
                  {cur.code} ({cur.symbol})
                </button>
              ))}
            </div>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-wider bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/5 shadow-sm transition-all min-h-[28px] sm:min-h-[30px] active:scale-95 cursor-pointer shrink-0 disabled:opacity-60"
            >
              <Activity className={`h-3 w-3 text-blue-600 dark:text-blue-400 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Refreshing" : "Recalculate"}</span>
            </button>
          </div>
        </div>

        {/* TABS CONTROLLER */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-1 px-1 -mx-1">
          {[
            { id: "overview", label: "Overview & Returns", icon: LineChartIcon },
            { id: "metrics", label: "Risk & Rolling Metrics", icon: Layers },
            { id: "ai", label: "Portfolio Review", icon: TrendingUp }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`performance-analytics-tab flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap min-h-[32px] sm:min-h-[36px] cursor-pointer shrink-0 border ${isActive
                    ? "performance-tab-active bg-blue-600 text-white border-blue-600 shadow-sm dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-400/40"
                    : "performance-tab-inactive bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200/90 shadow-2xs dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-white dark:border-[#242424]"
                  }`}
              >
                <Icon className={`h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 ${isActive
                    ? "text-white dark:text-blue-400"
                    : "text-slate-500 dark:text-neutral-400"
                  }`} />
                <span className="tracking-wider">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* HERO PERFORMANCE SUMMARY - Harmonized with Portfolio KPI Cards */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
          {[
            {
              label: "Portfolio Yield Return",
              val: `${portfolioStats.yieldReturn >= 0 ? "+" : ""}${portfolioStats.yieldReturn.toFixed(2)}%`,
              desc: "Total Return",
              shortDesc: "Return",
              isPositive: portfolioStats.yieldReturn >= 0,
              icon: TrendingUp,
              iconKey: "yield",
              accentClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-400/10 border-blue-200 dark:border-blue-400/25"
            },
            {
              label: "Total Profit / Loss",
              val: formatSignedCurrency(displayGain),
              desc: "Unrealized P&L",
              shortDesc: "P&L",
              isPositive: displayGain >= 0,
              icon: Activity,
              iconKey: "pnl",
              accentClass: displayGain >= 0
                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20"
                : "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20"
            },
            {
              label: "Portfolio Value",
              val: formatCurrency(displayValuation),
              desc: "Market Value",
              shortDesc: "Value",
              isPositive: true,
              icon: Layers,
              iconKey: "valuation",
              accentClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20"
            },
            {
              label: "Assets Tracked",
              val: `${holdings.length} Positions`,
              desc: "Active Holdings",
              shortDesc: "Holdings",
              isPositive: true,
              icon: PieIcon,
              iconKey: "assets",
              accentClass: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20"
            }
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.article
                key={i}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: i * 0.05, ease: "easeOut" }}
                whileHover={{ y: -4 }}
                className="group relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/5 bg-white dark:bg-white/[0.025] backdrop-blur-sm p-3 sm:p-4 md:p-5 shadow-xs dark:shadow-[0_10px_30px_-22px_rgba(15,23,42,0.65)] transition-all duration-300 hover:border-blue-500/30 dark:hover:border-blue-400/30 hover:shadow-md dark:hover:shadow-[0_18px_48px_-28px_rgba(96,165,250,0.35)]"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.04] to-blue-600/[0.05] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                <div className="relative flex items-center justify-between gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
                  <div className={`flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl border shadow-xs shrink-0 ${card.accentClass}`}>
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>

                <div className="relative space-y-1">
                  <p className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.2em] sm:tracking-[0.24em] text-slate-500 dark:text-slate-400 truncate">
                    {card.label}
                  </p>
                  <h3 className={`text-sm sm:text-xl md:text-2xl font-black tracking-tight truncate ${card.iconKey === "yield"
                      ? (card.isPositive ? "text-blue-700 dark:text-blue-400" : "text-rose-600 dark:text-rose-400")
                      : card.iconKey === "pnl"
                        ? (card.isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")
                        : "text-slate-900 dark:text-white"
                    }`}>
                    {card.val}
                  </h3>
                  <span className="text-[9px] sm:text-[10px] font-medium text-slate-400 dark:text-slate-500 block truncate pt-0.5">
                    {card.iconKey === "yield" ? "Return relative to cost" : card.iconKey === "pnl" ? "Mark to market overall return" : card.iconKey === "valuation" ? "Live aggregate portfolio worth" : "Live categorized allocation"}
                  </span>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
      {/* TAB CONTENT RENDERING */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-fadeIn">
          {comparisonLoading ? (
            <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-8 shadow-sm text-center flex flex-col items-center justify-center space-y-4 min-h-[300px]">
              <Activity className="h-8 w-8 text-blue-600 dark:text-blue-400 animate-spin" />
              <p className="text-xs text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-widest">Loading Benchmark Performance...</p>
            </div>
          ) : comparisonError ? (
            <div className="bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-2xl p-8 shadow-sm text-center flex flex-col items-center justify-center space-y-4 min-h-[300px]">
              <AlertCircle className="h-8 w-8 text-rose-500" />
              <p className="text-xs text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-widest">Unable to load benchmark.</p>
              <button
                onClick={() => fetchBenchmarkComparison()}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-slate-900 dark:text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chart Block */}
                <div className="lg:col-span-2 glass-panel rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02] p-4 sm:p-5 shadow-xs dark:shadow-xl backdrop-blur-xl">
                  <div className="relative z-20 mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-400/25 shadow-xs">
                        <LineChartIcon size={16} />
                      </div>
                      <span className="text-xs font-black tracking-wider uppercase text-slate-900 dark:text-white">
                        Cumulative Return Comparison
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      {hasComparisonStats && comparisonData?.stats && (
                        <div
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider max-w-full ${comparisonData.stats.portfolioReturn >= comparisonData.stats.benchmarkReturn
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400"
                              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400"
                            }`}
                        >
                          {comparisonData.stats.portfolioReturn >= comparisonData.stats.benchmarkReturn ? (
                            <CheckCircle2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                          ) : (
                            <AlertCircle className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                          )}
                          <span className="truncate">
                            {comparisonData.stats.portfolioReturn >= comparisonData.stats.benchmarkReturn
                              ? `Outperformed by +${(comparisonData.stats.portfolioReturn - comparisonData.stats.benchmarkReturn).toFixed(2)}%`
                              : `Underperformed by ${Math.abs(comparisonData.stats.portfolioReturn - comparisonData.stats.benchmarkReturn).toFixed(2)}%`
                            }
                          </span>
                        </div>
                      )}

                      <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-0.5">
                        {TIMEFRAME_OPTIONS.map((tf) => (
                          <button
                            key={tf}
                            type="button"
                            onClick={() => setBenchmarkTimeframe(tf)}
                            className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors cursor-pointer ${benchmarkTimeframe === tf
                                ? "bg-blue-600 dark:bg-blue-500 text-white shadow-xs"
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                              }`}
                          >
                            {tf}
                          </button>
                        ))}
                      </div>

                      <div className="relative z-30 w-full sm:w-auto" ref={benchmarkMenuRef}>
                        <button
                          type="button"
                          onClick={() => setShowBenchmarkMenu((prev) => !prev)}
                          aria-haspopup="listbox"
                          aria-expanded={showBenchmarkMenu}
                          className={`inline-flex items-center justify-between gap-2 w-full sm:w-auto rounded-xl border px-2.5 sm:px-3 py-1.5 text-[10px] font-bold transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:focus-visible:ring-blue-400 ${
                            showBenchmarkMenu
                              ? "border-blue-500/40 dark:border-blue-400/40 bg-blue-50/70 dark:bg-blue-400/10 text-slate-900 dark:text-white"
                              : "border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#141414] hover:bg-slate-100 dark:hover:bg-[#1c1c1c] text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span className="text-slate-500 dark:text-slate-400 uppercase text-[9px] font-bold shrink-0">Benchmark:</span>
                            <span className="text-slate-900 dark:text-white font-bold truncate">{activeBenchmarkName}</span>
                          </span>
                          <ChevronDown className={`h-3.5 w-3.5 text-slate-400 dark:text-slate-500 shrink-0 transition-transform duration-150 ${showBenchmarkMenu ? "rotate-180 text-blue-600 dark:text-blue-400" : ""}`} />
                        </button>

                        {showBenchmarkMenu && (
                          <div
                            role="listbox"
                            aria-label="Select benchmark index or asset"
                            className="absolute left-0 right-0 sm:left-auto sm:right-0 sm:w-56 mt-2 z-50 rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#141414] shadow-xl p-1.5 max-h-64 sm:max-h-72 overflow-y-auto custom-scrollbar text-left"
                          >
                            {(["Indices", "Assets"] as const).map((groupName, groupIdx) => {
                              const items = BENCHMARK_OPTIONS.filter((b) => b.category === groupName);
                              return (
                                <div key={groupName} className={groupIdx > 0 ? "mt-1.5 pt-1.5 border-t border-slate-100 dark:border-[#242424]" : ""}>
                                  <span className="block px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                    {groupName === "Indices" ? "Market Indices" : "Assets (Commodities & Crypto)"}
                                  </span>
                                  <div className="space-y-0.5">
                                    {items.map((bench) => {
                                      const isSelected = benchmarkTicker === bench.symbol;
                                      return (
                                        <button
                                          key={bench.symbol}
                                          type="button"
                                          role="option"
                                          aria-selected={isSelected}
                                          onClick={() => {
                                            setBenchmarkTicker(bench.symbol);
                                            setShowBenchmarkMenu(false);
                                          }}
                                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors text-left cursor-pointer ${
                                            isSelected
                                              ? "bg-blue-600/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400 font-bold"
                                              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white"
                                          }`}
                                        >
                                          <span className="truncate">{bench.name}</span>
                                          {isSelected && <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 stroke-[2.5] shrink-0" />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 w-full pt-2 sm:pt-4">
                    {(!comparisonData || processedSeries.length === 0) ? (
                      <div className="h-[260px] sm:h-[300px] flex items-center justify-center text-slate-500 text-xs font-extrabold uppercase tracking-widest bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/5 rounded-2xl">
                        Not enough historical data available.
                      </div>
                    ) : (
                      <CumulativeReturnChart
                        data={processedSeries}
                        benchmarkName={activeBenchmarkName}
                        height={isMobileChart ? 280 : 450}
                      />
                    )}
                  </div>
                </div>

                {/* Statistics Panel */}
                <div className="glass-panel rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02] p-3 sm:p-4 shadow-xs dark:shadow-xl backdrop-blur-xl flex flex-col justify-between">
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 dark:border-white/10 pb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">Benchmark Comparison Stats</span>
                      <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-2 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Active: <span className="text-blue-600 dark:text-blue-400 font-black">{BENCHMARK_OPTIONS.find(b => b.symbol === benchmarkTicker)?.name}</span>
                      </div>
                    </div>

                    {hasComparisonStats && comparisonData?.stats && (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="rounded-lg border border-slate-200/90 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02] p-2 sm:p-2.5 shadow-xs">
                            <span className="block text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Portfolio Return</span>
                            <span className={`mt-0.5 block font-mono text-sm sm:text-base font-black ${comparisonData.stats.portfolioReturn >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                              {comparisonData.stats.portfolioReturn >= 0 ? "+" : ""}{comparisonData.stats.portfolioReturn}%
                            </span>
                          </div>
                          <div className="rounded-lg border border-slate-200/90 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02] p-2 sm:p-2.5 shadow-xs">
                            <span className="block text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Benchmark Return</span>
                            <span className={`mt-0.5 block font-mono text-sm sm:text-base font-black ${comparisonData.stats.benchmarkReturn >= 0 ? "text-slate-900 dark:text-white" : "text-rose-600 dark:text-rose-400"}`}>
                              {comparisonData.stats.benchmarkReturn >= 0 ? "+" : ""}{comparisonData.stats.benchmarkReturn}%
                            </span>
                          </div>
                        </div>

                        <div className="space-y-0.5 border-t border-slate-100 dark:border-white/10 pt-1.5">
                          {[
                            { label: "Alpha (Jensen's Alpha)", value: `${Number(comparisonData.stats.alpha ?? 0) >= 0 ? "+" : ""}${Number(comparisonData.stats.alpha ?? 0).toFixed(2)}` },
                            { label: "Beta (Systematic Risk)", value: Number(comparisonData.stats.beta ?? 0).toFixed(2) },
                            { label: "Correlation", value: Number(comparisonData.stats.correlation ?? 0).toFixed(2) },
                            { label: "Sharpe Ratio", value: Number(comparisonData.stats.sharpeRatio ?? 0).toFixed(2) },
                            { label: "Information Ratio", value: Number(comparisonData.stats.informationRatio ?? 0).toFixed(2) },
                            { label: "Tracking Error", value: `${Number(comparisonData.stats.trackingError ?? 0).toFixed(2)}%` },
                            { label: "Max Drawdown", value: `${Number(comparisonData.stats.maxDrawdown ?? 0).toFixed(2)}%` },
                            { label: "Portfolio Volatility", value: `${Number(comparisonData.stats.volatility ?? 0).toFixed(2)}%` }
                          ].map((stat, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-2 border-b border-slate-100/80 dark:border-white/5 py-1 text-[11px] sm:text-xs">
                              <span className="text-slate-600 dark:text-slate-400 font-medium">{stat.label}</span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">{stat.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {hasComparisonStats && comparisonData?.stats && (
                    <div className="mt-2.5 rounded-lg border border-blue-200 dark:border-blue-400/25 bg-blue-50/70 dark:bg-blue-400/10 p-2 sm:p-2.5">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400">
                        <Activity className="h-3 w-3" />
                        Benchmark Comparison Summary
                      </div>
                      <p className="text-[11px] leading-snug text-slate-700 dark:text-slate-300 font-medium">
                        {comparisonData.stats.portfolioReturn >= comparisonData.stats.benchmarkReturn ? (
                          `Portfolio outperformed ${BENCHMARK_OPTIONS.find(b => b.symbol === benchmarkTicker)?.name || 'index'} by ${(comparisonData.stats.portfolioReturn - comparisonData.stats.benchmarkReturn).toFixed(2)}% over this period.`
                        ) : (
                          `Portfolio is trailing ${BENCHMARK_OPTIONS.find(b => b.symbol === benchmarkTicker)?.name || 'index'} by ${Math.abs(comparisonData.stats.portfolioReturn - comparisonData.stats.benchmarkReturn).toFixed(2)}% over this period.`
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Alpha & Beta Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                <div className="glass-panel bg-white dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 rounded-2xl p-3.5 sm:p-5 shadow-xs dark:shadow-lg backdrop-blur-xl">
                  <div className="flex items-center gap-2 border-b border-slate-100 dark:border-white/10 pb-2.5 mb-3">
                    <TrendingUp size={15} className="text-emerald-600 dark:text-emerald-400" />
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">Top Performers</span>
                  </div>

                  <div className="space-y-1.5 sm:space-y-2">
                    {contributors.length === 0 ? (
                      <div className="text-slate-400 text-xs py-4 font-bold text-center">No profitable assets currently.</div>
                    ) : (
                      contributors.map((c, i) => {
                        const displayVal = normalizeHoldingValueForDisplay(c.profit, c.marketId, c.symbol);
                        return (
                          <div key={i} className="flex justify-between items-center px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-50/80 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/5 rounded-lg sm:rounded-xl hover:border-emerald-500/40 hover:bg-emerald-50/20 transition-all">
                            <div className="min-w-0 pr-2">
                              <span className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white block truncate">{c.symbol}</span>
                              <span className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 block font-medium truncate">{c.name}</span>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-[11px] sm:text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono block">{c.return}</span>
                              <span className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 block font-mono font-medium">+{cSymbol}{displayVal.toFixed(2)} Profit</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="glass-panel bg-white dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 rounded-2xl p-3.5 sm:p-5 shadow-xs dark:shadow-lg backdrop-blur-xl">
                  <div className="flex items-center gap-2 border-b border-slate-100 dark:border-white/10 pb-2.5 mb-3">
                    <TrendingDown size={15} className="text-rose-600 dark:text-rose-400" />
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">Biggest Drags</span>
                  </div>

                  <div className="space-y-1.5 sm:space-y-2">
                    {losses.length === 0 ? (
                      <div className="text-slate-400 text-xs py-4 font-bold text-center">No negative assets currently.</div>
                    ) : (
                      losses.map((l, i) => {
                        const displayVal = normalizeHoldingValueForDisplay(Math.abs(l.loss), l.marketId, l.symbol);
                        return (
                          <div key={i} className="flex justify-between items-center px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-50/80 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/5 rounded-lg sm:rounded-xl hover:border-rose-500/40 hover:bg-rose-50/20 transition-all">
                            <div className="min-w-0 pr-2">
                              <span className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white block truncate">{l.symbol}</span>
                              <span className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 block font-medium truncate">{l.name}</span>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-[11px] sm:text-xs font-black text-rose-600 dark:text-rose-400 font-mono block">{l.return}</span>
                              <span className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 block font-mono font-medium">-{cSymbol}{displayVal.toFixed(2)} Loss</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
      {activeTab === "metrics" && (
        <div className="space-y-6 animate-fadeIn">
          {/* Card 1: Benchmark Radar */}
          <div className="glass-panel bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl p-4 sm:p-6 relative overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-slate-200/60 dark:border-white/10 pb-3 mb-4">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                <Layers className="h-5 w-5 shrink-0" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">Benchmark Comparison</h3>
              </div>
            </div>
            <BenchmarkRadarSection />
          </div>

          {/* Card 2: Rolling CAGR */}
          <div className="glass-panel bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl p-4 sm:p-6 relative overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-slate-200/60 dark:border-white/10 pb-3 mb-4">
              <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                <TrendingUp className="h-5 w-5 shrink-0" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">Rolling CAGR</h3>
              </div>
            </div>
            <RollingCagrSection />
          </div>
        </div>
      )}

      {activeTab === "ai" && (
        <div className="space-y-6 animate-fadeIn">
          {/* AI Portfolio Advisor */}
          {advisorLoading ? (
            <div className="glass-panel p-8 flex flex-col items-center justify-center min-h-[200px] border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.02] rounded-2xl">
              <Activity className="w-8 h-8 animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 font-mono font-medium">Synchronizing advisor insights...</p>
            </div>
          ) : advisorData ? (
            <AIPortfolioAdvisorSection advisor={advisorData} />
          ) : (
            <div className="glass-panel p-8 text-center text-slate-400 bg-white/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 rounded-2xl text-xs font-bold uppercase tracking-wider">
              No portfolio review available for the current holdings.
            </div>
          )}
        </div>
      )}

      {/* COMMON COMPLIANCE & GLOSSARY FOOTER */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5 border-t border-slate-200/70 dark:border-white/5 mt-6">
        {/* Metric Glossary */}
        <div className="glass-panel bg-white dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 rounded-xl p-4 space-y-3 relative overflow-hidden backdrop-blur-xl shadow-xs dark:shadow-none before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1.5 before:bg-blue-600 dark:before:bg-blue-400">
          <h4 className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5 pl-1.5">
            <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            Performance Metrics Glossary
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] sm:text-xs pl-1.5">
            <div className="space-y-0.5">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 block">Alpha (Jensen's Alpha)</span>
              <p className="text-slate-600 dark:text-slate-400 leading-snug font-medium">Measures active return against benchmark. Positive alpha indicates outperforming the index.</p>
            </div>
            <div className="space-y-0.5">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 block">Beta (Systematic Risk)</span>
              <p className="text-slate-600 dark:text-slate-400 leading-snug font-medium">Sensitivity to market. Beta 1.0 matches benchmark; &gt;1.0 implies higher sensitivity.</p>
            </div>
            <div className="space-y-0.5">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 block">Sharpe Ratio</span>
              <p className="text-slate-600 dark:text-slate-400 leading-snug font-medium">Risk-adjusted return. Values &gt;1.5 indicate efficient returns per unit of volatility.</p>
            </div>
            <div className="space-y-0.5">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 block">Max Drawdown</span>
              <p className="text-slate-600 dark:text-slate-400 leading-snug font-medium">Maximum peak-to-trough drop, signaling worst-case historical risk exposure.</p>
            </div>
          </div>
        </div>

        {/* Compliance Card */}
        <div className="glass-panel bg-white dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 rounded-xl p-4 space-y-3 flex flex-col justify-between relative overflow-hidden backdrop-blur-xl shadow-xs dark:shadow-none before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1.5 before:bg-amber-500">
          <div className="space-y-2 pl-1.5">
            <h4 className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
              Regulatory Compliance & Disclosures
            </h4>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              All performance metrics, calculations, and simulated returns generated on this analytics dashboard are purely illustrative. FinPulse AI does not act as a registered investment advisor in any jurisdiction. Past or backtested results do not guarantee future asset performance.
            </p>
          </div>
          <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider pt-2.5 border-t border-slate-100 dark:border-white/5 pl-1.5 mt-2.5">
            <span>Version 1.0.0 (Beta)</span>
          </div>
        </div>
      </div>
    </div>
  );
}