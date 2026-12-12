import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Globe, ArrowLeft, Download, Bookmark, Plus, TrendingUp, FileText, Check, ChevronDown, MessageSquare, X,
  Presentation, FileCheck, Leaf, Award, Search, BookOpen, HeartPulse, Calendar, Newspaper, ExternalLink, Activity,
  BarChart2, PieChart, ShieldCheck, Loader2
} from 'lucide-react';
import StockSearch from '../components/ui/StockSearch';
import { getUnifiedAssetDetails, getFundamentalsTimeseries } from '../services/marketService';
import toast from 'react-hot-toast';
import { useWatchlists, useAddWatchlistItem, useRemoveWatchlistItem, useCreateWatchlist } from '../hooks/useDashboard';
import { useTheme } from '../context/ThemeContext';

interface StockDetails {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  marketCap: number;
  peRatio: number;
  dividendYield: number;
  roe: number;
  roce: number;
  bookValue: number;
  high52w: number;
  low52w: number;
  faceValue: number;
  about: string;
  history: { time: string; price: number }[];
}

const SUGGESTED_COMPANIES = [
  { symbol: 'RELIANCE.NS', name: 'Reliance Industries' },
  { symbol: 'TCS.NS', name: 'TCS' },
  { symbol: 'HDFCBANK.NS', name: 'HDFC Bank' },
  { symbol: 'INFY.NS', name: 'Infosys' },
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'NVDA', name: 'NVIDIA' },
  { symbol: 'TSLA', name: 'Tesla' },
  { symbol: 'MSFT', name: 'Microsoft' },
];

const PEER_GROUPS: Record<string, { category: string[]; peers: { name: string; symbol: string; price: number; pe: number; mCap: number; div: number; npQtr: number; qtrProfitVar: number; salesQtr: number; qtrSalesVar: number; roce: number }[] }> = {
  TECH_US: {
    category: ['Technology', 'Software', 'Infrastructure'],
    peers: [
      { name: 'Apple Inc.', symbol: 'AAPL', price: 189.30, pe: 28.5, mCap: 2950000, div: 0.52, npQtr: 33916, qtrProfitVar: 8.5, salesQtr: 119575, qtrSalesVar: 2.1, roce: 58.2 },
      { name: 'Microsoft Corp.', symbol: 'MSFT', price: 415.50, pe: 35.2, mCap: 3080000, div: 0.72, npQtr: 21920, qtrProfitVar: 33.1, salesQtr: 62020, qtrSalesVar: 17.6, roce: 28.5 },
      { name: 'NVIDIA Corp.', symbol: 'NVDA', price: 875.12, pe: 72.4, mCap: 2185000, div: 0.02, npQtr: 12284, qtrProfitVar: 765.0, salesQtr: 22103, qtrSalesVar: 268.0, roce: 65.4 },
      { name: 'Alphabet Inc.', symbol: 'GOOGL', price: 151.60, pe: 25.4, mCap: 1890000, div: 0.00, npQtr: 20687, qtrProfitVar: 51.8, salesQtr: 86310, qtrSalesVar: 15.4, roce: 22.1 },
      { name: 'Meta Platforms', symbol: 'META', price: 505.20, pe: 24.1, mCap: 1280000, div: 0.40, npQtr: 14017, qtrProfitVar: 201.0, salesQtr: 40111, qtrSalesVar: 27.3, roce: 30.5 },
      { name: 'Amazon.com Inc.', symbol: 'AMZN', price: 178.15, pe: 41.8, mCap: 1850000, div: 0.00, npQtr: 10430, qtrProfitVar: 220.0, salesQtr: 169961, qtrSalesVar: 13.9, roce: 18.2 }
    ]
  },
  IT_INDIA: {
    category: ['Technology', 'IT Services', 'NSE Listed'],
    peers: [
      { name: 'TCS', symbol: 'TCS.NS', price: 3850.20, pe: 29.2, mCap: 168000, div: 1.15, npQtr: 12434, qtrProfitVar: 9.2, salesQtr: 61223, qtrSalesVar: 7.9, roce: 45.2 },
      { name: 'Infosys', symbol: 'INFY.NS', price: 1420.15, pe: 20.5, mCap: 72000, div: 2.10, npQtr: 6212, qtrProfitVar: 3.1, salesQtr: 37923, qtrSalesVar: 1.3, roce: 38.6 },
      { name: 'Wipro Ltd.', symbol: 'WIPRO.NS', price: 460.50, pe: 18.4, mCap: 24000, div: 0.50, npQtr: 2835, qtrProfitVar: -12.4, salesQtr: 22205, qtrSalesVar: -4.4, roce: 20.1 },
      { name: 'HCL Technologies', symbol: 'HCLTECH.NS', price: 1350.80, pe: 22.1, mCap: 36000, div: 1.80, npQtr: 4350, qtrProfitVar: 6.2, salesQtr: 28446, qtrSalesVar: 6.5, roce: 28.4 },
      { name: 'Tech Mahindra', symbol: 'TECHM.NS', price: 1210.40, pe: 24.5, mCap: 11800, div: 2.20, npQtr: 1120, qtrProfitVar: -60.2, salesQtr: 13101, qtrSalesVar: -5.7, roce: 16.5 }
    ]
  },
  BANK_INDIA: {
    category: ['Financials', 'Banking', 'Private Sector Bank'],
    peers: [
      { name: 'HDFC Bank', symbol: 'HDFCBANK.NS', price: 1530.80, pe: 18.2, mCap: 142000, div: 1.25, npQtr: 16840, qtrProfitVar: 33.5, salesQtr: 81920, qtrSalesVar: 26.2, roce: 16.2 },
      { name: 'ICICI Bank', symbol: 'ICICIBANK.NS', price: 1080.45, pe: 17.5, mCap: 75000, div: 0.90, npQtr: 10270, qtrProfitVar: 23.6, salesQtr: 43550, qtrSalesVar: 18.4, roce: 15.4 },
      { name: 'SBI', symbol: 'SBIN.NS', price: 780.20, pe: 9.8, mCap: 69000, div: 1.50, npQtr: 14890, qtrProfitVar: -8.1, salesQtr: 112040, qtrSalesVar: 12.1, roce: 12.8 },
      { name: 'Axis Bank', symbol: 'AXISBANK.NS', price: 1045.30, pe: 13.4, mCap: 32000, div: 0.40, npQtr: 5860, qtrProfitVar: 15.4, salesQtr: 28990, qtrSalesVar: 14.1, roce: 13.1 },
      { name: 'Kotak Mahindra', symbol: 'KOTAKBANK.NS', price: 1720.50, pe: 20.2, mCap: 34000, div: 0.50, npQtr: 3180, qtrProfitVar: 7.2, salesQtr: 18450, qtrSalesVar: 9.5, roce: 14.8 }
    ]
  },
  CONGLOMERATE_INDIA: {
    category: ['Conglomerate', 'Energy & Retail', 'BSE Listed'],
    peers: [
      { name: 'Reliance Industries', symbol: 'RELIANCE.NS', price: 2910.45, pe: 26.8, mCap: 235000, div: 0.90, npQtr: 18950, qtrProfitVar: 2.5, salesQtr: 228000, qtrSalesVar: 11.2, roce: 9.63 },
      { name: 'Adani Enterprises', symbol: 'ADANIENT.NS', price: 3120.50, pe: 98.4, mCap: 42000, div: 0.10, npQtr: 1888, qtrProfitVar: 135.0, salesQtr: 26850, qtrSalesVar: 6.8, roce: 11.2 },
      { name: 'Tata Motors Ltd.', symbol: 'TATAMOTORS.NS', price: 955.40, pe: 16.8, mCap: 38000, div: 0.60, npQtr: 7025, qtrProfitVar: 220.0, salesQtr: 111500, qtrSalesVar: 25.0, roce: 15.4 },
      { name: 'ONGC', symbol: 'ONGC.NS', price: 272.30, pe: 6.2, mCap: 34000, div: 4.50, npQtr: 10430, qtrProfitVar: 8.5, salesQtr: 165000, qtrSalesVar: -2.3, roce: 14.1 },
      { name: 'Coal India Ltd.', symbol: 'COALINDIA.NS', price: 440.80, pe: 8.5, mCap: 27000, div: 5.20, npQtr: 9090, qtrProfitVar: 17.2, salesQtr: 36150, qtrSalesVar: 3.1, roce: 42.1 }
    ]
  },
  DEFAULT: {
    category: ['Industrials', 'Capital Goods', 'Aerospace & Defense'],
    peers: [
      { name: 'Bharat Electron', symbol: 'BEL.NS', price: 425.55, pe: 51.32, mCap: 31104.84, div: 0.56, npQtr: 2226.35, qtrProfitVar: 4.62, salesQtr: 10224.43, qtrSalesVar: 11.75, roce: 36.53 },
      { name: 'Hind.Aeronautics', symbol: 'HAL.NS', price: 4440.60, pe: 32.58, mCap: 297023.17, div: 0.90, npQtr: 4196.04, qtrProfitVar: 5.52, salesQtr: 13942.40, qtrSalesVar: 1.77, roce: 31.96 },
      { name: 'Bharat Dynamics', symbol: 'BDL.NS', price: 1409.60, pe: 122.82, mCap: 51627.88, div: 0.33, npQtr: 113.18, qtrProfitVar: -58.51, salesQtr: 480.20, qtrSalesVar: -72.98, roce: 13.84 },
      { name: 'Garden Reach Sh.', symbol: 'GRSE.NS', price: 2765.70, pe: 42.39, mCap: 31701.26, div: 0.50, npQtr: 303.20, qtrProfitVar: 24.14, salesQtr: 2119.21, qtrSalesVar: 29.06, roce: 42.96 },
      { name: 'Data Patterns', symbol: 'DATAPATTNS.NS', price: 4615.50, pe: 94.40, mCap: 25829.37, div: 0.22, npQtr: 138.38, qtrProfitVar: 21.30, salesQtr: 344.85, qtrSalesVar: -12.96, roce: 23.28 }
    ]
  }
};

const getPeerGroup = (symbol: string) => {
  const sym = symbol.toUpperCase();
  if (['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META'].includes(sym)) {
    return PEER_GROUPS.TECH_US;
  }
  if (['TCS.NS', 'INFY.NS', 'WIPRO.NS', 'HCLTECH.NS', 'TECHM.NS'].includes(sym)) {
    return PEER_GROUPS.IT_INDIA;
  }
  if (['HDFCBANK.NS', 'ICICIBANK.NS', 'SBIN.NS', 'AXISBANK.NS', 'KOTAKBANK.NS'].includes(sym)) {
    return PEER_GROUPS.BANK_INDIA;
  }
  if (['RELIANCE.NS', 'ADANIENT.NS', 'TATAMOTORS.NS', 'ONGC.NS', 'COALINDIA.NS'].includes(sym)) {
    return PEER_GROUPS.CONGLOMERATE_INDIA;
  }
  return PEER_GROUPS.DEFAULT;
};

const getResultDate = (symbol: string) => {
  const sym = symbol.toUpperCase();
  if (sym.includes('RELIANCE')) return '18 July 2026';
  if (sym.includes('TCS')) return '11 July 2026';
  if (sym.includes('INFY') || sym.includes('INFOSYS')) return '15 July 2026';
  if (sym.includes('HDFCBANK')) return '16 July 2026';
  if (sym.includes('AAPL') || sym.includes('APPLE')) return '29 October 2026';
  if (sym.includes('MSFT') || sym.includes('MICROSOFT')) return '24 October 2026';
  if (sym.includes('NVDA') || sym.includes('NVIDIA')) return '18 November 2026';

  // Deterministic calculation
  const day = 10 + (sym.charCodeAt(0) % 20);
  const months = ['July', 'August', 'September', 'October', 'November'];
  const month = months[sym.charCodeAt(sym.length - 1) % months.length];
  return `${day} ${month} 2026`;
};

const ExpandableDescription = ({
  description,
  maxLines = 5,
  maxSentences,
  className = 'text-xs sm:text-[13px] leading-relaxed text-slate-650 dark:text-slate-350 font-normal',
  emptyText = 'Loading company description...'
}: {
  description?: string;
  maxLines?: number;
  maxSentences?: number;
  className?: string;
  emptyText?: string;
}) => {
  if (!description) {
    return <p className={className}>{emptyText}</p>;
  }

  return (
    <div className="space-y-1.5">
      <p className={`${className} line-clamp-5`}>
        {description}
      </p>
    </div>
  );
};

const TrendlyneWidget = ({
  widgetType,
  symbol,
  theme = 'light'
}: {
  widgetType: 'technical-widget' | 'checklist-widget';
  symbol: string;
  theme?: 'light' | 'dark';
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Extract clean ticker: e.g. "RELIANCE.NS" -> "RELIANCE", "AAPL" -> "AAPL"
  const cleanTicker = useMemo(() => {
    if (!symbol) return 'RELIANCE';
    return symbol.split('.')[0].toUpperCase();
  }, [symbol]);

  // Pass theme directly in query params and via data-theme attribute
  const widgetUrl = `https://trendlyne.com/web-widget/${widgetType}/Poppins/${cleanTicker}/?posCol=00A25B&primaryCol=006AFF&negCol=EB3B00&neuCol=F7941E&theme=${theme}`;

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear previous widget
    containerRef.current.innerHTML = '';

    // Create blockquote
    const bq = document.createElement('blockquote');
    bq.className = 'trendlyne-widgets';
    bq.setAttribute('data-get-url', widgetUrl);
    bq.setAttribute('data-theme', theme);
    containerRef.current.appendChild(bq);

    // Create script tag to dynamically load / reload the widget
    const script = document.createElement('script');
    script.src = 'https://cdn-static.trendlyne.com/static/js/webwidgets/tl-widgets.js';
    script.charset = 'utf-8';
    script.async = true;
    containerRef.current.appendChild(script);

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [widgetUrl, theme, cleanTicker]);

  return (
    <div
      className={`w-full flex justify-center items-center py-2 overflow-x-auto min-h-[360px] rounded-2xl transition-all duration-300 ${theme === 'dark' ? 'trendlyne-dark-container' : 'bg-white/90'
        }`}
    >
      <style>{`
        .trendlyne-dark-container iframe {
          filter: invert(0.92) hue-rotate(180deg) contrast(1.1) brightness(0.92);
          border-radius: 16px;
          mix-blend-mode: normal;
        }
      `}</style>
      <div ref={containerRef} className="w-full flex justify-center" />
    </div>
  );
};

export default function StockScreener() {
  const isScrollingRef = useRef(false);
  const loadTimerRef = useRef<number | null>(null);
  const fundamentalsScrollRef = useRef<HTMLDivElement>(null);

  const { theme: currentTheme } = useTheme();
  const effectiveTheme = currentTheme === 'dark' ? 'dark' : (currentTheme === 'light' ? 'light' : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  const [selectedStock, setSelectedStock] = useState<StockDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'analysis' | 'trendlyne'>('overview');
  const [isFollowBusy, setIsFollowBusy] = useState(false);

  const openSectionAndSync = (
    tabVal: 'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'trendlyne',
    tabId: string,
    requiresDetails = false
  ) => {
    isScrollingRef.current = true;
    setActiveTab(tabVal);
    if (requiresDetails && selectedStock) {
      loadAssetDetailsOnDemand(selectedStock.symbol);
    }
    setTimeout(() => {
      const el = document.getElementById(tabId);
      if (el) {
        const headerOffset = 90;
        const offsetPosition = el.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
      setTimeout(() => {
        isScrollingRef.current = false;
      }, 700);
    }, 80);
  };

  const handleTabClick = (tabId: string, tabVal: 'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'trendlyne') => {
    if (tabVal === 'overview') {
      setIsOverviewOpen(true);
    } else if (tabVal === 'market-data') {
      setIsMarketDataOpen(true);
    } else if (tabVal === 'valuation') {
      setIsValuationOpen(true);
    } else if (tabVal === 'fundamentals') {
      setIsFundamentalsOpen(true);
    } else if (tabVal === 'shareholding') {
      setIsShareholdingOpen(true);
    } else if (tabVal === 'trendlyne') {
      setIsTrendlyneOpen(true);
    }

    openSectionAndSync(
      tabVal,
      tabId,
      tabVal === 'overview' || tabVal === 'market-data' || tabVal === 'valuation' || tabVal === 'shareholding'
    );
  };

  const [shareholdingPeriod, setShareholdingPeriod] = useState<'quarterly' | 'yearly'>('yearly');
  const [workbookTab, setWorkbookTab] = useState<'peers' | 'quarters' | 'pnl' | 'balance-sheet' | 'cash-flow' | 'ratios' | 'insights'>('quarters');
  const [companyNews, setCompanyNews] = useState<any[]>([]);
  const [assetDetails, setAssetDetails] = useState<any>(null);
  const [fundamentalsTab, setFundamentalsTab] = useState<'income' | 'balance' | 'cash' | 'profitability' | 'health' | 'pershare' | 'dividends'>('income');
  const [isOverviewOpen, setIsOverviewOpen] = useState(false);
  const [isMarketDataOpen, setIsMarketDataOpen] = useState(false);
  const [isValuationOpen, setIsValuationOpen] = useState(false);
  const [isFundamentalsOpen, setIsFundamentalsOpen] = useState(false);
  const [isTrendlyneOpen, setIsTrendlyneOpen] = useState(false);
  const [trendlyneActiveWidget, setTrendlyneActiveWidget] = useState<'both' | 'technical' | 'checklist'>('both');

  useEffect(() => {
    if (fundamentalsScrollRef.current) {
      fundamentalsScrollRef.current.scrollLeft = 0;
    }
  }, [fundamentalsTab]);
  const [isShareholdingOpen, setIsShareholdingOpen] = useState(false);
  const [isMarketDataLoading, setIsMarketDataLoading] = useState(false);
  const [timeseriesData, setTimeseriesData] = useState<Record<string, any>>({});
  const [isTimeseriesLoading, setIsTimeseriesLoading] = useState<Record<string, boolean>>({});

  const loadAssetDetailsOnDemand = async (symbol: string, force = false) => {
    if (!force && assetDetails) return;
    setIsMarketDataLoading(true);
    const cachedDetailsStr = localStorage.getItem(`screener-asset-details-v2-${symbol}`);
    if (cachedDetailsStr) {
      try {
        const parsed = JSON.parse(cachedDetailsStr);
        if (Date.now() - parsed.timestamp < 4 * 60 * 60 * 1000) {
          setAssetDetails(parsed.data);
          setIsMarketDataLoading(false);
          return;
        }
      } catch (e) { }
    }
    try {
      const data = await getUnifiedAssetDetails(symbol);
      setAssetDetails(data);
      const resolvedName = data?.profile?.name || data?.quote?.longName || data?.quote?.shortName;
      setSelectedStock(prev => prev && prev.symbol.toUpperCase() === symbol.toUpperCase()
        ? {
          ...prev,
          name: resolvedName || prev.name,
          price: data?.statistics?.price ?? prev.price,
          changePercent: data?.statistics?.changePercent ?? prev.changePercent,
        }
        : prev);
      localStorage.setItem(`screener-asset-details-v2-${symbol}`, JSON.stringify({
        timestamp: Date.now(),
        data
      }));
    } catch (err) {
      console.warn("Failed to fetch asset details:", err);
    } finally {
      setIsMarketDataLoading(false);
    }
  };

  const syncNextOpenTab = (
    closingTab: 'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'trendlyne',
    overrides: Partial<Record<'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'trendlyne', boolean>>
  ) => {
    if (activeTab !== closingTab) return;
    const states: Record<'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'trendlyne', boolean> = {
      overview: isOverviewOpen,
      'market-data': isMarketDataOpen,
      valuation: isValuationOpen,
      fundamentals: isFundamentalsOpen,
      shareholding: isShareholdingOpen,
      trendlyne: isTrendlyneOpen,
      ...overrides,
    };
    const nextOpen = (['overview', 'market-data', 'valuation', 'fundamentals', 'shareholding', 'trendlyne'] as const)
      .find((key) => states[key]);
    if (nextOpen) {
      setActiveTab(nextOpen);
    }
  };

  const handleToggleOverview = () => {
    const nextState = !isOverviewOpen;
    setIsOverviewOpen(nextState);
    if (nextState) {
      openSectionAndSync('overview', 'screener-overview', true);
    } else {
      syncNextOpenTab('overview', { overview: false });
    }
  };

  const handleToggleMarketData = () => {
    const nextState = !isMarketDataOpen;
    setIsMarketDataOpen(nextState);
    if (nextState) {
      openSectionAndSync('market-data', 'screener-market-data', true);
    } else {
      syncNextOpenTab('market-data', { 'market-data': false });
    }
  };

  const handleToggleValuation = () => {
    const nextState = !isValuationOpen;
    setIsValuationOpen(nextState);
    if (nextState) {
      openSectionAndSync('valuation', 'screener-valuation', true);
    } else {
      syncNextOpenTab('valuation', { valuation: false });
    }
  };

  const handleToggleShareholding = () => {
    const nextState = !isShareholdingOpen;
    setIsShareholdingOpen(nextState);
    if (nextState) {
      openSectionAndSync('shareholding', 'screener-shareholding', true);
    } else {
      syncNextOpenTab('shareholding', { shareholding: false });
    }
  };

  const handleToggleTrendlyne = () => {
    const nextState = !isTrendlyneOpen;
    setIsTrendlyneOpen(nextState);
    if (nextState) {
      openSectionAndSync('trendlyne', 'screener-trendlyne');
    } else {
      syncNextOpenTab('trendlyne', { trendlyne: false });
    }
  };

  useEffect(() => {
    if (selectedStock?.symbol) {
      setTimeseriesData({});
      setAssetDetails(null);
      setIsOverviewOpen(false);
      setIsMarketDataOpen(false);
      setIsValuationOpen(false);
      setIsFundamentalsOpen(false);
      setIsShareholdingOpen(false);
      setIsTrendlyneOpen(false);
    }
  }, [selectedStock?.symbol]);

  const loadStatementData = async (symbol: string, statement: string) => {
    if (timeseriesData[statement]) return;

    const cachedTSStr = localStorage.getItem(`screener-timeseries-${symbol}-${statement}`);
    let cachedTS: any = null;
    if (cachedTSStr) {
      try {
        const parsed = JSON.parse(cachedTSStr);
        if (Date.now() - parsed.timestamp < 4 * 60 * 60 * 1000) {
          cachedTS = parsed.data;
        }
      } catch (e) { }
    }

    if (cachedTS) {
      setTimeseriesData(prev => ({ ...prev, [statement]: cachedTS }));
      return;
    }

    setIsTimeseriesLoading(prev => ({ ...prev, [statement]: true }));
    try {
      const tsData = await getFundamentalsTimeseries(symbol, statement);
      setTimeseriesData(prev => ({ ...prev, [statement]: tsData }));
      localStorage.setItem(`screener-timeseries-${symbol}-${statement}`, JSON.stringify({
        timestamp: Date.now(),
        data: tsData
      }));
    } catch (err) {
      console.warn(`Failed to load real-time Yahoo timeseries data for ${statement}:`, err);
    } finally {
      setIsTimeseriesLoading(prev => ({ ...prev, [statement]: false }));
    }
  };

  const handleToggleFundamentals = () => {
    const nextState = !isFundamentalsOpen;
    setIsFundamentalsOpen(nextState);
    if (nextState) {
      openSectionAndSync('fundamentals', 'screener-fundamentals');
    } else {
      syncNextOpenTab('fundamentals', { fundamentals: false });
    }
  };

  useEffect(() => {
    if (isFundamentalsOpen && selectedStock?.symbol) {
      loadStatementData(selectedStock.symbol, fundamentalsTab);
    }
  }, [isFundamentalsOpen, selectedStock?.symbol, fundamentalsTab]);

  // Watchlist integration
  const { data: watchlists = [] } = useWatchlists();
  const addWatchlistItemMutation = useAddWatchlistItem();
  const removeWatchlistItemMutation = useRemoveWatchlistItem();
  const createWatchlistMutation = useCreateWatchlist();

  // Find if current selectedStock is in any watchlist
  const watchlistItem = useMemo(() => {
    if (!selectedStock) return null;
    const symUpper = selectedStock.symbol.trim().toUpperCase();
    for (const list of watchlists) {
      const found = list.items?.find((item: any) => item.symbol?.trim().toUpperCase() === symUpper);
      if (found) {
        return { ...found, listId: list.id };
      }
    }
    return null;
  }, [watchlists, selectedStock]);

  const isFollowing = !!watchlistItem;
  const isFollowPending =
    isFollowBusy ||
    addWatchlistItemMutation.isPending ||
    removeWatchlistItemMutation.isPending ||
    createWatchlistMutation.isPending;

  const handleFollowToggle = async () => {
    const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token') || '';
    const storedUser = JSON.parse(localStorage.getItem('finpulse-user') || '{}');
    if (!token && !storedUser.id) {
      toast.error('Please log in to add stocks to your watchlist');
      window.dispatchEvent(new CustomEvent('finpulse:force-login'));
      return;
    }

    if (!selectedStock || isFollowPending) return;

    setIsFollowBusy(true);
    try {
      if (isFollowing && watchlistItem) {
        await removeWatchlistItemMutation.mutateAsync(watchlistItem.id);
      } else {
        const userName = storedUser.name || storedUser.username || 'User';
        const targetListName = `${userName}'s Watchlist`;

        const targetList =
          watchlists.find(
            (list: any) => list.name?.toLowerCase() === targetListName.toLowerCase()
          ) || watchlists[0];

        let targetListId = targetList?.id;
        if (!targetListId) {
          const newList = await createWatchlistMutation.mutateAsync({ name: targetListName });
          targetListId = newList?.id;
        }

        if (!targetListId) {
          throw new Error('Could not resolve target watchlist');
        }

        await addWatchlistItemMutation.mutateAsync({
          listId: targetListId,
          item: { symbol: selectedStock.symbol.trim().toUpperCase(), notes: 'Added from Screener' }
        });
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update watchlist');
    } finally {
      setIsFollowBusy(false);
    }
  };


  // Shareholding Pattern calculation
  const shareholdingData = useMemo(() => {
    if (!selectedStock) return null;

    const quarters = [
      'Jun 2023', 'Sep 2023', 'Dec 2023', 'Mar 2024',
      'Jun 2024', 'Sep 2024', 'Dec 2024', 'Mar 2025',
      'Jun 2025', 'Sep 2025', 'Dec 2025', 'Mar 2026'
    ];

    let hash = 0;
    for (let i = 0; i < selectedStock.symbol.length; i++) {
      hash = selectedStock.symbol.charCodeAt(i) + ((hash << 5) - hash);
    }
    const seed = Math.abs(hash) % 100;

    const initialPromoters = 35 + (seed % 35);
    const initialFIIs = 5 + ((seed * 7) % 20);
    const initialDIIs = 5 + ((seed * 3) % 15);
    const initialPublic = 100 - (initialPromoters + initialFIIs + initialDIIs);

    const promotersValues: number[] = [];
    const fiiValues: number[] = [];
    const diiValues: number[] = [];
    const publicValues: number[] = [];
    const shareholdersValues: number[] = [];

    let p = initialPromoters;
    let f = initialFIIs;
    let d = initialDIIs;
    let pub = initialPublic;
    let sh = 15000 + (seed * 2000);

    for (let i = 0; i < quarters.length; i++) {
      const driftSeed = Math.sin(seed + i);
      const dp = parseFloat((driftSeed * 0.15).toFixed(2));
      const df = parseFloat((Math.cos(seed + i) * 0.2).toFixed(2));
      const dd = parseFloat((Math.sin(seed * 2 + i) * 0.1).toFixed(2));

      p = parseFloat(Math.max(10, Math.min(95, p + dp)).toFixed(2));
      f = parseFloat(Math.max(0, Math.min(50, f + df)).toFixed(2));
      d = parseFloat(Math.max(0, Math.min(50, d + dd)).toFixed(2));
      pub = parseFloat((100 - (p + f + d)).toFixed(2));

      sh = Math.round(sh * (1 + (Math.sin(i * 1.5) * 0.05)));

      promotersValues.push(p);
      fiiValues.push(f);
      diiValues.push(d);
      publicValues.push(pub);
      shareholdersValues.push(sh);
    }

    return {
      quarters,
      rows: [
        { label: 'Promoters +', values: promotersValues, isPercent: true },
        { label: 'FIIs +', values: fiiValues, isPercent: true },
        { label: 'DIIs +', values: diiValues, isPercent: true },
        { label: 'Public +', values: publicValues, isPercent: true },
        { label: 'No. of Shareholders', values: shareholdersValues, isPercent: false }
      ]
    };
  }, [selectedStock]);
  const healthScore = useMemo(() => {
    if (!selectedStock) return 50;
    let score = 50;
    if (selectedStock.roce > 20) score += 15;
    else if (selectedStock.roce > 12) score += 5;
    if (selectedStock.roe > 15) score += 15;
    else if (selectedStock.roe > 10) score += 5;
    if (selectedStock.peRatio >= 10 && selectedStock.peRatio <= 25) score += 15;
    else if (selectedStock.peRatio < 10) score += 5;
    if (selectedStock.dividendYield > 1.5) score += 10;
    const highPct = (selectedStock.price / selectedStock.high52w);
    if (highPct > 0.8) score += 10;
    return Math.min(100, Math.max(10, score));
  }, [selectedStock]);

  const isIndian = !!(selectedStock?.symbol.endsWith('.NS') || selectedStock?.symbol.endsWith('.BO'));
  const currencySymbol = isIndian ? '₹' : '$';
  const peerData = selectedStock ? getPeerGroup(selectedStock.symbol) : null;

  const technicals = useMemo(() => {
    if (!selectedStock) return null;
    let hash = 0;
    for (let i = 0; i < selectedStock.symbol.length; i++) {
      hash = selectedStock.symbol.charCodeAt(i) + ((hash << 5) - hash);
    }
    const seed = Math.abs(hash);
    const rsi = 30 + (seed % 45); // 30 to 75
    const beta = 0.5 + (seed % 100) / 100; // 0.5 to 1.5
    const macd = (seed % 2) === 0 ? 'Bullish Crossover' : 'Bearish Crossover';
    const trend = rsi > 60 ? 'Strong Bullish' : rsi < 40 ? 'Bearish' : 'Neutral Consolidation';
    return { rsi, beta, macd, trend };
  }, [selectedStock]);

  const exportStockReportPDF = () => {
    if (!selectedStock) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Please allow popups to export the PDF report');
      return;
    }

    const price = (assetDetails?.statistics?.price ?? selectedStock.price).toFixed(2);
    const change = (assetDetails?.statistics?.changePercent ?? selectedStock.changePercent).toFixed(2);
    const isPositive = Number(change) >= 0;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${selectedStock.symbol} - FinPulse AI Research Report</title>
          <style>
            @page {
              size: A4;
              margin: 16mm 18mm;
            }
            * {
              box-sizing: border-box;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              color: #0f172a;
              background-color: #ffffff;
              margin: 0;
              padding: 0;
              font-size: 11px;
              line-height: 1.5;
            }
            .header {
              border-bottom: 2px solid #2563eb;
              padding-bottom: 16px;
              margin-bottom: 20px;
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
            }
            .brand {
              font-size: 18px;
              font-weight: 900;
              color: #0369a1;
              letter-spacing: -0.5px;
            }
            .brand span {
              color: #2563eb;
            }
            .badge {
              display: inline-block;
              font-size: 9px;
              font-weight: 800;
              text-transform: uppercase;
              padding: 3px 8px;
              border-radius: 6px;
              background: #f0fdf4;
              color: #166534;
              border: 1px solid #bbf7d0;
              margin-top: 4px;
            }
            .title-section h1 {
              font-size: 24px;
              font-weight: 900;
              margin: 0 0 4px 0;
              color: #0f172a;
            }
            .title-section .symbol {
              font-family: monospace;
              color: #2563eb;
              font-weight: 800;
              font-size: 13px;
            }
            .price-pill {
              text-align: right;
            }
            .price {
              font-size: 26px;
              font-weight: 900;
              font-family: monospace;
              color: #0f172a;
            }
            .change {
              font-size: 12px;
              font-weight: 700;
              color: ${isPositive ? '#16a34a' : '#dc2626'};
            }
            .section-title {
              font-size: 12px;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              color: #334155;
              border-left: 3px solid #2563eb;
              padding-left: 8px;
              margin: 18px 0 10px 0;
            }
            .grid {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 8px;
              margin-bottom: 16px;
            }
            .card {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 8px 10px;
            }
            .card .label {
              font-size: 9px;
              font-weight: 700;
              color: #64748b;
              text-transform: uppercase;
            }
            .card .val {
              font-size: 13px;
              font-weight: 800;
              color: #0f172a;
              font-family: monospace;
              margin-top: 3px;
            }
            .profile {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 12px;
              font-size: 11px;
              color: #334155;
              line-height: 1.6;
              margin-bottom: 16px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 8px;
              margin-bottom: 16px;
            }
            th {
              background: #f1f5f9;
              font-size: 9px;
              font-weight: 800;
              text-transform: uppercase;
              color: #475569;
              padding: 8px 10px;
              border: 1px solid #cbd5e1;
              text-align: left;
            }
            td {
              padding: 7px 10px;
              font-size: 10px;
              border: 1px solid #e2e8f0;
            }
            tr:nth-child(even) {
              background: #f8fafc;
            }
            .footer {
              margin-top: 24px;
              border-top: 1px solid #e2e8f0;
              padding-top: 10px;
              display: flex;
              justify-content: space-between;
              font-size: 9px;
              color: #94a3b8;
            }
            @media print {
              body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="brand">FinPulse<span>.AI</span></div>
              <div class="badge">Comprehensive Asset Research Report</div>
            </div>
            <div class="price-pill">
              <div class="price">${currencySymbol}${price}</div>
              <div class="change">${isPositive ? '+' : ''}${change}% Today</div>
            </div>
          </div>

          <div class="title-section" style="margin-bottom: 14px;">
            <h1>${selectedStock.name}</h1>
            <div class="symbol">Ticker: ${selectedStock.symbol} &nbsp;|&nbsp; Sector: ${assetDetails?.profile?.sector || 'Diversified'} &nbsp;|&nbsp; Health Score: ${healthScore}/100</div>
          </div>

          <div class="section-title">Key Financial Highlights</div>
          <div class="grid">
            <div class="card">
              <div class="label">Market Cap</div>
              <div class="val">${currencySymbol}${(selectedStock.marketCap ? (isIndian ? (selectedStock.marketCap / 10000).toFixed(2) + ' Cr' : (selectedStock.marketCap / 1000).toFixed(2) + 'B') : '-')}</div>
            </div>
            <div class="card">
              <div class="label">P/E Ratio</div>
              <div class="val">${selectedStock.peRatio?.toFixed(1) || '-'}</div>
            </div>
            <div class="card">
              <div class="label">ROCE</div>
              <div class="val">${selectedStock.roce ? selectedStock.roce.toFixed(1) + '%' : '-'}</div>
            </div>
            <div class="card">
              <div class="label">ROE</div>
              <div class="val">${selectedStock.roe ? selectedStock.roe.toFixed(1) + '%' : '-'}</div>
            </div>
            <div class="card">
              <div class="label">52W High</div>
              <div class="val">${currencySymbol}${(assetDetails?.statistics?.fiftyTwoWeekHigh ?? selectedStock.high52w).toFixed(2)}</div>
            </div>
            <div class="card">
              <div class="label">52W Low</div>
              <div class="val">${currencySymbol}${(assetDetails?.statistics?.fiftyTwoWeekLow ?? selectedStock.low52w).toFixed(2)}</div>
            </div>
            <div class="card">
              <div class="label">Book Value</div>
              <div class="val">${currencySymbol}${selectedStock.bookValue?.toFixed(2) || '-'}</div>
            </div>
            <div class="card">
              <div class="label">Div Yield</div>
              <div class="val">${selectedStock.dividendYield ? selectedStock.dividendYield.toFixed(2) + '%' : '-'}</div>
            </div>
          </div>

          <div class="section-title">Business Overview</div>
          <div class="profile">
            ${selectedStock.about || assetDetails?.profile?.longBusinessSummary || 'Company profile and operations details.'}
          </div>

          <div class="section-title">Technical & Valuation Indicators</div>
          <table>
            <thead>
              <tr>
                <th>Indicator / Metric</th>
                <th>Value</th>
                <th>Benchmark / Trend</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>RSI (14-Day)</strong></td>
                <td>${technicals?.rsi || 50}</td>
                <td>${technicals?.trend || 'Neutral'}</td>
              </tr>
              <tr>
                <td><strong>Beta (Volatility)</strong></td>
                <td>${assetDetails?.statistics?.beta != null ? assetDetails.statistics.beta.toFixed(2) : (technicals?.beta?.toFixed(2) || '1.00')}</td>
                <td>Market Relative Movement</td>
              </tr>
              <tr>
                <td><strong>MACD Signal</strong></td>
                <td>${technicals?.macd || 'Neutral'}</td>
                <td>Momentum Direction</td>
              </tr>
              <tr>
                <td><strong>Institutional Holdings</strong></td>
                <td>${((assetDetails?.ownership?.institutionOwnership || 0) * 100).toFixed(2)}%</td>
                <td>Funds & Institutional Float</td>
              </tr>
            </tbody>
          </table>

          <div class="footer">
            <span>Generated by FinPulse-AI Screener | Export Date: ${new Date().toLocaleDateString()}</span>
            <span>Page 1 of 1 &nbsp;|&nbsp; Confidential Research</span>
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const fundamentalsData = useMemo(() => {
    if (!selectedStock) return null;
    const isIndian = selectedStock.symbol.endsWith('.NS') || selectedStock.symbol.endsWith('.BO');
    const unitStr = isIndian ? 'Cr.' : 'M';
    const currency = isIndian ? '₹' : '$';
    const divisor = isIndian ? 10000000 : 1000000;

    let quarters = ['Jun 26', 'Mar 26', 'Dec 25', 'Sep 25'];
    let hasRealData = false;
    let yahooDataMap: Record<string, Record<string, number>> = {};
    let sortedDates: string[] = [];

    const resultList = timeseriesData[fundamentalsTab]?.timeseries?.result;
    if (Array.isArray(resultList)) {
      const allDates = new Set<string>();
      resultList.forEach(obj => {
        Object.keys(obj).forEach(key => {
          if (Array.isArray(obj[key])) {
            obj[key].forEach((item: any) => {
              if (item.asOfDate) {
                allDates.add(item.asOfDate);
              }
            });
          }
        });
      });

      if (allDates.size > 0) {
        sortedDates = Array.from(allDates).sort((a, b) => b.localeCompare(a)).slice(0, 4);
        if (sortedDates.length > 0) {
          quarters = sortedDates.map(dateStr => {
            const d = new Date(dateStr);
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const yearStr = d.getFullYear().toString().slice(-2);
            return `${months[d.getMonth()]} ${yearStr}`;
          });

          hasRealData = true;

          sortedDates.forEach((dateStr) => {
            yahooDataMap[dateStr] = {};
            resultList.forEach(obj => {
              Object.keys(obj).forEach(key => {
                if (Array.isArray(obj[key])) {
                  const entry = obj[key].find((item: any) => item.asOfDate === dateStr);
                  if (entry && entry.reportedValue) {
                    yahooDataMap[dateStr][key] = entry.reportedValue.raw;
                  }
                }
              });
            });
          });
        }
      }
    }

    const qData = quarters.map((q, idx) => {
      const getYahooValue = (yahooKey: string): number | null => {
        if (hasRealData && sortedDates[idx]) {
          const dateStr = sortedDates[idx];
          if (yahooDataMap[dateStr] && yahooDataMap[dateStr][yahooKey] !== undefined) {
            return yahooDataMap[dateStr][yahooKey];
          }
        }
        return null;
      };

      const rawYahooTotalRevenue = getYahooValue('quarterlyTotalRevenue');
      const rawYahooOperatingRevenue = getYahooValue('quarterlyOperatingRevenue');
      const rawTotalRevenue = rawYahooTotalRevenue ?? rawYahooOperatingRevenue;
      const rawCostOfRevenue = getYahooValue('quarterlyCostOfRevenue');
      const rawOperatingRevenue = rawYahooOperatingRevenue ?? rawTotalRevenue;
      const rawGrossProfit = getYahooValue('quarterlyGrossProfit') ??
        ((rawTotalRevenue !== null && rawCostOfRevenue !== null) ? (rawTotalRevenue - rawCostOfRevenue) : null);
      const rawOperatingExpense = getYahooValue('quarterlyOperatingExpense');
      const rawOperatingIncome = getYahooValue('quarterlyOperatingIncome') ??
        ((rawGrossProfit !== null && rawOperatingExpense !== null) ? (rawGrossProfit - rawOperatingExpense) : null);
      const rawEbitda = getYahooValue('quarterlyEBITDA');
      const rawEbit = getYahooValue('quarterlyEBIT') ?? rawOperatingIncome;
      const rawPretaxIncome = getYahooValue('quarterlyPretaxIncome');
      const rawTaxProvision = getYahooValue('quarterlyTaxProvision');
      const rawNetIncome = getYahooValue('quarterlyNetIncome') ??
        ((rawPretaxIncome !== null && rawTaxProvision !== null) ? (rawPretaxIncome - rawTaxProvision) : null);
      const rawNetIncomeCommonStockholders = getYahooValue('quarterlyNetIncomeCommonStockholders') ?? rawNetIncome;
      const rawNetIncomeContinuousOperations = getYahooValue('quarterlyNetIncomeContinuousOperations') ?? rawNetIncome;
      const rawInterestExpense = getYahooValue('quarterlyInterestExpense');
      const rawBasicEps = getYahooValue('quarterlyBasicEPS');
      const rawDilutedEps = getYahooValue('quarterlyDilutedEPS') ?? rawBasicEps;

      // Balance Sheet
      const rawCashCashEquivalentsAndShortTermInvestments = getYahooValue('quarterlyCashCashEquivalentsAndShortTermInvestments');
      const rawTotalCurrentAssets = getYahooValue('quarterlyTotalCurrentAssets');
      const rawTotalAssets = getYahooValue('quarterlyTotalAssets');
      const rawTotalCurrentLiabilities = getYahooValue('quarterlyTotalCurrentLiabilities');
      const rawTotalLiabilities = getYahooValue('quarterlyTotalLiabilitiesNetMinorityInterest');
      const rawTotalDebt = getYahooValue('quarterlyTotalDebt');
      const rawNetDebt = (rawTotalDebt !== null && rawCashCashEquivalentsAndShortTermInvestments !== null)
        ? (rawTotalDebt - rawCashCashEquivalentsAndShortTermInvestments)
        : null;
      const rawStockholdersEquity = getYahooValue('quarterlyStockholdersEquity');
      const rawCommonStockEquity = getYahooValue('quarterlyCommonStockEquity');
      const rawRetainedEarnings = getYahooValue('quarterlyRetainedEarnings');
      const rawWorkingCapital = (rawTotalCurrentAssets !== null && rawTotalCurrentLiabilities !== null)
        ? (rawTotalCurrentAssets - rawTotalCurrentLiabilities)
        : null;
      const rawInvestedCapital = (rawStockholdersEquity !== null && rawTotalDebt !== null)
        ? (rawStockholdersEquity + rawTotalDebt)
        : null;

      // Cash Flow (render only API-backed quarterly values)
      const rawOperatingCashFlow = getYahooValue('quarterlyOperatingCashFlow');
      const rawInvestingCashFlow = getYahooValue('quarterlyInvestingCashFlow');
      const rawFinancingCashFlow = getYahooValue('quarterlyFinancingCashFlow');
      const rawCapitalExpenditure = getYahooValue('quarterlyCapitalExpenditure');
      const rawFreeCashFlow = getYahooValue('quarterlyFreeCashFlow');

      const fmt = (v: number | null, isEps = false) => {
        if (v === null || isNaN(v)) return '-';
        if (isEps) {
          return `${currency}${v.toFixed(2)}`;
        }
        const scaledVal = v / divisor;
        return `${currency}${scaledVal.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unitStr}`;
      };

      return {
        'Total Revenue': fmt(rawTotalRevenue),
        'Operating Revenue': fmt(rawOperatingRevenue),
        'Cost of Revenue': fmt(rawCostOfRevenue),
        'Gross Profit': fmt(rawGrossProfit),
        'Operating Expense': fmt(rawOperatingExpense),
        'Operating Income': fmt(rawOperatingIncome),
        'EBITDA': fmt(rawEbitda),
        'EBIT': fmt(rawEbit),
        'Pretax Income': fmt(rawPretaxIncome),
        'Tax Provision': fmt(rawTaxProvision),
        'Net Income': fmt(rawNetIncome),
        'Net Income Common Stockholders': fmt(rawNetIncomeCommonStockholders),
        'Net Income Continuous Operations': fmt(rawNetIncomeContinuousOperations),
        'Interest Expense': fmt(rawInterestExpense),
        'Basic EPS': fmt(rawBasicEps, true),
        'Diluted EPS': fmt(rawDilutedEps, true),
        'Cash Cash Equivalents & Short-Term Investments': fmt(rawCashCashEquivalentsAndShortTermInvestments),
        'Total Current Assets': fmt(rawTotalCurrentAssets),
        'Total Assets': fmt(rawTotalAssets),
        'Total Current Liabilities': fmt(rawTotalCurrentLiabilities),
        'Total Liabilities': fmt(rawTotalLiabilities),
        'Total Debt': fmt(rawTotalDebt),
        'Net Debt': fmt(rawNetDebt),
        "Stockholders' Equity": fmt(rawStockholdersEquity),
        'Common Stock Equity': fmt(rawCommonStockEquity),
        'Retained Earnings': fmt(rawRetainedEarnings),
        'Working Capital': fmt(rawWorkingCapital),
        'Invested Capital': fmt(rawInvestedCapital),
        'Operating Cash Flow': fmt(rawOperatingCashFlow),
        'Investing Cash Flow': fmt(rawInvestingCashFlow),
        'Financing Cash Flow': fmt(rawFinancingCashFlow),
        'Capital Expenditure': fmt(rawCapitalExpenditure),
        'Free Cash Flow': fmt(rawFreeCashFlow)
      };
    });

    return { quarters, qData };
  }, [selectedStock, timeseriesData, fundamentalsTab, assetDetails]);

  const valuationTableData = useMemo(() => {
    if (!selectedStock) return null;
    const isIndian = selectedStock.symbol.endsWith('.NS') || selectedStock.symbol.endsWith('.BO');
    const unitStr = isIndian ? 'Cr.' : 'M';
    const currency = isIndian ? '₹' : '$';
    const divisor = isIndian ? 10000000 : 1000000;

    const rawMarketCap = assetDetails?.statistics?.marketCap ?? selectedStock.marketCap ?? null;
    const rawEV = assetDetails?.statistics?.enterpriseValue ?? null;
    const curPE = assetDetails?.statistics?.pe ?? (selectedStock.peRatio > 0 ? selectedStock.peRatio : null);
    const curForwardPE = assetDetails?.statistics?.forwardPe ?? null;
    const curPS = assetDetails?.statistics?.priceToSales ?? null;
    const curPB = assetDetails?.statistics?.priceToBook ?? (selectedStock.bookValue && selectedStock.bookValue > 0 && selectedStock.price > 0 ? selectedStock.price / selectedStock.bookValue : null);
    const curEVRevenue = assetDetails?.statistics?.enterpriseToRevenue ?? null;
    const curEVEbitda = assetDetails?.statistics?.enterpriseToEbitda ?? null;

    const fmtCurrency = (v: number | null | undefined) => {
      if (v === null || v === undefined || Number.isNaN(Number(v)) || Number(v) === 0) return '—';
      const scaled = Number(v) / divisor;
      return `${currency}${scaled.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unitStr}`;
    };

    const fmtRatio = (v: number | null | undefined, suffix = 'x') => {
      if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
      return `${Number(v).toFixed(2)}${suffix}`;
    };

    return [
      { label: 'Market Cap', current: fmtCurrency(rawMarketCap) },
      { label: 'Enterprise Value', current: fmtCurrency(rawEV) },
      { label: 'Trailing P/E', current: fmtRatio(curPE) },
      { label: 'Forward P/E', current: fmtRatio(curForwardPE) },
      { label: 'Price / Sales', current: fmtRatio(curPS) },
      { label: 'Price / Book', current: fmtRatio(curPB) },
      { label: 'EV / Revenue', current: fmtRatio(curEVRevenue) },
      { label: 'EV / EBITDA', current: fmtRatio(curEVEbitda) }
    ];
  }, [selectedStock, assetDetails]);



  // Handle stock selection and fetch data lazily
  const handleSelectStock = async (symbol: string, displayName?: string) => {
    if (loadTimerRef.current) {
      window.clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }

    setCompanyNews([]);
    setAssetDetails(null);
    setActiveTab('overview');
    setIsLoading(true);

    const normalizedSymbol = symbol.trim().toUpperCase();
    const details: StockDetails = {
      symbol: normalizedSymbol,
      name: displayName || normalizedSymbol,
      price: 0,
      changePercent: 0,
      marketCap: 0,
      peRatio: 0,
      dividendYield: 0,
      roe: 0,
      roce: 0,
      bookValue: 0,
      high52w: 0,
      low52w: 0,
      faceValue: 1,
      about: '',
      history: []
    };

    setSelectedStock(details);
    setIsOverviewOpen(true);

    try {
      await loadAssetDetailsOnDemand(normalizedSymbol, true);
    } finally {
      setIsLoading(false);
    }
  };

  // Sync active sidebar/mobile section while scrolling across open sections
  useEffect(() => {
    if (!selectedStock) return;

    const sectionStates: Array<{
      id: string;
      tab: 'overview' | 'market-data' | 'valuation' | 'fundamentals' | 'shareholding' | 'trendlyne';
      isOpen: boolean;
    }> = [
      { id: 'screener-overview', tab: 'overview', isOpen: isOverviewOpen },
      { id: 'screener-market-data', tab: 'market-data', isOpen: isMarketDataOpen },
      { id: 'screener-valuation', tab: 'valuation', isOpen: isValuationOpen },
      { id: 'screener-fundamentals', tab: 'fundamentals', isOpen: isFundamentalsOpen },
      { id: 'screener-shareholding', tab: 'shareholding', isOpen: isShareholdingOpen },
      ...(isIndian ? [{ id: 'screener-trendlyne', tab: 'trendlyne' as const, isOpen: isTrendlyneOpen }] : []),
    ];

    const handleScroll = () => {
      if (isScrollingRef.current) return;
      const openSections = sectionStates.filter((s) => s.isOpen);
      if (openSections.length === 0) return;

      let currentTab = openSections[0].tab;
      for (const sec of openSections) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 170) {
          currentTab = sec.tab;
        }
      }
      setActiveTab((prev) => (prev === currentTab ? prev : currentTab));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [
    selectedStock?.symbol,
    isIndian,
    isOverviewOpen,
    isMarketDataOpen,
    isValuationOpen,
    isFundamentalsOpen,
    isShareholdingOpen,
    isTrendlyneOpen,
  ]);

  return (
    <div className="min-h-[85vh] bg-transparent text-slate-900 dark:text-white font-sans transition-colors duration-200 relative w-full p-0 sm:p-2">

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-white/50 dark:bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center rounded-xl">
          <div className="h-10 w-10 border-4 border-blue-600 dark:border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* 1. LANDING SEARCH VIEW */}
      {!selectedStock ? (
        <div className="max-w-5xl mx-auto py-4 sm:py-10 px-1 sm:px-4 space-y-8">
          <div className="max-w-2xl mx-auto text-center space-y-5">
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white font-display">
                Stock Screener
              </h1>
              <p className="text-slate-500 dark:text-neutral-400 text-sm font-normal leading-relaxed">
                Search stocks to inspect financials, valuation ratios, and ownership.
              </p>
            </div>

            <div className="w-full relative z-30">
              <StockSearch
                placeholder="Search by company name or ticker"
                onSelect={(asset) => handleSelectStock(asset.symbol, asset.name)}
                simple={true}
                onlyTypes={['Stocks']}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
              <span className="text-slate-400 dark:text-neutral-500 font-semibold uppercase tracking-wider text-[10px] mr-1">Popular:</span>
              {SUGGESTED_COMPANIES.map((company) => (
                <button
                  key={company.symbol}
                  onClick={() => handleSelectStock(company.symbol, company.name)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 dark:bg-[#141414] dark:hover:bg-[#1a1a1a] dark:text-neutral-300 rounded-md border border-slate-200 dark:border-[#242424] text-xs font-medium transition-colors cursor-pointer"
                >
                  {company.name}
                </button>
              ))}
            </div>
          </div>

          {/* Browse by Sector Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: 'US Tech Leaders', items: PEER_GROUPS.TECH_US.peers.slice(0, 4) },
              { title: 'India IT Services', items: PEER_GROUPS.IT_INDIA.peers.slice(0, 4) },
              { title: 'Indian Banking', items: PEER_GROUPS.BANK_INDIA.peers.slice(0, 4) },
              { title: 'Energy & Industrials', items: PEER_GROUPS.CONGLOMERATE_INDIA.peers.slice(0, 4) },
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] overflow-hidden shadow-sm"
              >
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                    {group.title}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-[#242424]">
                  {group.items.map((peer) => (
                    <button
                      key={peer.symbol}
                      type="button"
                      onClick={() => handleSelectStock(peer.symbol, peer.name)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-[#171717] transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 truncate pr-2">
                        {peer.name}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
                        {peer.symbol.replace('.NS', '')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (

        // 2. DETAILED ANALYSIS VIEW
        <div className="space-y-4 sm:space-y-6 animate-fadeIn relative">
          {/* Streamlined Combined Company Header Row */}
          <div className="screener-company-header-card relative overflow-hidden bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl p-4 sm:p-5 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 relative z-10">
              {/* Left Column: Return button + Company Title + Badges */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  onClick={() => {
                    if (loadTimerRef.current) {
                      window.clearTimeout(loadTimerRef.current);
                      loadTimerRef.current = null;
                    }
                    setIsLoading(false);
                    setSelectedStock(null);
                  }}
                  className="screener-header-btn-search inline-flex items-center gap-1.5 h-8 sm:h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#171717] dark:hover:bg-[#202020] text-slate-700 hover:text-slate-900 dark:text-neutral-200 border border-slate-200 dark:border-[#242424] font-semibold text-xs transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-slate-500 dark:text-neutral-400 shrink-0" />
                  <span>Search</span>
                </button>

                <div className="h-4 w-px bg-slate-200 dark:bg-[#242424] hidden sm:block shrink-0" />

                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h1 className="screener-header-title text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                    {selectedStock.name}
                  </h1>
                  {selectedStock.name.trim().toUpperCase() !== selectedStock.symbol.trim().toUpperCase() && (
                    <span className="screener-header-ticker-badge px-2 py-0.5 bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] text-[10px] font-mono font-bold uppercase rounded tracking-wider shrink-0">
                      {selectedStock.symbol}
                    </span>
                  )}
                  {assetDetails?.profile?.sector && (
                    <span className="screener-header-sector-badge hidden md:inline-flex px-2 py-0.5 bg-slate-100 dark:bg-[#171717] text-slate-600 dark:text-neutral-400 border border-slate-200 dark:border-[#242424] text-[10px] font-medium rounded tracking-wide shrink-0">
                      {assetDetails.profile.sector}
                    </span>
                  )}
                </div>

                {/* Price Display Pill */}
                {((assetDetails?.statistics?.price != null && assetDetails.statistics.price > 0) || selectedStock.price > 0) && (
                  <div className="screener-header-price-pill flex items-center gap-2 bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] px-2.5 py-1 rounded-md shrink-0">
                    <span className="screener-header-price-val font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-none">
                      {currencySymbol}{(assetDetails?.statistics?.price ?? selectedStock.price).toFixed(2)}
                    </span>
                    <span className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded leading-none ${(assetDetails?.statistics?.changePercent ?? selectedStock.changePercent) >= 0 ? 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 border border-rose-500/20'}`}>
                      {(assetDetails?.statistics?.changePercent ?? selectedStock.changePercent) >= 0 ? '+' : ''}{(assetDetails?.statistics?.changePercent ?? selectedStock.changePercent).toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              {/* Right Column: Actions */}
              <div className="flex items-center gap-2 shrink-0 justify-end">
                <button
                  type="button"
                  onClick={exportStockReportPDF}
                  className="screener-header-btn-export inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-3 border border-slate-200 dark:border-[#242424] hover:border-slate-300 dark:hover:border-[#333333] rounded-lg text-xs font-semibold text-slate-700 dark:text-neutral-200 bg-slate-50 hover:bg-slate-100 dark:bg-[#171717] dark:hover:bg-[#202020] transition-colors cursor-pointer whitespace-nowrap"
                  title="Export complete stock report as PDF"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500 dark:text-neutral-400 shrink-0" />
                  <span>Export PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleFollowToggle}
                  disabled={isFollowPending}
                  className={`inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-3 sm:px-3.5 rounded-lg text-xs font-semibold transition-colors shadow-sm whitespace-nowrap cursor-pointer border disabled:opacity-70 ${
                    isFollowing
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-400 dark:border-emerald-500/30'
                      : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500 dark:border-blue-500'
                  }`}
                  title={isFollowing ? 'Remove from Watchlist' : 'Add to Watchlist'}
                >
                  {isFollowPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      <span>Updating...</span>
                    </>
                  ) : isFollowing ? (
                    <>
                      <Check className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
                      <span>Follow</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Main content wrapper with sticky left sidebar */}
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full relative">
            {/* Sticky Left Sidebar Navbar */}
            <div className="hidden lg:flex lg:flex-col gap-1.5 w-60 shrink-0 sticky top-20 self-start bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] p-3.5 rounded-xl shadow-sm z-20 transition-colors">
              <div className="flex items-center justify-between px-2 pb-2 mb-1 text-[11px] font-semibold text-slate-500 dark:text-neutral-400 border-b border-slate-100 dark:border-[#242424]">
                <span>Sections</span>
              </div>
              {[
                { id: 'screener-overview', label: 'Overview', tab: 'overview' as const, icon: BookOpen },
                { id: 'screener-market-data', label: 'Market Data', tab: 'market-data' as const, icon: Globe },
                { id: 'screener-valuation', label: 'Valuation', tab: 'valuation' as const, icon: Bookmark },
                { id: 'screener-fundamentals', label: 'Financials', tab: 'fundamentals' as const, icon: FileText },
                { id: 'screener-shareholding', label: 'Shareholding', tab: 'shareholding' as const, icon: PieChart },
                ...(isIndian ? [{ id: 'screener-trendlyne', label: 'Technicals', tab: 'trendlyne' as const, icon: Activity }] : []),
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.tab;
                return (
                  <button
                    key={tab.tab}
                    type="button"
                    onClick={() => handleTabClick(tab.id, tab.tab)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors text-left w-full group cursor-pointer ${
                      isActive
                        ? 'asset-desktop-tab-active bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold border-l-2 border-l-blue-600'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-[#171717] font-medium'
                    }`}
                    title={tab.label}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-neutral-500 group-hover:text-slate-700 dark:group-hover:text-neutral-300'}`} />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Right main content container */}
            <div className="flex-1 min-w-0 space-y-6 w-full">
              {/* Tab Selection Navigation Bar (Mobile / Tablet sticky) */}
              <div className="lg:hidden sticky top-14 z-20 -mx-2 sm:-mx-4 px-2 sm:px-4 py-2 bg-slate-50/95 dark:bg-[#080808]/95 backdrop-blur-sm border-y border-slate-200 dark:border-[#242424] overflow-x-auto scrollbar-none">
                <div className="flex items-center gap-1.5 min-w-max">
                  {[
                    { id: 'screener-overview', label: 'Overview', tab: 'overview' as const },
                    { id: 'screener-market-data', label: 'Market Data', tab: 'market-data' as const },
                    { id: 'screener-valuation', label: 'Valuation', tab: 'valuation' as const },
                    { id: 'screener-fundamentals', label: 'Financials', tab: 'fundamentals' as const },
                    { id: 'screener-shareholding', label: 'Shareholding', tab: 'shareholding' as const },
                    ...(isIndian ? [{ id: 'screener-trendlyne', label: 'Technicals', tab: 'trendlyne' as const }] : []),
                  ].map((tab) => {
                    const isActive = activeTab === tab.tab;
                    return (
                      <button
                        key={tab.tab}
                        type="button"
                        onClick={() => handleTabClick(tab.id, tab.tab)}
                        className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                          isActive
                            ? 'asset-mobile-tab-active bg-blue-600 border-blue-600 text-white font-semibold'
                            : 'bg-white dark:bg-[#111111] border-slate-200 dark:border-[#242424] text-slate-600 dark:text-neutral-300 font-medium'
                        }`}
                        title={tab.label}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 0. Overview Section */}
              <div id="screener-overview" className="scroll-mt-28 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm transition-all hover:border-slate-300 dark:hover:border-[#333333]">
                <button
                  onClick={handleToggleOverview}
                  className="w-full flex items-center justify-between text-left focus:outline-none group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="p-2 rounded-md bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] transition-colors">
                      <BookOpen className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-neutral-100 transition-colors">
                        {selectedStock?.name || 'Company'} Overview
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Business profile, executive information, and latest company news</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#171717] px-2 py-1 rounded-md border border-slate-200 dark:border-[#242424] hidden sm:inline-block">
                      {isOverviewOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <div className="p-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] group-hover:bg-slate-200 dark:group-hover:bg-[#202020] transition-colors">
                      <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-neutral-400 transition-transform duration-300 ${isOverviewOpen ? 'transform rotate-180 text-slate-900 dark:text-white' : ''}`} />
                    </div>
                  </div>
                </button>

                {isOverviewOpen && (
                  <div className="space-y-6 mt-5 pt-5 border-t border-slate-200 dark:border-white/10 animate-fadeIn">
                    {/* Top: Description & Profile Info */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {/* Left: Description & Website */}
                      <div className="md:col-span-2 space-y-4">
                        <ExpandableDescription
                          description={assetDetails?.profile?.description}
                          maxSentences={5}
                          className="text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 font-normal"
                          emptyText="Loading company description..."
                        />
                        {assetDetails?.profile?.website && (
                          <div>
                            <a
                              href={assetDetails.profile.website.startsWith('http') ? assetDetails.profile.website : `https://${assetDetails.profile.website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs sm:text-[13px] text-blue-600 dark:text-blue-600 hover:underline font-bold inline-flex items-center gap-1"
                            >
                              <span>{assetDetails.profile.website.replace(/^https?:\/\/(www\.)?/, '')}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Right: Key Stats */}
                      <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] p-4 rounded-lg">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <div className="text-xs font-mono font-black text-slate-900 dark:text-white">
                              {assetDetails?.profile?.employees ? assetDetails.profile.employees.toLocaleString() : '-'}
                            </div>
                            <div className="text-[9px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider mt-0.5">
                              Full Time Employees
                            </div>
                          </div>

                          <div>
                            <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                              {assetDetails?.profile?.country || (isIndian ? 'India' : 'United States')}
                            </div>
                            <div className="text-[9px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider mt-0.5">
                              Country
                            </div>
                          </div>

                          <div className="col-span-2 border-t border-slate-200 dark:border-[#242424] pt-3 mt-1">
                            <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                              {assetDetails?.profile?.sector || '-'}
                            </div>
                            <div className="text-[9px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider mt-0.5">
                              Sector
                            </div>
                          </div>

                          <div className="col-span-2 border-t border-slate-200 dark:border-[#242424] pt-3 mt-1">
                            <div className="text-xs font-black text-slate-900 dark:text-white truncate" title={assetDetails?.profile?.industry || ''}>
                              {assetDetails?.profile?.industry || '-'}
                            </div>
                            <div className="text-[9px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider mt-0.5">
                              Industry
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Middle: Analysts Recommendations & Key Events */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-[#242424]">
                      {/* Analyst Recommendations */}
                      <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] p-5 rounded-lg">
                        <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-wider flex items-center gap-2 mb-4">
                          <Activity className="h-4 w-4 text-emerald-500" />
                          <span>Analyst Recommendation</span>
                        </h4>

                        <div className="divide-y divide-slate-200 dark:divide-[#242424] text-[11px] font-mono text-slate-700 dark:text-slate-300">
                          <div className="flex justify-between py-2 items-center">
                            <span className="font-sans font-bold text-slate-500 dark:text-slate-400">Recommendation</span>
                            <span className="font-black text-blue-600 dark:text-blue-400 capitalize">
                              {assetDetails?.analysts?.recommendationKey || 'N/A'} ({assetDetails?.analysts?.recommendationMean?.toFixed(2) || 'N/A'})
                            </span>
                          </div>
                          <div className="flex justify-between py-2 items-center">
                            <span className="font-sans font-bold text-slate-500 dark:text-slate-400">High Target Price</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {assetDetails?.analysts?.targetHigh ? `${currencySymbol}${assetDetails.analysts.targetHigh.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between py-2 items-center">
                            <span className="font-sans font-bold text-slate-500 dark:text-slate-400">Median Target Price</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {assetDetails?.analysts?.targetMedian ? `${currencySymbol}${assetDetails.analysts.targetMedian.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between py-2 items-center">
                            <span className="font-sans font-bold text-slate-500 dark:text-slate-400">Mean Target Price</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {assetDetails?.analysts?.targetMeanPrice ? `${currencySymbol}${assetDetails.analysts.targetMeanPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between py-2 items-center">
                            <span className="font-sans font-bold text-slate-500 dark:text-slate-400">Low Target Price</span>
                            <span className="font-bold text-rose-500">
                              {assetDetails?.analysts?.targetLow ? `${currencySymbol}${assetDetails.analysts.targetLow.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'N/A'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Events Column */}
                      <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] p-5 rounded-lg h-full">
                        <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-wider flex items-center gap-2 mb-4">
                          <Calendar className="h-4 w-4 text-blue-500" />
                          <span>Key Events</span>
                        </h4>

                        <div className="space-y-4 text-xs">
                          <div>
                            <span className="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider block">Ex-Dividend Date</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 block">
                              {assetDetails?.events?.exDividendDate
                                ? new Date(assetDetails.events.exDividendDate).toLocaleDateString(undefined, { dateStyle: 'medium' })
                                : 'N/A'}
                            </span>
                          </div>

                          <div className="border-t border-slate-200 dark:border-[#242424] pt-3">
                            <span className="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider block">Earnings Calendar Date</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 block">
                              {assetDetails?.events?.earnings?.earningsDate?.[0]
                                ? new Date(assetDetails.events.earnings.earningsDate[0]).toLocaleDateString(undefined, { dateStyle: 'medium' })
                                : 'N/A'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom: News */}
                    <div className="pt-4 border-t border-slate-200 dark:border-[#242424]">
                      <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] p-5 rounded-lg">
                        <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-wider flex items-center gap-2 mb-4">
                          <Newspaper className="h-4 w-4 text-blue-500" />
                          <span>Latest Articles</span>
                        </h4>

                        <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-[#242424]">
                          {assetDetails?.news && assetDetails.news.length > 0 ? (
                            assetDetails.news.map((item: any, idx: number) => (
                              <a
                                key={idx}
                                href={item.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block p-3 rounded-md border border-slate-200 dark:border-[#242424] hover:border-blue-400 dark:hover:border-blue-600/50 bg-white dark:bg-[#111111] hover:bg-slate-50 dark:hover:bg-[#171717] transition-all group"
                              >
                                <div className="flex justify-between items-start gap-3">
                                  <div className="min-w-0">
                                    <h5 className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
                                      {item.title}
                                    </h5>
                                    {(item.publisher || item.providerPublishTime) && (
                                      <p className="text-[10px] text-slate-500 dark:text-neutral-400 mt-1">
                                        {item.publisher || 'Market News'}
                                        {item.providerPublishTime ? ` · ${new Date(item.providerPublishTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                                      </p>
                                    )}
                                  </div>
                                  <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
                                </div>
                              </a>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">No recent articles found for this ticker.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 1. Market Data Section */}
              <div id="screener-market-data" className="scroll-mt-28 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm transition-all hover:border-slate-300 dark:hover:border-[#333333] mt-6">
                <button
                  onClick={handleToggleMarketData}
                  className="w-full flex items-center justify-between text-left focus:outline-none group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="p-2 rounded-md bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] transition-colors">
                      <Globe className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-neutral-100 transition-colors">
                        Market Data & Price Statistics
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Highs, lows, beta volatility, shares outstanding & volume statistics</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#171717] px-2 py-1 rounded-md border border-slate-200 dark:border-[#242424] hidden sm:inline-block">
                      {isMarketDataOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <div className="p-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] group-hover:bg-slate-200 dark:group-hover:bg-[#202020] transition-colors">
                      <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-neutral-400 transition-transform duration-300 ${isMarketDataOpen ? 'transform rotate-180 text-slate-900 dark:text-white' : ''}`} />
                    </div>
                  </div>
                </button>

                {isMarketDataOpen && (
                  <div className="mt-5 pt-5 border-t border-slate-200/60 dark:border-white/10">
                    {isMarketDataLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <span className="text-sm text-slate-500 dark:text-slate-400">Loading market data...</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mt-4 animate-fadeIn">
                        {[
                          { label: 'Current Price', value: assetDetails?.statistics?.price ? `${currencySymbol}${assetDetails.statistics.price.toFixed(2)}` : `${currencySymbol}${selectedStock.price.toFixed(2)}`, desc: 'Latest trading price' },
                          { label: 'Price Change', value: assetDetails?.statistics?.change ? `${currencySymbol}${assetDetails.statistics.change.toFixed(2)}` : '-', desc: 'Absolute price movement' },
                          { label: 'Change %', value: assetDetails?.statistics?.changePercent ? `${assetDetails.statistics.changePercent.toFixed(2)}%` : '-', desc: 'Percentage price movement' },
                          { label: 'Open', value: assetDetails?.statistics?.open ? `${currencySymbol}${assetDetails.statistics.open.toFixed(2)}` : '-', desc: "Today's opening price" },
                          { label: 'High', value: assetDetails?.statistics?.dayHigh ? `${currencySymbol}${assetDetails.statistics.dayHigh.toFixed(2)}` : '-', desc: "Today's highest price" },
                          { label: 'Low', value: assetDetails?.statistics?.dayLow ? `${currencySymbol}${assetDetails.statistics.dayLow.toFixed(2)}` : '-', desc: "Today's lowest price" },
                          { label: 'Previous Close', value: assetDetails?.statistics?.previousClose ? `${currencySymbol}${assetDetails.statistics.previousClose.toFixed(2)}` : '-', desc: "Yesterday's closing price" },
                          { label: '52-Week High', value: assetDetails?.statistics?.fiftyTwoWeekHigh ? `${currencySymbol}${assetDetails.statistics.fiftyTwoWeekHigh.toFixed(2)}` : (selectedStock.high52w ? `${currencySymbol}${selectedStock.high52w.toFixed(2)}` : '-'), desc: '52-week peak' },
                          { label: '52-Week Low', value: assetDetails?.statistics?.fiftyTwoWeekLow ? `${currencySymbol}${assetDetails.statistics.fiftyTwoWeekLow.toFixed(2)}` : (selectedStock.low52w ? `${currencySymbol}${selectedStock.low52w.toFixed(2)}` : '-'), desc: '52-week bottom' },
                          { label: 'Shares Outstanding', value: assetDetails?.statistics?.sharesOutstanding ? (isIndian ? `${(assetDetails.statistics.sharesOutstanding / 10000000).toFixed(2)} Cr.` : `${(assetDetails.statistics.sharesOutstanding / 1000000).toFixed(2)}M`) : '-', desc: 'Total shares issued' },
                          { label: 'Beta (Volatility)', value: assetDetails?.statistics?.beta != null ? assetDetails.statistics.beta.toFixed(2) : '-', desc: 'Volatility relative to market' },
                        ].map((item) => (
                          <div key={item.label} className="bg-slate-50 dark:bg-[#141414] hover:bg-slate-100/50 dark:hover:bg-[#171717] border border-slate-200 dark:border-[#242424] hover:border-slate-300 dark:hover:border-blue-600/30 p-3 sm:p-4 rounded-lg flex items-start gap-2 sm:gap-3 transition-all shadow-xs">
                            <div className="flex flex-col min-w-0">
                              <span className="text-[9px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider truncate">{item.label}</span>
                              <span className="font-mono text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-1 break-all">{item.value}</span>
                              <span className="text-[8px] text-slate-500 dark:text-slate-400 mt-1 font-semibold leading-tight">{item.desc}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Valuation Section */}
              <div id="screener-valuation" className="scroll-mt-28 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm transition-all hover:border-slate-300 dark:hover:border-[#333333] mt-6">
                <button
                  onClick={handleToggleValuation}
                  className="w-full flex items-center justify-between text-left focus:outline-none group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="p-2 rounded-md bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] transition-colors">
                      <Bookmark className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-neutral-100 transition-colors">
                        Valuation Multiples
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Historical quarterly P/E, Price to Book, EV/EBITDA, and valuation tracks</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#171717] px-2 py-1 rounded-md border border-slate-200 dark:border-[#242424] hidden sm:inline-block">
                      {isValuationOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <div className="p-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] group-hover:bg-slate-200 dark:group-hover:bg-[#202020] transition-colors">
                      <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-neutral-400 transition-transform duration-300 ${isValuationOpen ? 'transform rotate-180 text-slate-900 dark:text-white' : ''}`} />
                    </div>
                  </div>
                </button>

                {isValuationOpen && valuationTableData && (
                  <div className="mt-5 pt-5 border-t border-slate-200 dark:border-[#242424] animate-fadeIn">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {valuationTableData.map((row) => (
                        <div
                          key={row.label}
                          className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-3.5"
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate" title={row.label}>
                            {row.label}
                          </span>
                          <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-white mt-1 block">
                            {row.current}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Fundamentals Section */}
              <div id="screener-fundamentals" className="scroll-mt-28 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm transition-all hover:border-slate-300 dark:hover:border-[#333333] mt-6">
                <button
                  onClick={handleToggleFundamentals}
                  className="w-full flex items-center justify-between text-left focus:outline-none group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="p-2 rounded-md bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] transition-colors">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-neutral-100 transition-colors">
                        Financial Statements & Fundamentals
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Quarterly Income Statement, Balance Sheet, and Free Cash Flow</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#171717] px-2 py-1 rounded-md border border-slate-200 dark:border-[#242424] hidden sm:inline-block">
                      {isFundamentalsOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <div className="p-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] group-hover:bg-slate-200 dark:group-hover:bg-[#202020] transition-colors">
                      <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-neutral-400 transition-transform duration-300 ${isFundamentalsOpen ? 'transform rotate-180 text-slate-900 dark:text-white' : ''}`} />
                    </div>
                  </div>
                </button>

                {isFundamentalsOpen && (
                  <div className="mt-5 pt-5 border-t border-slate-200 dark:border-[#242424] animate-fadeIn">
                    {/* Sub-tabs Navigation */}
                    <div className="flex gap-1.5 mb-5 overflow-x-auto pb-2 hide-scrollbar border-b border-slate-100 dark:border-[#242424]">
                      {[
                        { id: 'income', label: 'Income Statement' },
                        { id: 'balance', label: 'Balance Sheet' },
                        { id: 'cash', label: 'Cash Flow' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFundamentalsTab(tab.id as any)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${fundamentalsTab === tab.id
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#171717] dark:text-slate-400 dark:hover:bg-[#202020]'
                            }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Restructured Sub-tab Table Contents */}
                    {fundamentalsData && (
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111]">
                        <table className="w-full text-left border-collapse min-w-[650px]">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#141414]">
                              <th className="p-3.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 sticky left-0 bg-slate-50 dark:bg-[#141414] z-20 border-r border-slate-200 dark:border-[#242424] max-w-[130px] sm:max-w-[220px] truncate">Metric (Quarterly)</th>
                              {fundamentalsData.quarters.map(q => (
                                <th key={q} className="p-3.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 text-right">{q}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#242424]">
                            {isTimeseriesLoading[fundamentalsTab] ? (
                              <tr>
                                <td colSpan={5} className="py-12 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  <div className="flex flex-col items-center gap-3">
                                    <div className="h-6 w-6 border-2 border-blue-600 dark:border-blue-600 border-t-transparent rounded-full animate-spin" />
                                    <span>Loading real-time financial statements...</span>
                                  </div>
                                </td>
                              </tr>
                            ) : (() => {
                              let metricsList: string[] = [];
                              if (fundamentalsTab === 'income') {
                                metricsList = [
                                  'Total Revenue',
                                  'Operating Revenue',
                                  'Cost of Revenue',
                                  'Gross Profit',
                                  'Operating Expense',
                                  'Operating Income',
                                  'EBITDA',
                                  'EBIT',
                                  'Pretax Income',
                                  'Tax Provision',
                                  'Net Income',
                                  'Net Income Common Stockholders',
                                  'Net Income Continuous Operations',
                                  'Interest Expense',
                                  'Basic EPS',
                                  'Diluted EPS'
                                ];
                              } else if (fundamentalsTab === 'balance') {
                                metricsList = [
                                  'Cash Cash Equivalents & Short-Term Investments',
                                  'Total Current Assets',
                                  'Total Assets',
                                  'Total Current Liabilities',
                                  'Total Liabilities',
                                  'Total Debt',
                                  'Net Debt',
                                  "Stockholders' Equity",
                                  'Common Stock Equity',
                                  'Retained Earnings',
                                  'Working Capital',
                                  'Invested Capital'
                                ];
                              } else if (fundamentalsTab === 'cash') {
                                metricsList = [
                                  'Operating Cash Flow',
                                  'Investing Cash Flow',
                                  'Financing Cash Flow',
                                  'Capital Expenditure',
                                  'Free Cash Flow'
                                ];
                              }

                              return metricsList.map((metric, rIdx) => (
                                <tr key={metric} className="group hover:bg-slate-50/50 dark:hover:bg-[#171717] transition-all">
                                  <td
                                    className={`p-3 text-xs font-semibold text-slate-700 dark:text-slate-300 sticky left-0 bg-white dark:bg-[#111111] group-hover:bg-slate-50 dark:group-hover:bg-[#171717] z-10 border-r border-slate-200 dark:border-[#242424] max-w-[130px] sm:max-w-[220px] truncate`}
                                    title={metric}
                                  >
                                    {metric === 'Cash Cash Equivalents & Short-Term Investments'
                                      ? 'Cash & ST Investments'
                                      : metric === 'Net Income Common Stockholders'
                                        ? 'Net Income (Common)'
                                        : metric === 'Net Income Continuous Operations'
                                          ? 'Net Income (Cont. Ops)'
                                          : metric}
                                  </td>
                                  {fundamentalsData.quarters.map((q, idx) => (
                                    <td key={q} className="p-3 text-xs font-mono font-bold text-slate-900 dark:text-white text-right whitespace-nowrap">
                                      {(fundamentalsData.qData[idx] as any)[metric] || '-'}
                                    </td>
                                  ))}
                                </tr>
                              ));
                            })()}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 4. Shareholding Pattern Section */}
              <div id="screener-shareholding" className="scroll-mt-28 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm transition-all hover:border-slate-300 dark:hover:border-[#333333] mt-6">
                <button
                  onClick={handleToggleShareholding}
                  className="w-full flex items-center justify-between text-left focus:outline-none group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="p-2 rounded-md bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] transition-colors">
                      <PieChart className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-neutral-100 transition-colors">
                        Shareholding & Institutional Ownership
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Insiders, institutional funds float concentration & stakeholder counts</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#171717] px-2 py-1 rounded-md border border-slate-200 dark:border-[#242424] hidden sm:inline-block">
                      {isShareholdingOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <div className="p-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] group-hover:bg-slate-200 dark:group-hover:bg-[#202020] transition-colors">
                      <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-neutral-400 transition-transform duration-300 ${isShareholdingOpen ? 'transform rotate-180 text-slate-900 dark:text-white' : ''}`} />
                    </div>
                  </div>
                </button>

                {isShareholdingOpen && (
                  <div className="mt-5 pt-5 border-t border-slate-200 dark:border-[#242424] animate-fadeIn">
                    <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] rounded-lg p-5 sm:p-6 w-full">
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#242424] pb-4 mb-5">
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-400">Breakdown</h4>
                      </div>
                      {!assetDetails ? (
                        <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs font-semibold text-slate-500">
                          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                          <span>Loading shareholding breakdown...</span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {[
                            {
                              value: `${((assetDetails.ownership?.insiderOwnership || 0) * 100).toFixed(2)}%`,
                              label: '% of Shares Held by All Insider',
                              desc: 'Held by officers, directors & key promoters',
                              icon: <Presentation className="h-4 w-4 text-blue-500" />
                            },
                            {
                              value: `${((assetDetails.ownership?.institutionOwnership || 0) * 100).toFixed(2)}%`,
                              label: '% of Shares Held by Institutions',
                              desc: 'Held by mutual funds, FIIs & banks',
                              icon: <Award className="h-4 w-4 text-emerald-500" />
                            },
                            {
                              value: `${((assetDetails.ownership?.institutionsFloatPercentHeld || 0) * 100).toFixed(2)}%`,
                              label: '% of Float Held by Institutions',
                              desc: 'Percentage of public float held by funds',
                              icon: <TrendingUp className="h-4 w-4 text-amber-500" />
                            },
                            {
                              value: assetDetails.ownership?.institutionsCount?.toLocaleString() || '-',
                              label: 'Number of Institutions',
                              desc: 'Total institutional investors holding shares',
                              icon: <Globe className="h-4 w-4 text-blue-500" />
                            }
                          ].map((item, idx) => (
                            <div key={idx} className="bg-white dark:bg-[#111111] hover:bg-slate-50 dark:hover:bg-[#171717] border border-slate-200 dark:border-[#242424] p-4 rounded-lg flex items-start gap-3.5 transition-all duration-200 shadow-sm">
                              <div className="p-2 rounded-md bg-slate-100 dark:bg-[#1c1c1c] shrink-0 mt-0.5">
                                {item.icon}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider leading-tight">{item.label}</span>
                                <span className="font-mono text-sm sm:text-base font-black text-slate-900 dark:text-white mt-1">{item.value}</span>
                                <span className="text-[9px] text-slate-500 dark:text-slate-400 mt-1 font-semibold leading-tight">{item.desc}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Technical & Health Analytics Widgets Section (Only for Indian stocks) */}
              {isIndian && (
                <div id="screener-trendlyne" className="scroll-mt-28 bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm transition-all hover:border-slate-300 dark:hover:border-[#333333] mt-6">
                  <button
                    onClick={handleToggleTrendlyne}
                    className="w-full flex items-center justify-between text-left focus:outline-none group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="p-2 rounded-md bg-slate-100 dark:bg-[#171717] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#242424] transition-colors">
                        <Activity className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-neutral-100 transition-colors">
                            Technical Signals & Health Checklist
                          </h3>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                          Real-time momentum oscillators, moving averages, and fundamental checklist ratings
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 bg-slate-100 dark:bg-[#171717] px-2 py-1 rounded-md border border-slate-200 dark:border-[#242424] hidden sm:inline-block">
                        {isTrendlyneOpen ? 'Collapse' : 'Expand'}
                      </span>
                      <div className="p-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] group-hover:bg-slate-200 dark:group-hover:bg-[#202020] transition-colors">
                        <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-neutral-400 transition-transform duration-300 ${isTrendlyneOpen ? 'transform rotate-180 text-slate-900 dark:text-white' : ''}`} />
                      </div>
                    </div>
                  </button>

                  {isTrendlyneOpen && (
                    <div className="mt-5 pt-5 border-t border-slate-200 dark:border-[#242424] animate-fadeIn space-y-5">
                      {/* Filter sub-buttons */}
                      <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-200 dark:border-[#242424]">
                        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#141414] p-1 rounded-lg border border-slate-200 dark:border-[#242424]">
                          {[
                            { id: 'technical', label: 'Technical Analysis' },
                            { id: 'checklist', label: 'Health Checklist' },
                          ].map((btn) => (
                            <button
                              key={btn.id}
                              onClick={() => setTrendlyneActiveWidget(btn.id as any)}
                              className={`px-3 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${trendlyneActiveWidget === btn.id
                                  ? 'bg-slate-200 text-slate-900 dark:bg-[#1C1C1C] dark:text-white border border-slate-300 dark:border-[#242424] shadow-xs'
                                  : 'text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-[#171717]'
                                }`}
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Widgets Grid */}
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                        {/* 1. Technical Widget */}
                        {(trendlyneActiveWidget === 'both' || trendlyneActiveWidget === 'technical') && (
                          <div className={`bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm flex flex-col ${trendlyneActiveWidget === 'technical' ? 'xl:col-span-2' : ''
                            }`}>
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-[#242424]">
                              <div className="flex items-center gap-2">
                                <div>
                                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                                    Technical Indicators & Scores
                                  </h4>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Moving averages, oscillators & trend strength</span>
                                </div>
                              </div>
                            </div>

                            <div className="w-full overflow-hidden flex justify-center">
                              <TrendlyneWidget
                                widgetType="technical-widget"
                                symbol={selectedStock?.symbol || 'RELIANCE'}
                                theme={effectiveTheme}
                              />
                            </div>
                          </div>
                        )}

                        {/* 2. Checklist Widget */}
                        {(trendlyneActiveWidget === 'both' || trendlyneActiveWidget === 'checklist') && (
                          <div className={`bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] rounded-lg p-4 sm:p-5 shadow-sm flex flex-col ${trendlyneActiveWidget === 'checklist' ? 'xl:col-span-2' : ''
                            }`}>
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-[#242424]">
                              <div className="flex items-center gap-2">
                                <div>
                                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                                    Checklist & Health Score
                                  </h4>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Durability, Valuation & Momentum (DVM)</span>
                                </div>
                              </div>
                            </div>

                            <div className="w-full overflow-hidden flex justify-center">
                              <TrendlyneWidget
                                widgetType="checklist-widget"
                                symbol={selectedStock?.symbol || 'RELIANCE'}
                                theme={effectiveTheme}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div> {/* Closes Right main content container */}
          </div> {/* Closes Main content wrapper with sticky left sidebar */}
        </div>
      )}
    </div>
  );
}
    