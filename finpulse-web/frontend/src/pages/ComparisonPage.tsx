import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { createChart, ColorType, type IChartApi } from "lightweight-charts";
import {
  ArrowLeftRight,
  Search,
  Loader2,
  ExternalLink,
  X,
  EyeOff,
  Download,
} from "lucide-react";
import {
  getUnifiedAssetDetails,
  getFundamentals,
  getStockSentiment,
  getTechnicals,
  getCompanyNews,
  getStockCandles,
  searchAssets,
} from "../services/marketService";

interface CandleSeriesData {
  quotes: any[];
  gmtoffsetSec: number;
}

const EMPTY_CANDLE_SERIES: CandleSeriesData = { quotes: [], gmtoffsetSec: 0 };

const COMPARE_PALETTE = {
  left: {
    dotHex: "#14B8A6",
    dotClass: "bg-teal-500",
    barClass: "bg-teal-600 dark:bg-teal-400",
    textClass: "text-teal-600 dark:text-teal-400",
    searchBorderClass:
      "border-teal-500/35 dark:border-teal-400/35 focus-within:border-teal-600 dark:focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-500/15 dark:focus-within:ring-teal-400/15",
    highlightBgClass: "bg-teal-50 dark:bg-teal-400/15",
    spreadBadgeClass:
      "bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-400/10 dark:text-teal-300 dark:border-teal-400/25",
    lineLight: "#0D9488",
    lineDark: "#2DD4BF",
    candle: {
      upColor: "#2DD4BF",
      downColor: "#0F766E",
      borderUpColor: "#2DD4BF",
      borderDownColor: "#0D9488",
      wickUpColor: "#5EEAD4",
      wickDownColor: "#14B8A6",
    },
  },
  right: {
    dotHex: "#F59E0B",
    dotClass: "bg-amber-500",
    barClass: "bg-amber-500 dark:bg-amber-400",
    textClass: "text-amber-600 dark:text-amber-400",
    searchBorderClass:
      "border-amber-500/35 dark:border-amber-400/35 focus-within:border-amber-600 dark:focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-500/15 dark:focus-within:ring-amber-400/15",
    highlightBgClass: "bg-amber-50 dark:bg-amber-400/15",
    spreadBadgeClass:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-400/10 dark:text-amber-300 dark:border-amber-400/25",
    lineLight: "#D97706",
    lineDark: "#FBBF24",
    candle: {
      upColor: "#FBBF24",
      downColor: "#B45309",
      borderUpColor: "#FBBF24",
      borderDownColor: "#D97706",
      wickUpColor: "#FCD34D",
      wickDownColor: "#F59E0B",
    },
  },
} as const;

function resolveCompareCurrencyCode(currency: string | undefined | null, symbol: string): string {
  const code = String(currency || "").toUpperCase().trim();
  if (code) return code;
  const upper = symbol.toUpperCase();
  if (upper.endsWith(".NS") || upper.endsWith(".BO")) return "INR";
  return "";
}

function getCompareCurrencySymbol(currency: string | undefined | null, symbol: string): string {
  const code = String(currency || "").toUpperCase();
  if (code === "INR") return "₹";
  if (code === "USD") return "$";
  if (code === "EUR") return "€";
  if (code === "GBP") return "£";
  if (code === "JPY") return "¥";
  const upper = symbol.toUpperCase();
  if (upper.endsWith(".NS") || upper.endsWith(".BO")) return "₹";
  return code ? `${code} ` : "$";
}

function getPriceDecimals(symbol: string, value?: number | null): number {
  const upper = symbol.toUpperCase();
  if (upper.endsWith("=X")) return 4;
  if (typeof value === "number" && Number.isFinite(value) && Math.abs(value) > 0 && Math.abs(value) < 10) {
    return 4;
  }
  return 2;
}

function buildSymbolsParam(left: string, right: string): string {
  if (!left && !right) return "";
  if (left && right) return `${left},${right}`;
  if (left) return left;
  return `,${right}`;
}

type FilterCategory = "all" | "fundamentals" | "technicals" | "sentiment";

interface LiveAssetData {
  symbol: string;
  loading: boolean;
  error: string | null;
  unified: any;
  sentiment: any;
  technicals: any;
  news: any[];
}

const fmtNum = (val: any, decimals = 2, prefix = "", suffix = ""): string => {
  if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "N/A";
  return `${prefix}${Number(val).toFixed(decimals)}${suffix}`;
};

const fmtPctFromDecimal = (val: any, decimals = 2): string => {
  if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "N/A";
  return `${(Number(val) * 100).toFixed(decimals)}%`;
};

const fmtCompact = (val: any, prefix = ""): string => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/A";
  const n = Number(val);
  if (Math.abs(n) >= 1e12) return `${prefix}${(n / 1e12).toFixed(2)}T`;
  if (Math.abs(n) >= 1e9) return `${prefix}${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e7) return `${prefix}${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e6) return `${prefix}${(n / 1e6).toFixed(2)}M`;
  return `${prefix}${n.toLocaleString()}`;
};

const fmtStr = (val: any): string => {
  if (val === null || val === undefined || val === "" || val === "Not Available") return "N/A";
  return String(val);
};

const fmtRating = (val: any): string => {
  if (val === null || val === undefined || val === "" || val === "Not Available") return "N/A";
  return String(val)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const fmtDate = (val: any): string => {
  if (!val) return "N/A";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

async function fetchAssetBundle(symbol: string): Promise<LiveAssetData> {
  const [uRes, tRes] = await Promise.allSettled([
    getUnifiedAssetDetails(symbol),
    getTechnicals(symbol),
  ]);

  const unified = uRes.status === "fulfilled" ? uRes.value : null;
  const technicals = tRes.status === "fulfilled" ? tRes.value : null;

  // Reuse sentiment & news bundled inside /api/asset-details/:symbol; only fetch separately if missing
  let sentiment = unified?.sentiment ?? null;
  let newsRaw = unified?.news;

  const fallbackCalls: Promise<void>[] = [];
  if (unified && (sentiment?.score == null || (!sentiment?.label && !sentiment?.sentiment))) {
    fallbackCalls.push(
      getStockSentiment(symbol)
        .then((res) => { sentiment = res; })
        .catch(() => {})
    );
  }
  if (unified && newsRaw === undefined) {
    fallbackCalls.push(
      getCompanyNews(symbol)
        .then((res) => { newsRaw = res; })
        .catch(() => {})
    );
  }
  if (fallbackCalls.length > 0) {
    await Promise.allSettled(fallbackCalls);
  }

  const news = Array.isArray(newsRaw) ? newsRaw : Array.isArray(newsRaw?.articles) ? newsRaw.articles : [];

  const hasLiveAsset =
    unified?.statistics?.price != null ||
    Boolean(unified?.profile?.name) ||
    Boolean(unified?.quote?.quoteType);

  const errReason = uRes.status === "rejected" ? String((uRes.reason as any)?.message || "") : "";
  const isRateLimited = errReason.includes("(429)");

  const error = !unified
    ? isRateLimited
      ? `Rate limit reached while loading ${symbol}. Please wait a moment and try again.`
      : `Unable to load live data for ${symbol}.`
    : !hasLiveAsset
    ? `No market data found for "${symbol}". Check the ticker symbol.`
    : null;

  return {
    symbol,
    loading: false,
    error,
    unified,
    sentiment,
    technicals,
    news,
  };
}

export default function ComparisonPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [hideNA, setHideNA] = useState(false);

  const symbolsParam = searchParams.get("symbols") || "";
  const [leftSymbol, rightSymbol] = useMemo(() => {
    const parts = symbolsParam.split(",").map((s) => s.trim().toUpperCase());
    return [parts[0] || "", parts.length > 1 ? parts[1] || "" : ""];
  }, [symbolsParam]);

  const [leftData, setLeftData] = useState<LiveAssetData>({
    symbol: leftSymbol,
    loading: false,
    error: null,
    unified: null,
    sentiment: null,
    technicals: null,
    news: [],
  });

  const [rightData, setRightData] = useState<LiveAssetData>({
    symbol: rightSymbol,
    loading: false,
    error: null,
    unified: null,
    sentiment: null,
    technicals: null,
    news: [],
  });

  const [leftInput, setLeftInput] = useState(leftSymbol);
  const [rightInput, setRightInput] = useState(rightSymbol);
  const [timeframe, setTimeframe] = useState<"1D" | "5D" | "1M" | "6M" | "YTD" | "1Y">("6M");
  const [chartMode, setChartMode] = useState<"overlay" | "split">("overlay");
  const [chartStyle, setChartStyle] = useState<"line" | "candles">("line");
  const [leftCandles, setLeftCandles] = useState<CandleSeriesData>(EMPTY_CANDLE_SERIES);
  const [rightCandles, setRightCandles] = useState<CandleSeriesData>(EMPTY_CANDLE_SERIES);
  const [chartsLoading, setChartsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<{ side: "left" | "right"; items: any[] }>({
    side: "left",
    items: [],
  });
  const [activeSearch, setActiveSearch] = useState<{ side: "left" | "right"; query: string } | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const leftSearchRef = useRef<HTMLDivElement>(null);
  const rightSearchRef = useRef<HTMLDivElement>(null);
  const searchReqIdRef = useRef(0);

  useEffect(() => {
    setLeftInput(leftSymbol);
    setRightInput(rightSymbol);
    setActiveSearch(null);
    setSuggestions({ side: "left", items: [] });
    setHighlightedIdx(-1);
  }, [leftSymbol, rightSymbol]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      const inLeft = leftSearchRef.current?.contains(target);
      const inRight = rightSearchRef.current?.contains(target);
      if (!inLeft && !inRight) {
        setSuggestions((prev) => (prev.items.length > 0 ? { ...prev, items: [] } : prev));
        setHighlightedIdx(-1);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!activeSearch || activeSearch.query.trim().length < 2) {
      setSuggestions((prev) => (prev.items.length > 0 ? { ...prev, items: [] } : prev));
      setHighlightedIdx(-1);
      return;
    }
    const { side, query } = activeSearch;
    const reqId = ++searchReqIdRef.current;
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchAssets(query.trim());
        if (searchReqIdRef.current !== reqId) return;
        setSuggestions({ side, items: Array.isArray(res) ? res.slice(0, 5) : [] });
        setHighlightedIdx(-1);
      } catch {
        if (searchReqIdRef.current !== reqId) return;
        setSuggestions({ side, items: [] });
        setHighlightedIdx(-1);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [activeSearch]);

  useEffect(() => {
    if (!leftSymbol) {
      setLeftData({ symbol: "", loading: false, error: null, unified: null, sentiment: null, technicals: null, news: [] });
      return;
    }
    let cancelled = false;
    setLeftData((prev) => ({ ...prev, symbol: leftSymbol, loading: true, error: null }));
    fetchAssetBundle(leftSymbol).then((res) => {
      if (!cancelled) setLeftData(res);
    });
    return () => {
      cancelled = true;
    };
  }, [leftSymbol]);

  useEffect(() => {
    if (!rightSymbol) {
      setRightData({ symbol: "", loading: false, error: null, unified: null, sentiment: null, technicals: null, news: [] });
      return;
    }
    let cancelled = false;
    setRightData((prev) => ({ ...prev, symbol: rightSymbol, loading: true, error: null }));
    fetchAssetBundle(rightSymbol).then((res) => {
      if (!cancelled) setRightData(res);
    });
    return () => {
      cancelled = true;
    };
  }, [rightSymbol]);

  const showComparisonChart = Boolean(leftSymbol || rightSymbol);
  const isDailyTimeframe = timeframe !== "1D" && timeframe !== "5D";

  useEffect(() => {
    if (!showComparisonChart) {
      setLeftCandles(EMPTY_CANDLE_SERIES);
      setRightCandles(EMPTY_CANDLE_SERIES);
      setChartsLoading(false);
      return;
    }
    let cancelled = false;
    setChartsLoading(true);
    const extract = (val: any): CandleSeriesData => {
      if (!val) return EMPTY_CANDLE_SERIES;
      const raw = Array.isArray(val)
        ? val
        : Array.isArray(val.quotes)
        ? val.quotes
        : Array.isArray(val.candles)
        ? val.candles
        : [];
      const gmtoffsetSec =
        typeof val?.meta?.gmtoffset === "number" && Number.isFinite(val.meta.gmtoffset)
          ? val.meta.gmtoffset
          : 0;
      return {
        quotes: raw.filter((c: any) => c && typeof c.close === "number" && Number.isFinite(c.close)),
        gmtoffsetSec,
      };
    };

    (async () => {
      try {
        if (leftSymbol) {
          const lVal = await getStockCandles(leftSymbol, timeframe).catch(() => null);
          if (cancelled) return;
          setLeftCandles(extract(lVal));
        } else {
          setLeftCandles(EMPTY_CANDLE_SERIES);
        }
        if (leftSymbol && rightSymbol) {
          await new Promise((r) => setTimeout(r, 250));
          if (cancelled) return;
        }
        if (rightSymbol) {
          const rVal = await getStockCandles(rightSymbol, timeframe).catch(() => null);
          if (cancelled) return;
          setRightCandles(extract(rVal));
        } else {
          setRightCandles(EMPTY_CANDLE_SERIES);
        }
      } finally {
        if (!cancelled) setChartsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [leftSymbol, rightSymbol, timeframe, showComparisonChart]);

  const handleSearchChange = (side: "left" | "right", val: string) => {
    if (side === "left") setLeftInput(val);
    else setRightInput(val);
    setHighlightedIdx(-1);
    if (val.trim().length < 2) {
      setActiveSearch(null);
      setSuggestions({ side, items: [] });
      return;
    }
    setActiveSearch({ side, query: val });
  };

  const handleSearchKeyDown = (side: "left" | "right", e: React.KeyboardEvent<HTMLInputElement>) => {
    const isSideOpen = suggestions.side === side && suggestions.items.length > 0;
    if (e.key === "Escape") {
      if (isSideOpen) {
        e.preventDefault();
        setSuggestions({ side, items: [] });
        setHighlightedIdx(-1);
      }
      return;
    }
    if (!isSideOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.items.length - 1 : prev - 1));
    } else if (e.key === "Enter" && highlightedIdx >= 0 && suggestions.items[highlightedIdx]) {
      e.preventDefault();
      applySymbol(side, suggestions.items[highlightedIdx].symbol);
    }
  };

  const [leftUsdDivisor, setLeftUsdDivisor] = useState<number | null>(1);
  const [rightUsdDivisor, setRightUsdDivisor] = useState<number | null>(1);

  const leftCurrencyCode = resolveCompareCurrencyCode(leftData.unified?.quote?.currency, leftSymbol);
  const rightCurrencyCode = resolveCompareCurrencyCode(rightData.unified?.quote?.currency, rightSymbol);

  useEffect(() => {
    if (!leftCurrencyCode || !rightCurrencyCode) {
      setLeftUsdDivisor(null);
      setRightUsdDivisor(null);
      return;
    }
    if (leftCurrencyCode === rightCurrencyCode) {
      setLeftUsdDivisor(1);
      setRightUsdDivisor(1);
      return;
    }

    let cancelled = false;
    setLeftUsdDivisor(leftCurrencyCode === "USD" ? 1 : null);
    setRightUsdDivisor(rightCurrencyCode === "USD" ? 1 : null);

    const resolveRate = async (code: string): Promise<number | null> => {
      if (code === "USD") return 1;
      try {
        const fx = await getFundamentals(`USD${code}=X`);
        return typeof fx?.price === "number" && Number.isFinite(fx.price) && fx.price > 0 ? fx.price : null;
      } catch {
        return null;
      }
    };

    Promise.all([resolveRate(leftCurrencyCode), resolveRate(rightCurrencyCode)]).then(([lRate, rRate]) => {
      if (cancelled) return;
      setLeftUsdDivisor(lRate);
      setRightUsdDivisor(rRate);
    });

    return () => {
      cancelled = true;
    };
  }, [leftCurrencyCode, rightCurrencyCode]);

  const applySymbol = (side: "left" | "right", sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setActiveSearch(null);
    setSuggestions({ side, items: [] });
    setHighlightedIdx(-1);
    const nextLeft = side === "left" ? clean : leftSymbol;
    const nextRight = side === "right" ? clean : rightSymbol;
    const joined = buildSymbolsParam(nextLeft, nextRight);
    setSearchParams(joined ? { symbols: joined } : {});
  };

  const clearSymbol = (side: "left" | "right") => {
    setActiveSearch(null);
    setSuggestions({ side, items: [] });
    setHighlightedIdx(-1);
    if (side === "left") setLeftInput("");
    else setRightInput("");
    const nextLeft = side === "left" ? "" : leftSymbol;
    const nextRight = side === "right" ? "" : rightSymbol;
    const joined = buildSymbolsParam(nextLeft, nextRight);
    setSearchParams(joined ? { symbols: joined } : {});
  };

  const swapSymbols = () => {
    if (!leftSymbol && !rightSymbol) return;
    const swapped = buildSymbolsParam(rightSymbol, leftSymbol);
    setSearchParams(swapped ? { symbols: swapped } : {});
  };

  const showCategory = (cat: FilterCategory) => filter === "all" || filter === cat;
  const isLoading = leftData.loading || rightData.loading;

  const lu = leftData.unified || {};
  const ru = rightData.unified || {};
  const lp = lu.profile || {};
  const rp = ru.profile || {};
  const lsStat = lu.statistics || {};
  const rsStat = ru.statistics || {};
  const lq = lu.quote || {};
  const rq = ru.quote || {};
  const lh = lu.financialHealth || {};
  const rh = ru.financialHealth || {};
  const la = lu.analysts || {};
  const ra = ru.analysts || {};
  const ls = leftData.sentiment || lu.sentiment || {};
  const rs = rightData.sentiment || ru.sentiment || {};
  const lt = leftData.technicals || {};
  const rt = rightData.technicals || {};
  const lo = lu.ownership || {};
  const ro = ru.ownership || {};
  const lPerf = lsStat.performance || {};
  const rPerf = rsStat.performance || {};
  const lEvents = lu.events || {};
  const rEvents = ru.events || {};

  const lCur = getCompareCurrencySymbol(lq.currency, leftSymbol);
  const rCur = getCompareCurrencySymbol(rq.currency, rightSymbol);

  const anyAssetLoaded =
    !isLoading &&
    ((Boolean(leftSymbol) && !leftData.error) || (Boolean(rightSymbol) && !rightData.error));
  const allAssetsErrored =
    !isLoading &&
    Boolean(leftSymbol || rightSymbol) &&
    (!leftSymbol || Boolean(leftData.error)) &&
    (!rightSymbol || Boolean(rightData.error));

  const profileRows: ComparisonRow[] = [
    { label: "Sector", left: fmtStr(lp.sector), right: fmtStr(rp.sector) },
    { label: "Industry", left: fmtStr(lp.industry), right: fmtStr(rp.industry) },
    { label: "Country", left: fmtStr(lp.country), right: fmtStr(rp.country) },
    { label: "Employees", left: fmtCompact(lp.employees), right: fmtCompact(rp.employees) },
  ];

  const ratiosRows: ComparisonRow[] = [
    { label: "Market Cap", left: fmtCompact(lsStat.marketCap, lCur), right: fmtCompact(rsStat.marketCap, rCur), leftRaw: lsStat.marketCap, rightRaw: rsStat.marketCap, isCurrency: true, better: "higher" },
    { label: "Enterprise Value", left: fmtCompact(lsStat.enterpriseValue, lCur), right: fmtCompact(rsStat.enterpriseValue, rCur), leftRaw: lsStat.enterpriseValue, rightRaw: rsStat.enterpriseValue, isCurrency: true },
    { label: "Forward PE", left: fmtNum(lsStat.forwardPe), right: fmtNum(rsStat.forwardPe), leftRaw: lsStat.forwardPe, rightRaw: rsStat.forwardPe, better: "lower" },
    { label: "Price to Book", left: fmtNum(lsStat.priceToBook), right: fmtNum(rsStat.priceToBook), leftRaw: lsStat.priceToBook, rightRaw: rsStat.priceToBook, better: "lower" },
    { label: "Enterprise / EBITDA", left: fmtNum(lsStat.enterpriseToEbitda), right: fmtNum(rsStat.enterpriseToEbitda), leftRaw: lsStat.enterpriseToEbitda, rightRaw: rsStat.enterpriseToEbitda, better: "lower" },
    { label: "Beta", left: fmtNum(lsStat.beta, 3), right: fmtNum(rsStat.beta, 3) },
  ];

  const financialRows: ComparisonRow[] = [
    { label: "Total Cash", left: fmtCompact(lh.cash, lCur), right: fmtCompact(rh.cash, rCur), leftRaw: lh.cash, rightRaw: rh.cash, isCurrency: true, better: "higher" },
    { label: "Total Debt", left: fmtCompact(lh.debt, lCur), right: fmtCompact(rh.debt, rCur), leftRaw: lh.debt, rightRaw: rh.debt, isCurrency: true, better: "lower" },
    { label: "Revenue", left: fmtCompact(lh.revenue, lCur), right: fmtCompact(rh.revenue, rCur), leftRaw: lh.revenue, rightRaw: rh.revenue, isCurrency: true, better: "higher" },
    { label: "EBITDA", left: fmtCompact(lh.ebitda, lCur), right: fmtCompact(rh.ebitda, rCur), leftRaw: lh.ebitda, rightRaw: rh.ebitda, isCurrency: true, better: "higher" },
    { label: "Oper. Margin", left: fmtPctFromDecimal(lh.operatingMargin), right: fmtPctFromDecimal(rh.operatingMargin), better: "higher" },
    { label: "Prof. Margin", left: fmtPctFromDecimal(lh.profitMargin), right: fmtPctFromDecimal(rh.profitMargin), better: "higher" },
  ];

  const analystsRows: ComparisonRow[] = [
    { label: "Consensus Rating", left: fmtRating(la.recommendationKey), right: fmtRating(ra.recommendationKey) },
    { label: "Mean Score (1-5)", left: fmtNum(la.recommendationMean), right: fmtNum(ra.recommendationMean), leftRaw: la.recommendationMean, rightRaw: ra.recommendationMean, better: "lower" },
    { label: "Low Target", left: fmtNum(la.targetLow, 2, lCur), right: fmtNum(ra.targetLow, 2, rCur) },
    { label: "Median Target", left: fmtNum(la.targetMedian, 2, lCur), right: fmtNum(ra.targetMedian, 2, rCur) },
    { label: "Mean Target", left: fmtNum(la.targetMeanPrice, 2, lCur), right: fmtNum(ra.targetMeanPrice, 2, rCur) },
    { label: "High Target", left: fmtNum(la.targetHigh, 2, lCur), right: fmtNum(ra.targetHigh, 2, rCur) },
    { label: "Analysts", left: fmtStr(la.numberOfAnalysts), right: fmtStr(ra.numberOfAnalysts), better: "higher" },
  ];

  const sentimentRows: ComparisonRow[] = [
    { label: "Overall Sentiment", left: fmtStr(ls.label || ls.sentiment), right: fmtStr(rs.label || rs.sentiment) },
    { label: "Sentiment Score", left: fmtNum(ls.score), right: fmtNum(rs.score), leftRaw: ls.score, rightRaw: rs.score, better: "higher" },
    { label: "Exchange", left: fmtStr(lq.exchangeName), right: fmtStr(rq.exchangeName) },
    { label: "Market State", left: fmtStr(lq.marketState), right: fmtStr(rq.marketState) },
  ];

  const ownershipRows: ComparisonRow[] = [
    { label: "Institutional Ownership", left: fmtPctFromDecimal(lo.institutionOwnership), right: fmtPctFromDecimal(ro.institutionOwnership), better: "higher" },
    { label: "Insider Ownership", left: fmtPctFromDecimal(lo.insiderOwnership), right: fmtPctFromDecimal(ro.insiderOwnership) },
    { label: "Inst. Float Held", left: fmtPctFromDecimal(lo.institutionsFloatPercentHeld), right: fmtPctFromDecimal(ro.institutionsFloatPercentHeld) },
    { label: "Institutions Count", left: fmtStr(lo.institutionsCount), right: fmtStr(ro.institutionsCount), better: "higher" },
  ];

  const levelsRows: ComparisonRow[] = [
    { label: "52-Week High", left: fmtNum(lsStat.fiftyTwoWeekHigh, 2, lCur), right: fmtNum(rsStat.fiftyTwoWeekHigh, 2, rCur) },
    { label: "52-Week Low", left: fmtNum(lsStat.fiftyTwoWeekLow, 2, lCur), right: fmtNum(rsStat.fiftyTwoWeekLow, 2, rCur) },
    { label: "RSI (14)", left: fmtRsiBadge(lt.rsi), right: fmtRsiBadge(rt.rsi) },
  ];

  const hasRangeBarsData =
    (Boolean(leftSymbol) && typeof lsStat.price === "number" && typeof lsStat.fiftyTwoWeekLow === "number" && typeof lsStat.fiftyTwoWeekHigh === "number" && lsStat.fiftyTwoWeekHigh > lsStat.fiftyTwoWeekLow) ||
    (Boolean(rightSymbol) && typeof rsStat.price === "number" && typeof rsStat.fiftyTwoWeekLow === "number" && typeof rsStat.fiftyTwoWeekHigh === "number" && rsStat.fiftyTwoWeekHigh > rsStat.fiftyTwoWeekLow);

  const performanceRows: ComparisonRow[] = [
    { label: "1 Day", left: fmtNum(lPerf["1D"], 2, "", "%"), right: fmtNum(rPerf["1D"], 2, "", "%"), better: "higher" },
    { label: "1 Week", left: fmtNum(lPerf["1W"], 2, "", "%"), right: fmtNum(rPerf["1W"], 2, "", "%"), better: "higher" },
    { label: "3 Months", left: fmtNum(lPerf["3M"], 2, "", "%"), right: fmtNum(rPerf["3M"], 2, "", "%"), better: "higher" },
    { label: "6 Months", left: fmtNum(lPerf["6M"], 2, "", "%"), right: fmtNum(rPerf["6M"], 2, "", "%"), better: "higher" },
    { label: "YTD", left: fmtNum(lPerf["YTD"], 2, "", "%"), right: fmtNum(rPerf["YTD"], 2, "", "%"), better: "higher" },
    { label: "1 Year", left: fmtNum(lPerf["1Y"], 2, "", "%"), right: fmtNum(rPerf["1Y"], 2, "", "%"), better: "higher" },
    { label: "5 Years", left: fmtNum(lPerf["5Y"], 2, "", "%"), right: fmtNum(rPerf["5Y"], 2, "", "%"), better: "higher" },
  ];

  const eventsRows: ComparisonRow[] = [
    { label: "Next Earnings Date", left: fmtDate(lEvents.earnings?.earningsDate?.[0]), right: fmtDate(rEvents.earnings?.earningsDate?.[0]) },
    { label: "Earnings Est. (Avg)", left: fmtNum(lEvents.earnings?.earningsAverage, 2, lCur), right: fmtNum(rEvents.earnings?.earningsAverage, 2, rCur) },
    { label: "Revenue Est. (Avg)", left: fmtCompact(lEvents.earnings?.revenueAverage, lCur), right: fmtCompact(rEvents.earnings?.revenueAverage, rCur) },
    { label: "Ex-Dividend Date", left: fmtDate(lEvents.exDividendDate), right: fmtDate(rEvents.exDividendDate) },
  ];

  const hasRowData = (rows: ComparisonRow[]) => rows.some((r) => r.left !== "N/A" || r.right !== "N/A");
  const isModuleVisible = (rows: ComparisonRow[], extraHasData = false) => {
    if (allAssetsErrored) return false;
    if (isLoading && !hideNA) return true;
    if (anyAssetLoaded || hideNA) return hasRowData(rows) || extraHasData;
    return true;
  };

  const showProfile = isModuleVisible(profileRows);
  const showRatios = isModuleVisible(ratiosRows);
  const showFinancials = isModuleVisible(financialRows);
  const showAnalysts = isModuleVisible(analystsRows);
  const showSentiment = isModuleVisible(sentimentRows);
  const showOwnership = isModuleVisible(ownershipRows);
  const showLevels = isModuleVisible(levelsRows, hasRangeBarsData);
  const showPerformance = isModuleVisible(performanceRows);
  const showEvents = isModuleVisible(eventsRows);
  const showNews = !allAssetsErrored;

  const visibleModulesCount = [
    showProfile,
    showRatios,
    showFinancials,
    showAnalysts,
    showSentiment,
    showOwnership,
    showLevels,
    showPerformance,
    showEvents,
    showNews,
  ].filter(Boolean).length;

  const visibleInActiveFilter =
    (showCategory("fundamentals") && (showProfile || showRatios || showFinancials || showEvents)) ||
    (showCategory("technicals") && (showAnalysts || showLevels || showPerformance)) ||
    (showCategory("sentiment") && (showSentiment || showOwnership || showNews));

  const showChartSection =
    showComparisonChart &&
    !(allAssetsErrored && !chartsLoading && leftCandles.quotes.length === 0 && rightCandles.quotes.length === 0);

  const scorecard = useMemo(() => {
    if (!leftSymbol || !rightSymbol || leftData.error || rightData.error || isLoading) return null;
    const comparableModules = [
      ...(showRatios ? ratiosRows : []),
      ...(showFinancials ? financialRows : []),
      ...(showAnalysts ? analystsRows : []),
      ...(showSentiment ? sentimentRows : []),
      ...(showOwnership ? ownershipRows : []),
      ...(showPerformance ? performanceRows : []),
    ];
    let leftWins = 0;
    let rightWins = 0;
    let comparableCount = 0;
    for (const row of comparableModules) {
      if (!row.better) continue;
      if (row.left === "N/A" || row.right === "N/A") continue;
      comparableCount++;
      const winner = evaluateComparisonWinner(row, leftSymbol, rightSymbol, leftUsdDivisor, rightUsdDivisor);
      if (winner === "left") leftWins++;
      else if (winner === "right") rightWins++;
    }
    return { leftWins, rightWins, comparableCount };
  }, [
    leftSymbol,
    rightSymbol,
    leftData.error,
    rightData.error,
    isLoading,
    showRatios,
    showFinancials,
    showAnalysts,
    showSentiment,
    showOwnership,
    showPerformance,
    ratiosRows,
    financialRows,
    analystsRows,
    sentimentRows,
    ownershipRows,
    performanceRows,
    leftUsdDivisor,
    rightUsdDivisor,
  ]);

  const handleExportCsv = () => {
    const sections: { name: string; rows: ComparisonRow[] }[] = [
      ...(showProfile ? [{ name: "Company Profile", rows: profileRows }] : []),
      ...(showRatios ? [{ name: "Key Ratios & Statistics", rows: ratiosRows }] : []),
      ...(showFinancials ? [{ name: "Financial Condition", rows: financialRows }] : []),
      ...(showAnalysts ? [{ name: "Analysts Target", rows: analystsRows }] : []),
      ...(showSentiment ? [{ name: "Sentiment", rows: sentimentRows }] : []),
      ...(showOwnership ? [{ name: "Ownership", rows: ownershipRows }] : []),
      ...(showLevels ? [{ name: "Structural Levels", rows: levelsRows }] : []),
      ...(showPerformance ? [{ name: "Performance", rows: performanceRows }] : []),
      ...(showEvents ? [{ name: "Calendar Events", rows: eventsRows }] : []),
    ];
    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const lines = [
      ["Section", "Metric", leftSymbol || "Asset 1", rightSymbol || "Asset 2"].map(escapeCsv).join(","),
    ];
    for (const sec of sections) {
      for (const r of sec.rows) {
        if (hideNA && r.left === "N/A" && r.right === "N/A") continue;
        lines.push([sec.name, r.label, r.left, r.right].map(escapeCsv).join(","));
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${[leftSymbol, rightSymbol].filter(Boolean).join("_vs_") || "comparison"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 sm:space-y-8 w-full max-w-7xl mx-auto px-1 sm:px-3 md:px-1 relative animate-fadeIn text-slate-900 dark:text-slate-100 transition-colors">
      {/* HEADER & ASSET SEARCH BAR - Harmonized with Performance Analytics */}
      <div className="flex flex-col gap-3 sm:gap-4 border-b border-slate-100 dark:border-[#242424] pb-3.5 sm:pb-4">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 sm:gap-4">
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h1 className="text-lg sm:text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white font-display">
                Asset Comparison
              </h1>
            </div>
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Head-to-head valuation ratios, financial health, consensus targets &amp; technical levels.
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 w-full lg:w-auto min-w-0">
            {(
              [
                {
                  side: "left" as const,
                  refObj: leftSearchRef,
                  value: leftInput,
                  placeholder: "Asset 1",
                  clearTitle: "Clear Asset 1",
                  dropdownAlign: "left-0",
                  palette: COMPARE_PALETTE.left,
                },
                {
                  side: "right" as const,
                  refObj: rightSearchRef,
                  value: rightInput,
                  placeholder: "Asset 2",
                  clearTitle: "Clear Asset 2",
                  dropdownAlign: "right-0 left-auto",
                  palette: COMPARE_PALETTE.right,
                },
              ] as const
            ).map((cfg, slotIdx) => (
              <React.Fragment key={cfg.side}>
                {slotIdx === 1 && (
                  <button
                    type="button"
                    onClick={swapSymbols}
                    disabled={!leftSymbol && !rightSymbol}
                    title="Swap assets"
                    className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-white dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs shrink-0 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <div ref={cfg.refObj} className="relative flex-1 lg:flex-initial min-w-0">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      applySymbol(cfg.side, cfg.value);
                    }}
                    className={`flex items-center h-9 px-2.5 sm:px-3 rounded-xl border bg-white dark:bg-[#111111] gap-1.5 sm:gap-2 transition-all shadow-2xs ${cfg.palette.searchBorderClass}`}
                  >
                    <Search className={`w-3.5 h-3.5 shrink-0 ${cfg.palette.textClass}`} />
                    <input
                      type="text"
                      value={cfg.value}
                      onChange={(e) => handleSearchChange(cfg.side, e.target.value)}
                      onKeyDown={(e) => handleSearchKeyDown(cfg.side, e)}
                      placeholder={cfg.placeholder}
                      className="bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none w-full min-w-0 sm:w-36 md:w-44"
                    />
                    {cfg.value && (
                      <button
                        type="button"
                        onClick={() => clearSymbol(cfg.side)}
                        title={cfg.clearTitle}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </form>
                  {suggestions.side === cfg.side && suggestions.items.length > 0 && (
                    <div
                      className={`absolute ${cfg.dropdownAlign} top-11 z-30 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#141414] shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-[#242424]`}
                    >
                      {suggestions.items.map((item, idx) => (
                        <button
                          key={item.symbol}
                          type="button"
                          onClick={() => applySymbol(cfg.side, item.symbol)}
                          className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                            highlightedIdx === idx
                              ? cfg.palette.highlightBgClass
                              : "hover:bg-slate-50 dark:hover:bg-white/5"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className={`block text-xs font-bold leading-tight ${cfg.palette.textClass}`}>
                              {item.symbol}
                            </span>
                            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {item.name || item.shortname}
                            </span>
                          </div>
                          {item.exchange && (
                            <span className="text-[9px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-white/5 px-1.5 py-0.5 rounded shrink-0">
                              {item.exchange}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Empty State when no stocks are selected */}
      {!leftSymbol && !rightSymbol ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-14 text-center space-y-4 sm:space-y-5 shadow-xs dark:shadow-none">
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Select two assets above to compare side by side
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Search for any two stocks, ETFs, indices, crypto, commodities, or forex pairs in the Asset 1 and Asset 2 inputs, or try a popular pair:
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1">
            {[
              { label: "RELIANCE.NS vs TCS.NS", symbols: "RELIANCE.NS,TCS.NS" },
              { label: "AAPL vs MSFT", symbols: "AAPL,MSFT" },
              { label: "Nifty 50 vs S&P 500", symbols: "^NSEI,^GSPC" },
              { label: "BTC-USD vs ETH-USD", symbols: "BTC-USD,ETH-USD" },
              { label: "Gold vs Crude Oil", symbols: "GC=F,CL=F" },
              { label: "RELIANCE.NS vs Nifty 50", symbols: "RELIANCE.NS,^NSEI" },
            ].map((preset) => (
              <button
                key={preset.symbols}
                type="button"
                onClick={() => setSearchParams({ symbols: preset.symbols })}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 hover:bg-white dark:bg-[#141414] dark:hover:bg-[#1c1c1c] text-[11px] sm:text-xs font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500/40 dark:hover:border-blue-400/40 shadow-2xs transition-all cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
      <>
      {/* Side-by-Side Live Asset Quote Strip */}
      <section aria-label="Asset quote summary" className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-4">
        {[
          { side: "left" as const, data: leftData, p: lp, s: lsStat, cur: lCur, dotColor: COMPARE_PALETTE.left.dotHex, titleClass: COMPARE_PALETTE.left.textClass, placeholder: "Select Asset 1 above" },
          { side: "right" as const, data: rightData, p: rp, s: rsStat, cur: rCur, dotColor: COMPARE_PALETTE.right.dotHex, titleClass: COMPARE_PALETTE.right.textClass, placeholder: "Select Asset 2 above to compare" },
        ].map(({ side, data, p, s, cur, dotColor, titleClass, placeholder }) => {
          if (!data.symbol) {
            return (
              <div
                key={side}
                className="rounded-xl border border-dashed border-slate-200 dark:border-[#242424] bg-white/70 dark:bg-[#111111] p-3.5 sm:p-5 flex items-center justify-center text-xs font-semibold text-slate-400 dark:text-slate-500"
              >
                {placeholder}
              </div>
            );
          }

          const priceNum = s.price != null ? Number(s.price) : null;
          const decimals = getPriceDecimals(data.symbol, priceNum);
          const change = Number(s.change ?? 0);
          const changePct = Number(s.changePercent ?? 0);
          const isPos = change >= 0;
          const displayName = p.name || data.symbol;
          const hasError = !data.loading && Boolean(data.error);
          return (
            <motion.article
              key={side}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              whileHover={{ y: -2 }}
              className={`group relative overflow-hidden rounded-xl border p-3 sm:p-5 shadow-xs dark:shadow-none hover:shadow-md transition-all duration-300 flex flex-col gap-2 ${
                hasError
                  ? "border-rose-300/80 dark:border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/[0.04]"
                  : "border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#111111] hover:border-blue-500/30 dark:hover:border-blue-400/30"
              }`}
            >
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/asset/${encodeURIComponent(data.symbol)}`)}
                      className={`text-sm sm:text-lg font-black tracking-tight ${titleClass} hover:underline text-left cursor-pointer flex items-center gap-1.5 max-w-full`}
                      title={`Open ${data.symbol} details`}
                    >
                      <span className="truncate">{displayName}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    </button>
                    {p.name && p.name !== data.symbol && (
                      <span className="block sm:hidden font-mono text-[10px] font-bold text-slate-400 dark:text-slate-500 truncate">
                        {data.symbol}
                      </span>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline">
                    {data.symbol}
                  </span>
                </div>
                <div className="flex flex-col items-end sm:flex-row sm:items-center gap-0.5 sm:gap-2 shrink-0">
                  <span className="font-mono text-sm sm:text-xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {priceNum != null ? `${cur}${priceNum.toFixed(decimals)}` : data.loading ? "..." : "Unavailable"}
                  </span>
                  {s.change != null && !hasError && (
                    <span
                      className={`px-1.5 sm:px-2 py-0.5 rounded-full font-mono text-[9px] sm:text-[11px] font-bold tabular-nums border ${
                        isPos
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                          : "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                      }`}
                    >
                      {isPos ? "+" : ""}
                      {change.toFixed(decimals)} ({isPos ? "+" : ""}
                      {changePct.toFixed(2)}%)
                    </span>
                  )}
                </div>
              </div>
              {hasError && (
                <div className="flex items-center justify-between gap-2 border-t border-rose-200/60 dark:border-rose-500/20 pt-2 text-[11px] text-rose-600 dark:text-rose-400">
                  <span className="font-medium">{data.error}</span>
                  <button
                    type="button"
                    onClick={() => clearSymbol(side)}
                    className="font-bold underline hover:no-underline shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </motion.article>
          );
        })}
      </section>

      {/* Head-to-Head Scorecard & Export Bar */}
      {!allAssetsErrored && (scorecard || Boolean(leftSymbol || rightSymbol)) && (
        <div className="rounded-xl border border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#111111] px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shadow-xs dark:shadow-none">
          {scorecard && scorecard.comparableCount > 0 ? (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Metric Lead
              </span>
              <span className={`font-mono font-bold ${COMPARE_PALETTE.left.textClass}`}>
                {leftSymbol}: {scorecard.leftWins}
              </span>
              <div className="h-1.5 w-20 sm:w-28 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden flex shrink-0">
                <div
                  className={`h-full transition-all duration-300 ${COMPARE_PALETTE.left.dotClass}`}
                  style={{
                    width: `${
                      scorecard.leftWins + scorecard.rightWins > 0
                        ? (scorecard.leftWins / (scorecard.leftWins + scorecard.rightWins)) * 100
                        : 50
                    }%`,
                  }}
                />
                <div
                  className={`h-full transition-all duration-300 ${COMPARE_PALETTE.right.dotClass}`}
                  style={{
                    width: `${
                      scorecard.leftWins + scorecard.rightWins > 0
                        ? (scorecard.rightWins / (scorecard.leftWins + scorecard.rightWins)) * 100
                        : 50
                    }%`,
                  }}
                />
              </div>
              <span className={`font-mono font-bold ${COMPARE_PALETTE.right.textClass}`}>
                {rightSymbol}: {scorecard.rightWins}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                ({scorecard.comparableCount} compared)
              </span>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isLoading ? "Scoring comparison metrics..." : "Side-by-side asset comparison workspace"}
            </span>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-[10px] sm:text-xs font-bold text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      )}

      {/* Interactive Price Comparison Charts (All Asset Classes) */}
      {showChartSection && (
      <section className="rounded-xl border border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#111111] p-3 sm:p-5 shadow-xs dark:shadow-none flex flex-col gap-3 sm:gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-b border-slate-100 dark:border-[#242424] pb-2.5 sm:pb-3">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <h2 className="text-[13px] sm:text-base font-black tracking-tight text-slate-900 dark:text-white">Price Comparison Chart</h2>
            {chartsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            <div className="grid grid-cols-6 sm:inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 dark:bg-[#141414] w-full sm:w-auto">
              {(["1D", "5D", "1M", "6M", "YTD", "1Y"] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-1.5 py-1.5 sm:px-2.5 sm:py-1 rounded-lg font-mono text-[10px] sm:text-[11px] font-black transition-all cursor-pointer text-center ${
                    timeframe === tf
                      ? "bg-blue-600 text-white shadow-xs dark:bg-blue-400/20 dark:text-blue-400"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 dark:bg-[#141414] w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setChartMode("overlay")}
                className={`px-2.5 py-1.5 sm:px-3 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
                  chartMode === "overlay"
                    ? "bg-blue-600 text-white shadow-xs dark:bg-blue-400/20 dark:text-blue-400"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Overlay (%)
              </button>
              <button
                type="button"
                onClick={() => setChartMode("split")}
                className={`px-2.5 py-1.5 sm:px-3 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
                  chartMode === "split"
                    ? "bg-blue-600 text-white shadow-xs dark:bg-blue-400/20 dark:text-blue-400"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Side-by-Side
              </button>
            </div>

            {chartMode === "overlay" && (
              <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-[#242424] bg-slate-50/80 dark:bg-[#141414] w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setChartStyle("line")}
                  className={`px-2.5 py-1.5 sm:px-2.5 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
                    chartStyle === "line"
                      ? "bg-slate-900 text-white dark:bg-white/15 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Line
                </button>
                <button
                  type="button"
                  onClick={() => setChartStyle("candles")}
                  className={`px-2.5 py-1.5 sm:px-2.5 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer text-center ${
                    chartStyle === "candles"
                      ? "bg-slate-900 text-white dark:bg-white/15 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Candles
                </button>
              </div>
            )}
          </div>
        </div>

        {chartMode === "overlay" ? (
          <CandleComparisonView
            mode="overlay"
            chartStyle={chartStyle}
            leftSym={leftSymbol}
            rightSym={rightSymbol}
            leftCandles={leftCandles}
            rightCandles={rightCandles}
            lCur={lCur}
            rCur={rCur}
            isDaily={isDailyTimeframe}
            timeframeLabel={timeframe}
            loading={chartsLoading}
          />
        ) : (
          <div className={`grid grid-cols-1 ${leftSymbol && rightSymbol ? "lg:grid-cols-2" : ""} gap-4`}>
            {leftSymbol && (
              <CandleComparisonView
                mode="single"
                chartStyle="candles"
                leftSym={leftSymbol}
                rightSym={rightSymbol}
                leftCandles={leftCandles}
                rightCandles={EMPTY_CANDLE_SERIES}
                lCur={lCur}
                rCur={rCur}
                isDaily={isDailyTimeframe}
                timeframeLabel={timeframe}
                loading={chartsLoading}
                assetSlot="left"
              />
            )}
            {rightSymbol && (
              <CandleComparisonView
                mode="single"
                chartStyle="candles"
                leftSym={rightSymbol}
                rightSym={leftSymbol}
                leftCandles={rightCandles}
                rightCandles={EMPTY_CANDLE_SERIES}
                lCur={rCur}
                rCur={lCur}
                isDaily={isDailyTimeframe}
                timeframeLabel={timeframe}
                loading={chartsLoading}
                assetSlot="right"
              />
            )}
          </div>
        )}
      </section>
      )}

      {/* Category Filter Tabs & Hide N/A Toggle */}
      {!allAssetsErrored && (
      <nav aria-label="Comparison category filter" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {(
            [
              { id: "all", label: `All Modules (${visibleModulesCount})`, shortLabel: `All (${visibleModulesCount})` },
              { id: "fundamentals", label: "Profile & Financials", shortLabel: "Financials" },
              { id: "technicals", label: "Targets, Levels & Performance", shortLabel: "Technicals" },
              { id: "sentiment", label: "Sentiment, Ownership & News", shortLabel: "Sentiment" },
            ] as { id: FilterCategory; label: string; shortLabel: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex items-center justify-center px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap min-h-[32px] sm:min-h-[36px] cursor-pointer border ${
                  active
                    ? "performance-tab-active bg-blue-600 text-white border-blue-600 shadow-sm dark:bg-blue-400/20 dark:text-blue-400 dark:border-blue-400/40"
                    : "performance-tab-inactive bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200/90 shadow-2xs dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-white dark:border-[#242424]"
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setHideNA((prev) => !prev)}
          className={`self-start sm:self-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border text-[10px] sm:text-xs font-black uppercase tracking-wider min-h-[32px] sm:min-h-[36px] transition-all shrink-0 cursor-pointer ${
            hideNA
              ? "border-blue-600/40 bg-blue-500/10 text-blue-600 dark:border-blue-400/40 dark:bg-blue-400/15 dark:text-blue-400"
              : "border-slate-200/90 dark:border-[#242424] bg-white dark:bg-white/[0.04] text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white shadow-2xs"
          }`}
        >
          <EyeOff className="w-3.5 h-3.5" />
          <span>{hideNA ? "Showing Data Only" : "Hide N/A Rows"}</span>
        </button>
      </nav>
      )}

      {/* Main Side-by-Side Comparison Grid */}
      {!allAssetsErrored && (
      <main className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5 items-stretch">
        {!visibleInActiveFilter && (
          <div className="lg:col-span-2 rounded-xl border border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No metrics in this category apply to the selected asset class.
          </div>
        )}

        {/* 1. Company Profile */}
        {showCategory("fundamentals") && showProfile && (
          <ModuleCard title="Company Profile" tag="PROFILE">
            <ComparisonTable
              colHeader="Attribute"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              hideNA={hideNA}
              rows={profileRows}
            />
          </ModuleCard>
        )}

        {/* 2. Key Ratios & Statistics */}
        {showCategory("fundamentals") && showRatios && (
          <ModuleCard title="Key Ratios & Statistics" tag="VALUATION">
            <ComparisonTable
              colHeader="Metric"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              leftFxDivisor={leftUsdDivisor}
              rightFxDivisor={rightUsdDivisor}
              rows={ratiosRows}
            />
          </ModuleCard>
        )}

        {/* 3. Financial Condition */}
        {showCategory("fundamentals") && showFinancials && (
          <ModuleCard title="Financial Condition" tag="HEALTH & CAPITAL">
            <ComparisonTable
              colHeader="Condition"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              leftFxDivisor={leftUsdDivisor}
              rightFxDivisor={rightUsdDivisor}
              rows={financialRows}
            />
          </ModuleCard>
        )}

        {/* 4. Analysts Target */}
        {showCategory("technicals") && showAnalysts && (
          <ModuleCard title="Analysts Target" tag="CONSENSUS">
            <ComparisonTable
              colHeader="Metric"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={analystsRows}
            />
          </ModuleCard>
        )}

        {/* 5. Sentiment */}
        {showCategory("sentiment") && showSentiment && (
          <ModuleCard title="Sentiment" tag="MARKET & FLOW">
            <ComparisonTable
              colHeader="Signal"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={sentimentRows}
            />
          </ModuleCard>
        )}

        {/* 6. Ownership */}
        {showCategory("sentiment") && showOwnership && (
          <ModuleCard title="Ownership" tag="SHAREHOLDING %">
            <ComparisonTable
              colHeader="Holder"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={ownershipRows}
            />
          </ModuleCard>
        )}

        {/* 7. Structural Levels */}
        {showCategory("technicals") && showLevels && (
          <ModuleCard title="Structural Levels" tag="PIVOTS & 52W">
            <ComparisonTable
              colHeader="Level"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={levelsRows}
            />
            <FiftyTwoWeekRangeBars
              items={[
                { sym: leftSymbol, price: lsStat.price, low: lsStat.fiftyTwoWeekLow, high: lsStat.fiftyTwoWeekHigh, barClass: COMPARE_PALETTE.left.barClass, textClass: COMPARE_PALETTE.left.textClass },
                { sym: rightSymbol, price: rsStat.price, low: rsStat.fiftyTwoWeekLow, high: rsStat.fiftyTwoWeekHigh, barClass: COMPARE_PALETTE.right.barClass, textClass: COMPARE_PALETTE.right.textClass },
              ]}
            />
          </ModuleCard>
        )}

        {/* 8. Performance */}
        {showCategory("technicals") && showPerformance && (
          <ModuleCard title="Performance" tag="TRAILING RETURNS">
            <ComparisonTable
              colHeader="Horizon"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={performanceRows}
            />
          </ModuleCard>
        )}

        {/* 9. Calendar Events */}
        {showCategory("fundamentals") && showEvents && (
          <ModuleCard title="Calendar Events" tag="UPCOMING CATALYSTS">
            <ComparisonTable
              colHeader="Event"
              leftSym={leftSymbol}
              rightSym={rightSymbol}
              alignRight
              hideNA={hideNA}
              rows={eventsRows}
            />
          </ModuleCard>
        )}

        {/* 10. News Feed */}
        {showCategory("sentiment") && showNews && (
          <ModuleCard title="News Feed" tag="LATEST WIRE">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {[
                { sym: leftSymbol, items: leftData.news, color: COMPARE_PALETTE.left.textClass },
                { sym: rightSymbol, items: rightData.news, color: COMPARE_PALETTE.right.textClass },
              ].filter((c) => Boolean(c.sym)).map((col) => (
                <div key={col.sym} className="flex flex-col gap-2">
                  {col.items.length === 0 ? (
                    <div className="rounded-xl border border-slate-200/80 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-2.5 sm:p-3 text-xs text-slate-500 dark:text-slate-400">
                      No recent news for {col.sym}
                    </div>
                  ) : (
                    col.items.slice(0, 2).map((item, idx) => (
                      <a
                        key={idx}
                        href={item.link || item.url || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-slate-200/80 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-2.5 sm:p-3 flex flex-col gap-1 hover:border-blue-500/40 dark:hover:border-blue-400/40 transition-colors"
                      >
                        <span className={`text-[11px] font-bold ${col.color}`}>
                          {col.sym} · {item.publisher || item.source || "Wire"}
                        </span>
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-3">
                          {item.title || item.headline}
                        </p>
                      </a>
                    ))
                  )}
                </div>
              ))}
            </div>
          </ModuleCard>
        )}
      </main>
      )}
      </>
      )}
    </div>
  );
}

function ModuleCard({
  title,
  tag,
  children,
}: {
  title: string;
  tag: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="h-full rounded-xl border border-slate-200/80 dark:border-[#242424] bg-white dark:bg-[#111111] p-3 sm:p-5 shadow-xs dark:shadow-none hover:border-blue-500/30 dark:hover:border-blue-400/30 flex flex-col gap-2.5 sm:gap-3 transition-all duration-300"
    >
      <header className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#242424] pb-2.5 sm:pb-3">
        <h2 className="text-[13px] sm:text-base font-black tracking-tight text-slate-900 dark:text-white truncate min-w-0">{title}</h2>
        <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 font-mono text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
          {tag}
        </span>
      </header>
      {children}
    </motion.section>
  );
}

function parseComparableNumber(val: string): number | null {
  if (!val || val === "N/A") return null;
  const cleaned = val.replace(/[₹$€£¥,%\s]/g, "");
  let mult = 1;
  let numStr = cleaned;
  if (cleaned.endsWith("Cr")) {
    mult = 1e7;
    numStr = cleaned.slice(0, -2);
  } else if (cleaned.endsWith("T")) {
    mult = 1e12;
    numStr = cleaned.slice(0, -1);
  } else if (cleaned.endsWith("B")) {
    mult = 1e9;
    numStr = cleaned.slice(0, -1);
  } else if (cleaned.endsWith("M")) {
    mult = 1e6;
    numStr = cleaned.slice(0, -1);
  }
  const n = Number(numStr);
  return Number.isFinite(n) ? n * mult : null;
}

interface ComparisonRow {
  label: string;
  left: string;
  right: string;
  leftRaw?: number | null;
  rightRaw?: number | null;
  isCurrency?: boolean;
  better?: "higher" | "lower";
}

function evaluateComparisonWinner(
  r: ComparisonRow,
  leftSym: string,
  rightSym: string,
  leftFxDivisor: number | null,
  rightFxDivisor: number | null
): "left" | "right" | null {
  if (!r.better || !leftSym || !rightSym) return null;
  const ln =
    typeof r.leftRaw === "number" && Number.isFinite(r.leftRaw)
      ? r.leftRaw
      : parseComparableNumber(r.left);
  const rn =
    typeof r.rightRaw === "number" && Number.isFinite(r.rightRaw)
      ? r.rightRaw
      : parseComparableNumber(r.right);

  if (ln === null || rn === null) return null;
  if (!r.isCurrency) {
    if (ln === rn) return null;
    return r.better === "higher" ? (ln > rn ? "left" : "right") : ln < rn ? "left" : "right";
  }
  if (!leftFxDivisor || !rightFxDivisor || leftFxDivisor <= 0 || rightFxDivisor <= 0) return null;
  const lUsd = ln / leftFxDivisor;
  const rUsd = rn / rightFxDivisor;
  if (lUsd === rUsd) return null;
  return r.better === "higher" ? (lUsd > rUsd ? "left" : "right") : lUsd < rUsd ? "left" : "right";
}

function fmtRsiBadge(val: any): string {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/A";
  const n = Number(val);
  const tag = n >= 70 ? "Overbought" : n <= 30 ? "Oversold" : "Neutral";
  return `${n.toFixed(1)} (${tag})`;
}

function FiftyTwoWeekRangeBars({
  items,
}: {
  items: { sym: string; price: any; low: any; high: any; barClass: string; textClass: string }[];
}) {
  const valid = items.filter(
    (it) =>
      it.sym &&
      typeof it.price === "number" &&
      typeof it.low === "number" &&
      typeof it.high === "number" &&
      it.high > it.low
  );
  if (valid.length === 0) return null;

  return (
    <div className="pt-2 border-t border-slate-100 dark:border-[#242424]/70 space-y-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        52-Week Range Position
      </div>
      {valid.map((it) => {
        const pct = Math.max(0, Math.min(100, ((it.price - it.low) / (it.high - it.low)) * 100));
        return (
          <div key={it.sym} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono">
              <span className={`font-bold truncate max-w-[130px] sm:max-w-none ${it.textClass}`}>{it.sym}</span>
              <span className="text-slate-500 dark:text-slate-400 shrink-0">{pct.toFixed(0)}% of 52W range</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full rounded-full ${it.barClass}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ComparisonTable({
  colHeader,
  leftSym,
  rightSym,
  rows,
  alignRight = false,
  hideNA = false,
  leftFxDivisor = 1,
  rightFxDivisor = 1,
}: {
  colHeader: string;
  leftSym: string;
  rightSym: string;
  alignRight?: boolean;
  hideNA?: boolean;
  leftFxDivisor?: number | null;
  rightFxDivisor?: number | null;
  rows: ComparisonRow[];
}) {
  const visibleRows = hideNA
    ? rows.filter((r) => r.left !== "N/A" || r.right !== "N/A")
    : rows;

  if (visibleRows.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
        No metrics available for this comparison.
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-[#242424] bg-transparent">
            <th className="py-1.5 sm:py-2 pr-2 text-[9px] sm:text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider sm:tracking-[0.2em]">
              {colHeader}
            </th>
            <th className={`py-1.5 sm:py-2 px-1.5 sm:px-2 text-[9px] sm:text-[10px] font-black uppercase tracking-wider sm:tracking-[0.2em] ${alignRight ? "text-right" : ""}`}>
              {leftSym ? (
                <span className={`${COMPARE_PALETTE.left.textClass} inline-block max-w-[92px] sm:max-w-none truncate align-bottom`}>{leftSym}</span>
              ) : null}
            </th>
            <th className={`py-1.5 sm:py-2 pl-1.5 sm:pl-2 text-[9px] sm:text-[10px] font-black uppercase tracking-wider sm:tracking-[0.2em] ${alignRight ? "text-right" : ""}`}>
              {rightSym ? (
                <span className={`${COMPARE_PALETTE.right.textClass} inline-block max-w-[92px] sm:max-w-none truncate align-bottom`}>{rightSym}</span>
              ) : null}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {visibleRows.map((r) => {
            const winner = evaluateComparisonWinner(r, leftSym, rightSym, leftFxDivisor, rightFxDivisor);

            return (
              <tr key={r.label} className="bg-transparent hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                <td className="py-2 sm:py-2.5 pr-2 text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-400 sm:whitespace-nowrap">
                  {r.label}
                </td>
                <td
                  className={`py-2 sm:py-2.5 px-1.5 sm:px-2 font-mono text-[11px] sm:text-[13px] font-semibold tabular-nums break-words sm:whitespace-nowrap ${
                    winner === "left"
                      ? "text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-slate-900 dark:text-slate-100"
                  } ${alignRight ? "text-right" : ""}`}
                >
                  {r.left}
                </td>
                <td
                  className={`py-2 sm:py-2.5 pl-1.5 sm:pl-2 font-mono text-[11px] sm:text-[13px] font-semibold tabular-nums break-words sm:whitespace-nowrap ${
                    winner === "right"
                      ? "text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-slate-900 dark:text-slate-100"
                  } ${alignRight ? "text-right" : ""}`}
                >
                  {r.right}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function toChartTime(raw: any): number {
  if (typeof raw === "number") return raw > 1e12 ? Math.floor(raw / 1000) : raw;
  const parsed = Date.parse(String(raw));
  return Number.isNaN(parsed) ? 0 : Math.floor(parsed / 1000);
}

function normalizeCandles(series: CandleSeriesData, isDaily: boolean) {
  const byTime = new Map<number, { time: number; open: number; high: number; low: number; close: number }>();
  for (const c of series.quotes) {
    let t = toChartTime(c.time ?? c.date ?? c.timestamp);
    if (!t) continue;
    if (isDaily) {
      // Preserve UTC-midnight bars (crypto/FX) as-is; shift market-open bars by exchange offset so all markets align by calendar day
      const adjusted = t % 86400 === 0 ? t : t + series.gmtoffsetSec;
      const d = new Date(adjusted * 1000);
      t = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000);
    }
    const close = c.close;
    if (typeof close !== "number" || !Number.isFinite(close) || close <= 0) continue;
    const open = typeof c.open === "number" && Number.isFinite(c.open) && c.open > 0 ? c.open : close;
    const high = typeof c.high === "number" && Number.isFinite(c.high) && c.high > 0 ? c.high : Math.max(open, close);
    const low = typeof c.low === "number" && Number.isFinite(c.low) && c.low > 0 ? c.low : Math.min(open, close);
    byTime.set(t, { time: t, open, high, low, close });
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

function findClosestCandleAtOrBefore(
  candles: { time: number; open: number; high: number; low: number; close: number }[],
  targetTime: number,
  maxDeltaSec: number
) {
  if (candles.length === 0) return undefined;
  let candidate: (typeof candles)[number] | undefined;
  for (let i = candles.length - 1; i >= 0; i--) {
    const c = candles[i];
    if (c.time <= targetTime) {
      if (targetTime - c.time <= maxDeltaSec) {
        candidate = c;
      }
      break;
    }
  }
  return candidate;
}

function CandleComparisonView({
  mode,
  chartStyle = "line",
  leftSym,
  rightSym,
  leftCandles,
  rightCandles,
  lCur,
  rCur,
  isDaily,
  timeframeLabel,
  loading,
  assetSlot = "left",
}: {
  mode: "overlay" | "single";
  chartStyle?: "line" | "candles";
  leftSym: string;
  rightSym: string;
  leftCandles: CandleSeriesData;
  rightCandles: CandleSeriesData;
  lCur: string;
  rCur: string;
  isDaily: boolean;
  timeframeLabel: string;
  loading: boolean;
  assetSlot?: "left" | "right";
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    left?: { price: number; pct: number };
    right?: { price: number; pct: number };
  } | null>(null);

  const lNorm = useMemo(() => normalizeCandles(leftCandles, isDaily), [leftCandles, isDaily]);
  const rNorm = useMemo(() => normalizeCandles(rightCandles, isDaily), [rightCandles, isDaily]);

  const commonStart = useMemo(() => {
    if (mode !== "overlay" || lNorm.length === 0 || rNorm.length === 0) return 0;
    const overlapStart = Math.max(lNorm[0].time, rNorm[0].time);
    const overlapEnd = Math.min(lNorm[lNorm.length - 1].time, rNorm[rNorm.length - 1].time);
    if (overlapStart > overlapEnd) return 0;
    if (!isDaily) {
      const lSpan = lNorm[lNorm.length - 1].time - lNorm[0].time;
      const rSpan = rNorm[rNorm.length - 1].time - rNorm[0].time;
      const minSpan = Math.min(lSpan, rSpan);
      if (minSpan > 0 && overlapEnd - overlapStart < minSpan * 0.5) {
        return 0;
      }
    }
    return overlapStart;
  }, [mode, lNorm, rNorm, isDaily]);

  const lAligned = useMemo(
    () => (commonStart > 0 ? lNorm.filter((c) => c.time >= commonStart) : lNorm),
    [lNorm, commonStart]
  );
  const rAligned = useMemo(
    () => (commonStart > 0 ? rNorm.filter((c) => c.time >= commonStart) : rNorm),
    [rNorm, commonStart]
  );

  const lLatest = lAligned.length > 0 ? lAligned[lAligned.length - 1] : null;
  const rLatest = rAligned.length > 0 ? rAligned[rAligned.length - 1] : null;
  const isLineOverlay = mode === "overlay" && chartStyle === "line";
  const lBase =
    lAligned.length > 0
      ? isLineOverlay
        ? lAligned[0].close || 1
        : lAligned[0].open > 0
        ? lAligned[0].open
        : lAligned[0].close || 1
      : 1;
  const rBase =
    rAligned.length > 0
      ? isLineOverlay
        ? rAligned[0].close || 1
        : rAligned[0].open > 0
        ? rAligned[0].open
        : rAligned[0].close || 1
      : 1;
  const lDecimals = getPriceDecimals(leftSym, lLatest?.close);
  const rDecimals = getPriceDecimals(rightSym, rLatest?.close);
  const hasChartData = lAligned.length > 0 || (mode === "overlay" && rAligned.length > 0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !hasChartData) return;

    const getChartHeight = (w: number) =>
      w < 500 ? (mode === "overlay" ? 230 : 190) : (mode === "overlay" ? 300 : 240);

    const isDark = document.documentElement.classList.contains("dark");
    const chart: IChartApi = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: isDark ? "#94A3B8" : "#64748B",
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: isDark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.06)" },
        horzLines: { color: isDark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.06)" },
      },
      crosshair: { mode: 1 },
      rightPriceScale: {
        borderVisible: false,
      },
      timeScale: {
        borderVisible: false,
        timeVisible: !isDaily,
        secondsVisible: false,
      },
      height: getChartHeight(el.clientWidth),
      width: el.clientWidth,
    });

    const lRawMap = new Map(lAligned.map((c) => [c.time, c]));
    const rRawMap = new Map(rAligned.map((c) => [c.time, c]));

    const primaryPalette = COMPARE_PALETTE[assetSlot];
    const plotSeries = (
      candles: typeof lAligned,
      basePrice: number,
      palette: (typeof COMPARE_PALETTE)[keyof typeof COMPARE_PALETTE]
    ) => {
      if (candles.length === 0) return;
      const pctPriceFormat = {
        type: "custom" as const,
        formatter: (p: number) => `${p >= 0 ? "+" : ""}${p.toFixed(2)}%`,
      };
      if (isLineOverlay) {
        const series = chart.addLineSeries({
          color: isDark ? palette.lineDark : palette.lineLight,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
          priceFormat: pctPriceFormat,
        });
        series.setData(
          candles.map((c) => ({
            time: c.time as any,
            value: ((c.close - basePrice) / basePrice) * 100,
          }))
        );
        return;
      }

      const series = chart.addCandlestickSeries({
        ...palette.candle,
        borderVisible: true,
        priceFormat:
          mode === "overlay"
            ? pctPriceFormat
            : { type: "price", precision: lDecimals, minMove: lDecimals === 4 ? 0.0001 : 0.01 },
      });

      const plotData =
        mode === "overlay"
          ? candles.map((c) => ({
              time: c.time as any,
              open: ((c.open - basePrice) / basePrice) * 100,
              high: ((c.high - basePrice) / basePrice) * 100,
              low: ((c.low - basePrice) / basePrice) * 100,
              close: ((c.close - basePrice) / basePrice) * 100,
            }))
          : candles.map((c) => ({ ...c, time: c.time as any }));

      series.setData(plotData);
    };

    plotSeries(lAligned, lBase, primaryPalette);
    if (mode === "overlay") {
      plotSeries(rAligned, rBase, COMPARE_PALETTE.right);
    }

    chart.timeScale().fitContent();

    const hoverMaxDelta = isDaily ? 86400 * 4 : 3600 * 12;
    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverInfo(null);
        return;
      }
      const t = Number(param.time);
      const lc = lRawMap.get(t) ?? (mode === "overlay" ? findClosestCandleAtOrBefore(lAligned, t, hoverMaxDelta) : undefined);
      const rc = rRawMap.get(t) ?? (mode === "overlay" ? findClosestCandleAtOrBefore(rAligned, t, hoverMaxDelta) : undefined);
      setHoverInfo({
        left: lc ? { price: lc.close, pct: ((lc.close - lBase) / lBase) * 100 } : undefined,
        right: rc ? { price: rc.close, pct: ((rc.close - rBase) / rBase) * 100 } : undefined,
      });
    });

    const ro = new ResizeObserver(() => {
      if (el) chart.applyOptions({ width: el.clientWidth, height: getChartHeight(el.clientWidth) });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [lAligned, rAligned, mode, isLineOverlay, lBase, rBase, lDecimals, assetSlot, isDaily, hasChartData]);

  const primaryPalette = COMPARE_PALETTE[assetSlot];
  const lShow = hoverInfo?.left ?? (lLatest ? { price: lLatest.close, pct: ((lLatest.close - lBase) / lBase) * 100 } : null);
  const rShow = hoverInfo?.right ?? (rLatest ? { price: rLatest.close, pct: ((rLatest.close - rBase) / rBase) * 100 } : null);
  const spread =
    mode === "overlay" && lLatest && rLatest
      ? ((lLatest.close - lBase) / lBase) * 100 - ((rLatest.close - rBase) / rBase) * 100
      : null;

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-2.5 sm:p-3">
      {/* Live OHLC + % + Price Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] sm:text-xs font-mono">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {leftSym && (
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${primaryPalette.dotClass}`} />
              <span className={`font-bold ${primaryPalette.textClass}`}>{leftSym}</span>
              {lShow && (
                <span className="text-slate-600 dark:text-slate-300">
                  {lCur}{lShow.price.toFixed(lDecimals)}{" "}
                  <span className={lShow.pct >= 0 ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-rose-600 dark:text-rose-400 font-bold"}>
                    ({lShow.pct >= 0 ? "+" : ""}{lShow.pct.toFixed(2)}%)
                  </span>
                </span>
              )}
            </div>
          )}

          {mode === "overlay" && rightSym && (
            <div className={`flex items-center gap-1.5 ${leftSym ? "sm:pl-2.5 sm:border-l sm:border-slate-200 sm:dark:border-slate-700" : ""}`}>
              <span className={`w-2 h-2 rounded-full ${COMPARE_PALETTE.right.dotClass}`} />
              <span className={`font-bold ${COMPARE_PALETTE.right.textClass}`}>{rightSym}</span>
              {rShow && (
                <span className="text-slate-600 dark:text-slate-300">
                  {rCur}{rShow.price.toFixed(rDecimals)}{" "}
                  <span className={rShow.pct >= 0 ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-rose-600 dark:text-rose-400 font-bold"}>
                    ({rShow.pct >= 0 ? "+" : ""}{rShow.pct.toFixed(2)}%)
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        {spread !== null && leftSym && rightSym && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              Math.abs(spread) < 0.01
                ? "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-slate-300 dark:border-white/10"
                : spread > 0
                ? COMPARE_PALETTE.left.spreadBadgeClass
                : COMPARE_PALETTE.right.spreadBadgeClass
            }`}
          >
            {Math.abs(spread) < 0.01
              ? `Tied (${timeframeLabel})`
              : `${spread > 0 ? leftSym : rightSym} +${Math.abs(spread).toFixed(2)}% (${timeframeLabel})`}
          </span>
        )}
      </div>

      {!hasChartData ? (
        <div className="h-[190px] sm:h-[240px] flex items-center justify-center text-xs text-slate-500">
          {loading
            ? "Loading chart data..."
            : `No ${chartStyle === "candles" ? "candlestick" : "price"} data available for ${timeframeLabel}`}
        </div>
      ) : (
        <div ref={containerRef} className="w-full" />
      )}
    </div>
  );
}
