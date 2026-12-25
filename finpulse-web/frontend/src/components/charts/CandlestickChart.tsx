import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle
} from "lightweight-charts";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { getAdvancedStockCandles, getFundamentals, mergeDailyMetrics, type DailyMarketMetrics } from "../../services/marketService";

import { ChartHeader } from "./ChartHeader";
import { PriceInfoBar } from "./PriceInfoBar";
import { ChartToolbar } from "./ChartToolbar";
import { LoadingChart } from "./LoadingChart";

// Technical Indicator Calculations & Icons
import {
  calculateEMA,
  calculateSMA,
  calculateVWAP,
  calculateBollingerBands,
  calculateRSI,
  calculateMACD,
  calculateStochastic,
  calculateATR,
} from "../../utils/indicators";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { DrawingToolbar } from "./drawings/DrawingToolbar";
import { DrawingPropertiesBar } from "./drawings/DrawingPropertiesBar";
import { ChartDrawingsPrimitive } from "./drawings/ChartDrawingsPrimitive";
import {
  type ChartDrawing,
  type DrawingPoint,
  type DrawingToolId,
  DEFAULT_TOOL_STYLE,
  createDrawingId,
  getChannelPriceOffset,
  getDrawingsStorageKey,
  getMedianBarStep,
  getToolRequiredPoints,
  hitTestDrawings,
  logicalToTimestamp,
  normalizeChannelControlPoint,
  parseSavedDrawings,
  screenToPoint,
  timestampToLogical,
} from "./drawings/chartDrawings";

const readStoredDrawings = (sym: string): ChartDrawing[] => {
  if (!sym || typeof localStorage === "undefined") return [];
  try {
    return parseSavedDrawings(localStorage.getItem(getDrawingsStorageKey(sym)));
  } catch {
    return [];
  }
};

const findClosestData = (data: any[] | undefined, targetTime: number): any => {
  if (!data || data.length === 0) return null;
  let closest = data[0];
  let minDiff = Math.abs(closest.time - targetTime);
  for (let i = 1; i < data.length; i++) {
    const diff = Math.abs(data[i].time - targetTime);
    if (diff < minDiff) {
      minDiff = diff;
      closest = data[i];
    }
  }
  if (minDiff <= 604800) {
    return closest;
  }
  return null;
};

interface Props {
  symbol?: string;
  timeframe?: string;
  height?: number;
  mini?: boolean;
  chartType?: "candlestick" | "line" | "area" | "multiline";
  customData?: { time: string | number; value: number }[];
  customMultiData?: { time: string | number;[key: string]: any }[];
  seriesKeys?: { key: string; color: string }[];
  onMetaLoaded?: (meta: any) => void;
  currencySymbol?: string;
  liveQuote?: any;
}

export default function CandlestickChart({
  symbol = "",
  timeframe: propTimeframe = "24H",
  height = 350,
  mini = false,
  chartType = "candlestick",
  customData,
  customMultiData,
  seriesKeys,
  onMetaLoaded,
  currencySymbol = "$",
  liveQuote,
}: Props) {
  const chartWrapperRef = useRef<HTMLDivElement>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const candleSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);

  const isMini = !!mini;
  const hasSymbol = !!symbol;
  const activeChartType = chartType || "candlestick";
  const drawingsEnabled = !isMini && hasSymbol && activeChartType === "candlestick";

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerHeight : 800
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileDrawBarOpen, setMobileDrawBarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("finpulse_mobile_draw_bar") !== "false";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("finpulse_mobile_draw_bar", String(mobileDrawBarOpen));
    } catch {
      // ignore storage failure
    }
  }, [mobileDrawBarOpen]);

  useEffect(() => {
    const onWindowResize = () => {
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
    };
    window.addEventListener("resize", onWindowResize);
    return () => window.removeEventListener("resize", onWindowResize);
  }, []);

  const isCompactViewport = viewportWidth < 640;
  const isCompactViewportRef = useRef(isCompactViewport);
  isCompactViewportRef.current = isCompactViewport;

  const effectiveHeight = useMemo(() => {
    if (!drawingsEnabled) return height;
    if (isFullscreen) {
      return Math.max(height, Math.min(760, Math.max(504, viewportHeight - 220)));
    }
    if (viewportWidth < 640) return Math.max(height, 340);
    if (viewportWidth < 1024) return Math.max(height, 452);
    return Math.max(height, 504);
  }, [drawingsEnabled, height, isFullscreen, viewportWidth, viewportHeight]);

  const effectiveHeightRef = useRef(effectiveHeight);
  effectiveHeightRef.current = effectiveHeight;

  // TradingView-style Drawing Tools state (active only on full candlestick symbol charts)
  const drawingsPrimitiveRef = useRef<ChartDrawingsPrimitive | null>(null);
  const chartInstanceIdRef = useRef<string>(createDrawingId());

  const [activeTool, setActiveTool] = useState<DrawingToolId>("cursor");
  const [drawingHistory, setDrawingHistory] = useState<{
    symbolKey: string;
    past: ChartDrawing[][];
    present: ChartDrawing[];
    future: ChartDrawing[][];
  }>(() => {
    const initSym = drawingsEnabled && symbol ? symbol.trim().toUpperCase() : "";
    return {
      symbolKey: initSym,
      past: [],
      present: initSym ? readStoredDrawings(initSym) : [],
      future: [],
    };
  });
  const drawings = drawingHistory.present;
  const canUndo = drawingHistory.past.length > 0;
  const canRedo = drawingHistory.future.length > 0;
  const [draftDrawing, setDraftDrawing] = useState<ChartDrawing | null>(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [hoveredDrawingId, setHoveredDrawingId] = useState<string | null>(null);
  const [snapPreview, setSnapPreview] = useState<DrawingPoint | null>(null);
  const [measurePair, setMeasurePair] = useState<[DrawingPoint, DrawingPoint] | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : true
  );
  const [textEditor, setTextEditor] = useState<{
    mode: "create" | "edit";
    point: DrawingPoint;
    drawingId?: string;
    screenX: number;
    screenY: number;
    value: string;
  } | null>(null);

  const [magnetEnabled, setMagnetEnabled] = useState<boolean>(() =>
    localStorage.getItem("finpulse_drawing_magnet") === "true"
  );
  const [stayInDrawingMode, setStayInDrawingMode] = useState<boolean>(() =>
    localStorage.getItem("finpulse_drawing_stay_mode") === "true"
  );
  const [allLocked, setAllLocked] = useState<boolean>(() =>
    localStorage.getItem("finpulse_drawing_locked") === "true"
  );
  const [allHidden, setAllHidden] = useState<boolean>(() =>
    localStorage.getItem("finpulse_drawing_hidden") === "true"
  );

  useEffect(() => {
    localStorage.setItem("finpulse_drawing_magnet", String(magnetEnabled));
  }, [magnetEnabled]);
  useEffect(() => {
    localStorage.setItem("finpulse_drawing_stay_mode", String(stayInDrawingMode));
  }, [stayInDrawingMode]);
  useEffect(() => {
    localStorage.setItem("finpulse_drawing_locked", String(allLocked));
  }, [allLocked]);
  useEffect(() => {
    localStorage.setItem("finpulse_drawing_hidden", String(allHidden));
  }, [allHidden]);

  // Load saved drawings cleanly when symbol changes (StrictMode-safe: symbolKey travels with present)
  useEffect(() => {
    const targetSym = drawingsEnabled && symbol ? symbol.trim().toUpperCase() : "";
    setDrawingHistory((prev) => {
      if (prev.symbolKey === targetSym) return prev;
      return {
        symbolKey: targetSym,
        past: [],
        present: targetSym ? readStoredDrawings(targetSym) : [],
        future: [],
      };
    });
    setSelectedDrawingId(null);
    setHoveredDrawingId(null);
    setDraftDrawing(null);
    setMeasurePair(null);
    setTextEditor(null);
  }, [symbol, drawingsEnabled]);

  // Persist drawings to localStorage and sync any concurrent same-symbol chart instances
  useEffect(() => {
    if (!drawingsEnabled || !symbol) return;
    const cleanSym = symbol.trim().toUpperCase();
    if (drawingHistory.symbolKey !== cleanSym) return;
    try {
      localStorage.setItem(getDrawingsStorageKey(cleanSym), JSON.stringify(drawingHistory.present));
      window.dispatchEvent(
        new CustomEvent("finpulse-drawings-sync", {
          detail: {
            symbol: cleanSym,
            present: drawingHistory.present,
            sourceId: chartInstanceIdRef.current,
          },
        })
      );
    } catch {
      // ignore storage quota failures
    }
  }, [drawingHistory.present, drawingHistory.symbolKey, symbol, drawingsEnabled]);

  // Keep open charts for the same symbol synchronized across tabs and views
  useEffect(() => {
    if (!drawingsEnabled || !symbol) return;
    const cleanSym = symbol.trim().toUpperCase();
    const storageKey = getDrawingsStorageKey(cleanSym);

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== storageKey) return;
      const incoming = parseSavedDrawings(e.newValue);
      setDrawingHistory((prev) => ({ ...prev, symbolKey: cleanSym, present: incoming }));
    };

    const handleLocalSync = (e: Event) => {
      const detail = (e as CustomEvent<{ symbol: string; present: ChartDrawing[]; sourceId: string }>).detail;
      if (!detail || detail.symbol !== cleanSym || detail.sourceId === chartInstanceIdRef.current) return;
      setDrawingHistory((prev) => {
        if (JSON.stringify(prev.present) === JSON.stringify(detail.present)) return prev;
        return { ...prev, symbolKey: cleanSym, present: detail.present };
      });
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("finpulse-drawings-sync", handleLocalSync);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("finpulse-drawings-sync", handleLocalSync);
    };
  }, [symbol, drawingsEnabled]);

  const previewDrawings = useCallback((updater: (prev: ChartDrawing[]) => ChartDrawing[]) => {
    setDrawingHistory((h) => ({ ...h, present: updater(h.present) }));
  }, []);

  const commitDrawings = useCallback((updater: (prev: ChartDrawing[]) => ChartDrawing[]) => {
    setDrawingHistory((h) => ({
      ...h,
      past: [...h.past.slice(-29), h.present],
      present: updater(h.present),
      future: [],
    }));
  }, []);

  const handleUndoDrawing = useCallback(() => {
    setDrawingHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      return {
        ...h,
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future.slice(0, 29)],
      };
    });
    setSelectedDrawingId(null);
  }, []);

  const handleRedoDrawing = useCallback(() => {
    setDrawingHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        ...h,
        past: [...h.past.slice(-29), h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
    setSelectedDrawingId(null);
  }, []);

  const handleDeleteSelectedDrawing = useCallback(() => {
    if (!selectedDrawingId) return;
    const targetId = selectedDrawingId;
    commitDrawings((prev) => prev.filter((d) => d.id !== targetId));
    setSelectedDrawingId(null);
    setHoveredDrawingId(null);
  }, [selectedDrawingId, commitDrawings]);

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) || null,
    [drawings, selectedDrawingId]
  );

  const effectiveAllLocked = useMemo(
    () => allLocked || (drawings.length > 0 && drawings.every((d) => Boolean(d.locked))),
    [allLocked, drawings]
  );

  const handleToggleLockAll = useCallback(() => {
    if (effectiveAllLocked) {
      setAllLocked(false);
      if (drawings.some((d) => d.locked)) {
        commitDrawings((prev) => prev.map((d) => (d.locked ? { ...d, locked: false } : d)));
      }
    } else {
      setAllLocked(true);
    }
  }, [effectiveAllLocked, drawings, commitDrawings]);

  // Price Lines Array Reference to clear overlays during re-renders smoothly
  const addedPriceLinesRef = useRef<any[]>([]);

  // 1. Persistent Timeframe Range and Candle Interval in LocalStorage
  const [currentTimeframe, setCurrentTimeframe] = useState<string>(() => {
    return localStorage.getItem("finpulse_chart_timeframe") || propTimeframe || "1D";
  });

  const [currentInterval, setCurrentInterval] = useState<string>(() => {
    return localStorage.getItem("finpulse_chart_interval") || "1 day";
  });

  const handleIntervalChange = (val: string) => {
    setCurrentInterval(val);
    localStorage.setItem("finpulse_chart_interval", val);

    // Map Interval to standard default Range
    let range = "1D";
    if (val === "1 min") range = "1m";
    else if (val === "5 mins") range = "5m";
    else if (val === "15 mins") range = "15m";
    else if (val === "30 mins") range = "30m";
    else if (val === "1 hour") range = "1h";
    else if (val === "4 hours") range = "4h";
    else if (val === "1 day") range = "1Y";
    else if (val === "1 week") range = "5Y";
    else if (val === "1 month" || val === "3 months") range = "MAX";

    setCurrentTimeframe(range);
    localStorage.setItem("finpulse_chart_timeframe", range);
  };

  const convertToIstTimestamp = useCallback((dateStr: string): number => {
    const utcSeconds = Math.floor(new Date(dateStr).getTime() / 1000);
    const intradayTimeframes = ["1m", "2m", "3m", "5m", "15m", "30m", "1h", "1H", "4h", "4H", "24H", "1D", "5D", "1 min", "2 mins", "3 mins", "5 mins", "15 mins", "30 mins", "1 hour", "4 hours"];
    if (intradayTimeframes.includes(currentTimeframe) || intradayTimeframes.includes(currentInterval)) {
      const istOffsetSeconds = 5.5 * 3600; // 19800 seconds (5.5 hours) for IST
      return utcSeconds + istOffsetSeconds;
    }
    return utcSeconds;
  }, [currentTimeframe, currentInterval]);

  // 2. Persistent Indicators in LocalStorage
  const [activeOverlays, setActiveOverlays] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("finpulse_active_overlays");
      return saved ? JSON.parse(saved) : ["Last Price", "Previous Close", "Day High", "Day Low"];
    } catch {
      return ["Last Price", "Previous Close", "Day High", "Day Low"];
    }
  });

  const [activePanes, setActivePanes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("finpulse_active_panes");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("finpulse_active_overlays", JSON.stringify(activeOverlays));
  }, [activeOverlays]);

  useEffect(() => {
    localStorage.setItem("finpulse_active_panes", JSON.stringify(activePanes));
  }, [activePanes]);

  // 3. Persistent Settings in LocalStorage
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("finpulse_chart_settings");
      return saved ? JSON.parse(saved) : { gridVisible: true, lineThickness: 2 };
    } catch {
      return { gridVisible: true, lineThickness: 2 };
    }
  });

  useEffect(() => {
    localStorage.setItem("finpulse_chart_settings", JSON.stringify(settings));
  }, [settings]);

  // Dynamic Settings Application on existing chart instance
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      grid: {
        vertLines: { visible: settings.gridVisible },
        horzLines: { visible: settings.gridVisible }
      }
    });
  }, [settings.gridVisible]);

  // Watch theme class changes dynamically and apply layout/grid options instantly
  useEffect(() => {
    const applyThemeOptions = () => {
      const isDark = document.documentElement.classList.contains("dark");
      setIsDarkTheme(isDark);
      const textColor = isDark ? "#94a3b8" : "#64748b";
      const gridColor = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(30, 41, 59, 0.04)";

      chartRef.current?.applyOptions({
        layout: { textColor },
        grid: {
          vertLines: { color: gridColor },
          horzLines: { color: gridColor }
        }
      });

      Object.keys(subChartsRef.current).forEach(pane => {
        subChartsRef.current[pane]?.applyOptions({
          layout: { textColor },
          grid: {
            vertLines: { color: gridColor },
            horzLines: { color: gridColor }
          }
        });
      });
    };

    // Run initial configuration sync
    applyThemeOptions();

    const observer = new MutationObserver(() => {
      applyThemeOptions();
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"]
    });

    return () => observer.disconnect();
  }, []);

  // States
  const [candles, setCandles] = useState<any[]>([]);
  const [hoveredCandle, setHoveredCandle] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [positionLinesTrigger, setPositionLinesTrigger] = useState(0);
  const [fundamentals, setFundamentals] = useState<any>(null);
  const [metrics, setMetrics] = useState<DailyMarketMetrics | null>(null);
  const [hoveredTime, setHoveredTime] = useState<number | null>(null);
  const [meta, setMeta] = useState<{
    name: string;
    exchange: string;
    price: number;
    change: number;
    changePercent: number;
    marketState: string;
    currency: string;
    performance?: any;
  }>({
    name: "Asset",
    exchange: "GLOBAL",
    price: 0,
    change: 0,
    changePercent: 0,
    marketState: "CLOSED",
    currency: "USD"
  });

  const candlesRef = useRef<any[]>([]);
  const metaRef = useRef(meta);
  useEffect(() => {
    candlesRef.current = candles;
  }, [candles]);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  useEffect(() => {
    const handleStorageChange = () => {
      setPositionLinesTrigger(prev => prev + 1);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Render active position lines (Entry, SL, TP) on the chart
  useEffect(() => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series || !symbol || loading) return;

    // Clear existing price lines first
    addedPriceLinesRef.current.forEach(line => {
      try {
        series.removePriceLine(line);
      } catch (err) {
        console.error("Failed to remove price line:", err);
      }
    });
    addedPriceLinesRef.current = [];

    // Find if we have an active position for this symbol
    try {
      const stored = localStorage.getItem('finpulse_virtual_holdings');
      if (stored) {
        const holdings = JSON.parse(stored);
        const position = holdings.find((h: any) => h.ticker.toUpperCase() === symbol.toUpperCase());
        if (position && Math.abs(position.shares) > 0.0001) {
          // 1. Entry Price Line
          const entryLine = series.createPriceLine({
            price: position.avgCost,
            color: '#3b82f6', // blue
            lineWidth: 2,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: `Entry (${position.shares < 0 ? 'Short' : 'Long'}) @ ${position.avgCost.toFixed(2)}`,
          });
          addedPriceLinesRef.current.push(entryLine);

          // 2. Stop Loss (SL) Line
          if (position.sl) {
            const slLine = series.createPriceLine({
              price: position.sl,
              color: '#ef4444', // red
              lineWidth: 2,
              lineStyle: LineStyle.Dashed,
              axisLabelVisible: true,
              title: `SL @ ${position.sl.toFixed(2)}`,
            });
            addedPriceLinesRef.current.push(slLine);
          }

          // 3. Take Profit (TP) Line
          if (position.tp) {
            const tpLine = series.createPriceLine({
              price: position.tp,
              color: '#10b981', // green
              lineWidth: 2,
              lineStyle: LineStyle.Dashed,
              axisLabelVisible: true,
              title: `TP @ ${position.tp.toFixed(2)}`,
            });
            addedPriceLinesRef.current.push(tpLine);
          }
        }
      }
    } catch (err) {
      console.error("Failed to draw position lines:", err);
    }
  }, [symbol, loading, candles, positionLinesTrigger]);



  // Ref container holding computed indicator data
  const indicatorDataRef = useRef<{
    ema20?: { time: number; value: number }[];
    ema50?: { time: number; value: number }[];
    ema200?: { time: number; value: number }[];
    sma?: { time: number; value: number }[];
    vwap?: { time: number; value: number }[];
    bb?: { time: number; middle: number; upper: number; lower: number }[];
    rsi?: { time: number; value: number }[];
    macd?: { time: number; macd: number; signal: number; histogram: number }[];
    stoch?: { time: number; k: number; d: number }[];
    atr?: { time: number; value: number }[];
  }>({});

  // Refs for indicators rendering series & sub-charts
  const overlaySeriesRef = useRef<{ [key: string]: any[] }>({});
  const subChartsRef = useRef<{ [key: string]: any }>({});
  const isSyncingCrosshairRef = useRef(false);

  const displayCandles = useMemo(() => {
    return candles;
  }, [candles]);

  const displayFundamentals = useMemo(() => {
    return fundamentals;
  }, [fundamentals]);

  const displayMetrics = useMemo(() => {
    return metrics;
  }, [metrics]);

  const indicatorData = useMemo(() => {
    if (!displayCandles || displayCandles.length === 0) return {};
    return {
      ema20: calculateEMA(displayCandles, 20),
      ema50: calculateEMA(displayCandles, 50),
      ema200: calculateEMA(displayCandles, 200),
      sma: calculateSMA(displayCandles, 20),
      vwap: calculateVWAP(displayCandles),
      bb: calculateBollingerBands(displayCandles, 20, 2),
      rsi: calculateRSI(displayCandles, 14),
      macd: calculateMACD(displayCandles),
      stoch: calculateStochastic(displayCandles),
      atr: calculateATR(displayCandles)
    };
  }, [displayCandles]);

  useEffect(() => {
    indicatorDataRef.current = indicatorData;
  }, [indicatorData]);

  const toggleOverlay = useCallback((overlay: string) => {
    setActiveOverlays(prev =>
      prev.includes(overlay) ? prev.filter(o => o !== overlay) : [...prev, overlay]
    );
  }, []);

  const togglePane = useCallback((pane: string) => {
    setActivePanes(prev =>
      prev.includes(pane) ? prev.filter(p => p !== pane) : [...prev, pane]
    );
  }, []);

  const clearAllIndicators = useCallback(() => {
    setActiveOverlays([]);
    setActivePanes([]);
  }, []);

  // Fullscreen toggle handler
  const handleToggleFullscreen = useCallback(() => {
    const wrapper = chartWrapperRef.current;
    if (!wrapper) return;

    if (!document.fullscreenElement) {
      wrapper.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch((err) => {
        console.error("Error entering fullscreen mode:", err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      });
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  // Export Screenshot handler
  const handleTakeScreenshot = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const canvas = chart.takeScreenshot();
    if (!canvas) return;

    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `${symbol || "chart"}_screenshot.png`;
    link.href = dataUrl;
    link.click();
    toast.success("Chart screenshot downloaded!");
  }, [symbol]);

  useEffect(() => {
    if (propTimeframe) {
      setCurrentTimeframe(propTimeframe);
    }
  }, [propTimeframe]);

  // Main Effect: Fetch Candle Data & Build Main Candlestick Chart
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    let active = true;

    setLoading(true);

    const isMiniLocal = !!mini;
    const activeChartTypeLocal = chartType || "candlestick";
    const isDark = document.documentElement.classList.contains("dark");
    const textColorVal = isMiniLocal ? "transparent" : (isDark ? "#94a3b8" : "#64748b");
    const gridColorVal = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(30, 41, 59, 0.04)";

    // Initialize Lightweight Chart Engine Core
    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: textColorVal,
        fontSize: isMiniLocal ? 0 : (isCompactViewportRef.current ? 10 : 11),
        fontFamily: "JetBrains Mono, Menlo, monospace",
        attributionLogo: false,
      },
      width: container.clientWidth,
      height: effectiveHeightRef.current,
      grid: {
        vertLines: { visible: !isMiniLocal && settings.gridVisible, color: gridColorVal, style: LineStyle.Solid },
        horzLines: { visible: !isMiniLocal && settings.gridVisible, color: gridColorVal, style: LineStyle.Solid },
      },
      crosshair: {
        mode: isMiniLocal ? CrosshairMode.Hidden : CrosshairMode.Normal,
        vertLine: {
          visible: !isMiniLocal,
          color: "#64748b",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "#1e293b",
        },
        horzLine: {
          visible: !isMiniLocal,
          color: "#64748b",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "#1e293b",
        },
      },
      rightPriceScale: {
        visible: !isMiniLocal,
        borderVisible: false,
        alignLabels: true,
        minimumWidth: isCompactViewportRef.current ? 48 : 64,
        scaleMargins: isMiniLocal
          ? { top: 0.1, bottom: 0.1 }
          : {
            top: 0.16,    // Keep top grid ticks & labels comfortably inside canvas
            bottom: 0.25, // Anchor price above the volume bar histogram
          },
      },
      timeScale: {
        visible: !isMiniLocal,
        borderVisible: false,
        timeVisible: !isMiniLocal,
        secondsVisible: false,
        shiftVisibleRangeOnNewBar: true,
        rightOffset: isMiniLocal ? 0 : 12,
        barSpacing: isMiniLocal ? 4 : 6,
      },
      handleScroll: isMiniLocal ? false : { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
      handleScale: isMiniLocal ? false : { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });

    chartRef.current = chart;

    let mainSeries: any = null;

    if (activeChartTypeLocal === "candlestick") {
      // Create Candlestick Panel Layout Matrix
      const candleSeries = chart.addCandlestickSeries({
        upColor: "#22c55e",
        downColor: "#ef4444",
        borderVisible: false,
        wickUpColor: "#22c55e",
        wickDownColor: "#ef4444",
      });
      candleSeriesRef.current = candleSeries;
      mainSeries = candleSeries;

      if (!isMiniLocal && symbol) {
        const primitive = new ChartDrawingsPrimitive({
          drawings: [],
          draftDrawing: null,
          selectedId: null,
          hoveredId: null,
          allLocked: false,
          allHidden: false,
          candles: candlesRef.current,
          snapPoint: null,
          measurePair: null,
          isDark,
        });
        candleSeries.attachPrimitive(primitive);
        drawingsPrimitiveRef.current = primitive;
      }

      // Create Volume Panels Histogram Layout Matrix
      const volumeSeries = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "volume-pane", // Separate coordinate workspace pane ID
      });
      volumeSeriesRef.current = volumeSeries;

      // Isolate Volume Scaling Parameters directly to the bottom 20% of window
      chart.priceScale("volume-pane").applyOptions({
        borderVisible: false,
        scaleMargins: {
          top: 0.80,
          bottom: 0,
        },
      });
    } else if (activeChartTypeLocal === "area") {
      const areaSeries = chart.addAreaSeries({
        lineColor: "#3b82f6",
        topColor: "rgba(59, 130, 246, 0.25)",
        bottomColor: "rgba(59, 130, 246, 0.01)",
        lineWidth: settings.lineThickness || 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      mainSeries = areaSeries;
    } else if (activeChartTypeLocal === "line") {
      const lineSeries = chart.addLineSeries({
        color: "#3b82f6",
        lineWidth: settings.lineThickness || 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      mainSeries = lineSeries;
    }

    // Crosshair Sync Handler
    chart.subscribeCrosshairMove((param) => {
      if (isSyncingCrosshairRef.current) return;
      isSyncingCrosshairRef.current = true;

      if (!param.seriesData || !param.seriesData.size) {
        setHoveredCandle(null);
        setHoveredTime(null);
        // Clear sub charts crosshairs
        Object.keys(subChartsRef.current).forEach(pane => {
          subChartsRef.current[pane]?.clearCrosshairPosition();
        });
        isSyncingCrosshairRef.current = false;
        return;
      }

      const time = param.time;
      setHoveredTime(time as number | null);

      if (activeChartTypeLocal === "candlestick" && candleSeriesRef.current && volumeSeriesRef.current) {
        const candle = param.seriesData.get(candleSeriesRef.current);
        const volData: any = param.seriesData.get(volumeSeriesRef.current);

        if (candle) {
          setHoveredCandle({
            ...candle,
            volume: volData ? volData.value : undefined
          });
        }
      } else if (customMultiData) {
        const hoveredPoint = customMultiData.find(d => d.time === time);
        if (hoveredPoint) {
          setHoveredCandle(hoveredPoint);
        } else {
          setHoveredCandle(null);
        }
      } else if (mainSeries) {
        const data = param.seriesData.get(mainSeries);
        if (data) {
          setHoveredCandle({
            close: (data as any).value ?? (data as any).close,
            open: (data as any).open ?? (data as any).value,
            high: (data as any).high ?? (data as any).value,
            low: (data as any).low ?? (data as any).value,
            volume: 0,
          });
        }
      }

      // Sync sub charts crosshair
      Object.keys(subChartsRef.current).forEach(pane => {
        const subChart = subChartsRef.current[pane];
        if (!subChart) return;

        if (time) {
          let price = 0;
          if (pane === "RSI" && indicatorDataRef.current.rsi) {
            price = indicatorDataRef.current.rsi.find(d => d.time === time)?.value ?? 50;
          } else if (pane === "MACD" && indicatorDataRef.current.macd) {
            price = indicatorDataRef.current.macd.find(d => d.time === time)?.macd ?? 0;
          } else if (pane === "Stochastic" && indicatorDataRef.current.stoch) {
            price = indicatorDataRef.current.stoch.find(d => d.time === time)?.k ?? 50;
          } else if (pane === "ATR" && indicatorDataRef.current.atr) {
            price = indicatorDataRef.current.atr.find(d => d.time === time)?.value ?? 0;
          }
          subChart.setCrosshairPosition(price, time, null as any);
        } else {
          subChart.clearCrosshairPosition();
        }
      });

      isSyncingCrosshairRef.current = false;
    });

    // 4. Save Zoom Range (logical range) persistent in LocalStorage
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (!range || !symbol || isMini) return;
      localStorage.setItem(`finpulse_zoom_${symbol}_${currentTimeframe}`, JSON.stringify(range));
    });

    const handleDoubleClickReset = () => {
      if (!active) return;
      chart.timeScale().fitContent();
    };
    container.addEventListener("dblclick", handleDoubleClickReset);

    async function loadData() {
      // 1. Handle custom single series rendering
      if (customData) {
        if (!active) return;
        if (mainSeries) {
          mainSeries.setData(customData as any);
        }
        chart.timeScale().fitContent();
        setLoading(false);
        return;
      }

      // 2. Handle custom multiline comparison rendering
      if (customMultiData && seriesKeys) {
        if (!active) return;
        seriesKeys.forEach(sKey => {
          const lineSeries = chart.addLineSeries({
            color: sKey.color,
            lineWidth: settings.lineThickness || 2,
            priceLineVisible: false,
            lastValueVisible: false,
          });
          const seriesData = customMultiData.map(d => ({
            time: d.time,
            value: Number(d[sKey.key])
          }));
          lineSeries.setData(seriesData as any);
        });
        chart.timeScale().fitContent();
        setLoading(false);
        return;
      }

      // 3. Fallback/Standard Candle Loader from APIs
      if (!symbol) {
        if (active) setLoading(false);
        return;
      }

      try {
        const [data, fundamentalsResponse] = await Promise.all([
          getAdvancedStockCandles(symbol, currentInterval),
          getFundamentals(symbol).catch(() => null)
        ]);

        if (!active) return;

        if (!data?.quotes || !Array.isArray(data.quotes)) {
          console.error("No valid chart candle payload available:", data);
          setLoading(false);
          return;
        }

        // Structural translation mapping parameters 
        const mappedCandles = data.quotes
          .filter((q: any) => q && q.date && q.open != null && q.high != null && q.low != null && q.close != null)
          .map((q: any) => ({
            time: convertToIstTimestamp(q.date),
            open: Number(q.open),
            high: Number(q.high),
            low: Number(q.low),
            close: Number(q.close),
            volume: q.volume ? Number(q.volume) : 0
          }));

        if (!mappedCandles.length) {
          setLoading(false);
          return;
        }

        if (fundamentalsResponse) {
          setFundamentals(fundamentalsResponse);
        }

        const newMeta = {
          name: fundamentalsResponse?.name || (meta?.name || "Asset"),
          exchange: fundamentalsResponse?.marketState ? "GLOBAL" : "INDEX",
          price: fundamentalsResponse?.price || (mappedCandles[mappedCandles.length - 1]?.close || 0),
          change: fundamentalsResponse?.change || 0,
          changePercent: fundamentalsResponse?.changePercent || 0,
          marketState: fundamentalsResponse?.marketState || "CLOSED",
          currency: fundamentalsResponse?.currency || "USD",
          performance: fundamentalsResponse?.performance || null
        };
        setMeta(newMeta);
        if (onMetaLoaded) {
          onMetaLoaded(newMeta);
        }

        // Set candles data
        if (candleSeriesRef.current) {
          candleSeriesRef.current.setData(mappedCandles);
        }
        setCandles(mappedCandles);

        // Generate green/red volume bars coloring properties dynamically
        if (volumeSeriesRef.current) {
          const volumeBars = mappedCandles.map((c: any) => ({
            time: c.time,
            value: c.volume,
            color: c.close >= c.open ? "rgba(34, 197, 94, 0.45)" : "rgba(239, 68, 68, 0.45)"
          }));
          volumeSeriesRef.current.setData(volumeBars);
        }

        // Apply global market indicator structures
        if (fundamentalsResponse && candleSeriesRef.current) {
          const computedMetrics = mergeDailyMetrics(mappedCandles, fundamentalsResponse);
          setMetrics(computedMetrics);
        }

        // Re-apply Persistent Zoom logical range if saved in LocalStorage
        const savedZoomRange = localStorage.getItem(`finpulse_zoom_${symbol}_${currentTimeframe}`);
        if (savedZoomRange && !isMini) {
          try {
            chart.timeScale().setVisibleLogicalRange(JSON.parse(savedZoomRange));
          } catch {
            chart.timeScale().fitContent();
          }
        } else {
          chart.timeScale().fitContent();
        }
      } catch (error) {
        console.error("Fatal exception during rendering execution pipeline:", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    let lastWidth = container.clientWidth;
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries.length || !active) return;
      const newWidth = entries[0].contentRect.width;
      if (Math.abs(newWidth - lastWidth) > 3) {
        chart.resize(newWidth, effectiveHeightRef.current);
        lastWidth = newWidth;
      }
    });
    resizeObserver.observe(container);

    return () => {
      active = false;
      container.removeEventListener("dblclick", handleDoubleClickReset);
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      drawingsPrimitiveRef.current = null;
    };
  }, [symbol, currentTimeframe, currentInterval, customData, customMultiData, seriesKeys, mini, chartType, settings.lineThickness]);

  // Dynamically resize chart & adjust axis typography across breakpoints without re-creating chart
  useEffect(() => {
    const chart = chartRef.current;
    const container = chartContainerRef.current;
    if (!chart || !container) return;
    chart.resize(container.clientWidth, effectiveHeight);
  }, [effectiveHeight]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isMini) return;
    chart.applyOptions({
      layout: { fontSize: isCompactViewport ? 10 : 11 },
      rightPriceScale: { minimumWidth: isCompactViewport ? 48 : 64 },
    });
  }, [isCompactViewport, isMini]);

  // Real-time live ticking simulator (just like TradingView)
  useEffect(() => {
    if (loading || !candles.length || !candleSeriesRef.current) return;

    const isMarketOpen = meta.marketState?.toUpperCase() === "REGULAR" || meta.marketState?.toUpperCase() === "OPEN";
    if (!isMarketOpen) return;

    const interval = setInterval(() => {
      const currentCandles = candlesRef.current;
      if (!currentCandles.length) return;

      const changePercent = (Math.random() - 0.5) * 0.0004; // small fluctuation
      const next = [...currentCandles];
      const lastIndex = next.length - 1;
      const lastCandle = { ...next[lastIndex] };

      const oldClose = lastCandle.close;
      const newClose = Number((oldClose * (1 + changePercent)).toFixed(2));

      lastCandle.close = newClose;
      if (newClose > lastCandle.high) lastCandle.high = newClose;
      if (newClose < lastCandle.low) lastCandle.low = newClose;

      if (candleSeriesRef.current) {
        candleSeriesRef.current.update(lastCandle);
      }

      next[lastIndex] = lastCandle;
      candlesRef.current = next;
      setCandles(next);

      const prevMeta = metaRef.current;
      const delta = newClose - (prevMeta.price || oldClose);
      const newPrice = newClose;
      const newChange = prevMeta.change + delta;
      const basePrice = newPrice - newChange;
      const newChangePercent = basePrice !== 0 ? (newChange / basePrice) * 100 : 0;

      const updatedMeta = {
        ...prevMeta,
        price: newPrice,
        change: newChange,
        changePercent: newChangePercent
      };
      metaRef.current = updatedMeta;
      setMeta(updatedMeta);

      if (onMetaLoaded) {
        onMetaLoaded(updatedMeta);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [loading, candles.length, onMetaLoaded, meta.marketState]);

  // Real-time polling to fetch actual updated quotes
  useEffect(() => {
    if (loading || !symbol || !candles.length || liveQuote) return;

    const interval = setInterval(async () => {
      if (document.hidden) return;
      try {
        const fundamentalsResponse = await getFundamentals(symbol);
        if (fundamentalsResponse) {
          setFundamentals(fundamentalsResponse);

          const prevMeta = metaRef.current;
          const newPrice = fundamentalsResponse.price || prevMeta.price;
          const updatedMeta = {
            ...prevMeta,
            name: fundamentalsResponse.name || prevMeta.name,
            price: newPrice,
            change: fundamentalsResponse.change !== undefined ? fundamentalsResponse.change : prevMeta.change,
            changePercent: fundamentalsResponse.changePercent !== undefined ? fundamentalsResponse.changePercent : prevMeta.changePercent,
            marketState: fundamentalsResponse.marketState || prevMeta.marketState,
            currency: fundamentalsResponse.currency || prevMeta.currency,
            performance: fundamentalsResponse.performance || prevMeta.performance
          };
          metaRef.current = updatedMeta;
          setMeta(updatedMeta);

          if (onMetaLoaded) {
            onMetaLoaded(updatedMeta);
          }

          setCandles(prev => {
            if (!prev.length) return prev;
            const next = [...prev];
            const lastIndex = next.length - 1;
            const lastCandle = { ...next[lastIndex] };
            
            lastCandle.close = fundamentalsResponse.price;
            if (fundamentalsResponse.price > lastCandle.high) lastCandle.high = fundamentalsResponse.price;
            if (fundamentalsResponse.price < lastCandle.low) lastCandle.low = fundamentalsResponse.price;

            if (candleSeriesRef.current) {
              candleSeriesRef.current.update(lastCandle);
            }
            next[lastIndex] = lastCandle;
            return next;
          });

          if (candleSeriesRef.current) {
            const computedMetrics = mergeDailyMetrics(candles, fundamentalsResponse);
            setMetrics(computedMetrics);
          }
        }
      } catch (err) {
        console.error("Failed to poll fundamentals in chart:", err);
      }
    }, 10000); // Poll every 10 seconds

    return () => clearInterval(interval);
  }, [loading, symbol, candles.length, onMetaLoaded]);

  // Listen to parent's liveQuote updates to update meta and candles (eliminates duplicate polling)
  useEffect(() => {
    if (!liveQuote || !candles.length) return;

    let updatedMeta: any = null;
    setMeta(prevMeta => {
      const newPrice = liveQuote.price || prevMeta.price;
      updatedMeta = {
        ...prevMeta,
        price: newPrice,
        change: liveQuote.change !== undefined ? liveQuote.change : prevMeta.change,
        changePercent: liveQuote.changePercent !== undefined ? liveQuote.changePercent : prevMeta.changePercent,
        marketState: liveQuote.marketState || prevMeta.marketState,
        currency: liveQuote.currency || prevMeta.currency
      };
      return updatedMeta;
    });

    if (onMetaLoaded && updatedMeta) {
      onMetaLoaded(updatedMeta);
    }

    setCandles(prev => {
      if (!prev.length) return prev;
      const next = [...prev];
      const lastIndex = next.length - 1;
      const lastCandle = { ...next[lastIndex] };
      
      lastCandle.close = liveQuote.price;
      if (liveQuote.price > lastCandle.high) lastCandle.high = liveQuote.price;
      if (liveQuote.price < lastCandle.low) lastCandle.low = liveQuote.price;

      if (candleSeriesRef.current) {
        candleSeriesRef.current.update(lastCandle);
      }
      next[lastIndex] = lastCandle;
      return next;
    });

    if (candleSeriesRef.current && fundamentals) {
      const computedMetrics = mergeDailyMetrics(candles, {
        ...fundamentals,
        price: liveQuote.price,
        change: liveQuote.change,
        changePercent: liveQuote.changePercent,
        marketState: liveQuote.marketState
      });
      setMetrics(computedMetrics);
    }
  }, [liveQuote, candles.length, onMetaLoaded, fundamentals]);

  // Effect: Render main chart overlay indicators (EMA, SMA, VWAP, Bollinger Bands) & Comparison line
  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !displayCandles.length) return;

    if (candleSeries) {
      candleSeries.setData(displayCandles);
    }

    // Remove existing price lines
    addedPriceLinesRef.current.forEach(line => {
      try {
        if (candleSeries) {
          candleSeries.removePriceLine(line);
        }
      } catch (e) {
        console.error("Failed to remove price line", e);
      }
    });
    addedPriceLinesRef.current = [];

    // Remove existing overlay lines
    Object.keys(overlaySeriesRef.current).forEach(key => {
      overlaySeriesRef.current[key].forEach(series => {
        try {
          chart.removeSeries(series);
        } catch (e) {
          console.error("Failed to remove series", e);
        }
      });
      delete overlaySeriesRef.current[key];
    });

    const addLineOverlay = (key: string, lineData: { time: number; value: number }[], color: string, style?: any) => {
      if (!lineData.length) return;
      const lineSeries = chart.addLineSeries({
        color,
        lineWidth: settings.lineThickness || 2,
        lineStyle: style ?? LineStyle.Solid,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      lineSeries.setData(lineData as any);
      overlaySeriesRef.current[key] = [lineSeries];
    };

    // Draw indicators overlays if standard candle chart
    if (candleSeries) {
      if (activeOverlays.includes("EMA 20") && indicatorDataRef.current.ema20) {
        addLineOverlay("EMA 20", indicatorDataRef.current.ema20, "#3b82f6");
      }
      if (activeOverlays.includes("EMA 50") && indicatorDataRef.current.ema50) {
        addLineOverlay("EMA 50", indicatorDataRef.current.ema50, "#10b981");
      }
      if (activeOverlays.includes("EMA 200") && indicatorDataRef.current.ema200) {
        addLineOverlay("EMA 200", indicatorDataRef.current.ema200, "#f43f5e");
      }
      if (activeOverlays.includes("SMA") && indicatorDataRef.current.sma) {
        addLineOverlay("SMA", indicatorDataRef.current.sma, "#a855f7");
      }
      if (activeOverlays.includes("VWAP") && indicatorDataRef.current.vwap) {
        addLineOverlay("VWAP", indicatorDataRef.current.vwap, "#eab308");
      }
      if (activeOverlays.includes("Bollinger Bands") && indicatorDataRef.current.bb) {
        const bbData = indicatorDataRef.current.bb;
        const basisData = bbData.map(d => ({ time: d.time, value: d.middle }));
        const upperData = bbData.map(d => ({ time: d.time, value: d.upper }));
        const lowerData = bbData.map(d => ({ time: d.time, value: d.lower }));

        const basisSeries = chart.addLineSeries({
          color: "#f97316",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        const upperSeries = chart.addLineSeries({
          color: "#fdba74",
          lineWidth: settings.lineThickness || 2,
          lineStyle: LineStyle.Solid,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        const lowerSeries = chart.addLineSeries({
          color: "#fdba74",
          lineWidth: settings.lineThickness || 2,
          lineStyle: LineStyle.Solid,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        basisSeries.setData(basisData);
        upperSeries.setData(upperData);
        lowerSeries.setData(lowerData);

        overlaySeriesRef.current["Bollinger Bands"] = [basisSeries, upperSeries, lowerSeries];
      }
    }



    // 6. Render price lines conditionally
    if (candleSeries && displayMetrics) {
      const appendTrackingLine = (price: number, color: string, style: any, title: string) => {
        if (!price) return;
        const line = candleSeries.createPriceLine({
          price,
          color,
          lineWidth: 1,
          lineStyle: style,
          axisLabelVisible: true,
          title,
        });
        addedPriceLinesRef.current.push(line);
      };

      const currentPriceVal = displayFundamentals?.price || displayMetrics.currentPrice;
      const prevCloseVal = displayMetrics.previousClose;
      const dayHighVal = displayMetrics.dayHigh;
      const dayLowVal = displayMetrics.dayLow;

      if (activeOverlays.includes("Last Price")) {
        appendTrackingLine(currentPriceVal, "#3b82f6", LineStyle.Solid, isCompactViewport ? "" : "LAST");
      }
      if (activeOverlays.includes("Previous Close")) {
        appendTrackingLine(prevCloseVal, "#64748b", LineStyle.Dashed, isCompactViewport ? "PREV" : "PREV CLOSE");
      }
      if (activeOverlays.includes("Day High")) {
        appendTrackingLine(dayHighVal, "#22c55e", LineStyle.Dotted, isCompactViewport ? "HIGH" : "DAY HIGH");
      }
      if (activeOverlays.includes("Day Low")) {
        appendTrackingLine(dayLowVal, "#ef4444", LineStyle.Dotted, isCompactViewport ? "LOW" : "DAY LOW");
      }
    }

    // 7. Render volume bars
    if (volumeSeriesRef.current && displayCandles.length > 0) {
      const volumeBars = displayCandles.map((c: any) => ({
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? "rgba(34, 197, 94, 0.45)" : "rgba(239, 68, 68, 0.45)"
      }));
      volumeSeriesRef.current.setData(volumeBars);
    }
  }, [activeOverlays, displayCandles, loading, settings.lineThickness, displayMetrics, displayFundamentals, isCompactViewport]);

  // Effect: Render separate sub-panes (RSI, MACD, Stochastic, ATR)
  useEffect(() => {
    if (loading || !candles.length) return;

    // Destroy existing sub-charts
    Object.keys(subChartsRef.current).forEach(key => {
      try {
        subChartsRef.current[key].remove();
      } catch (e) {
        console.error("Error removing sub-chart", e);
      }
      delete subChartsRef.current[key];
    });

    const mainChart = chartRef.current;
    if (!mainChart) return;

    const panesToDraw = [...activePanes];

    panesToDraw.forEach(pane => {
      const containerId = `pane-container-${pane}`;
      const containerEl = document.getElementById(containerId);
      if (!containerEl) return;

      const isDark = document.documentElement.classList.contains("dark");
      const textColorVal = isDark ? "#94a3b8" : "#64748b";
      const gridColorVal = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(30, 41, 59, 0.04)";

      // Clear any previous chart canvases or orphaned elements from this container
      containerEl.innerHTML = "";

      // Create sub-chart pane
      const paneChart = createChart(containerEl, {
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: textColorVal,
          fontSize: 10,
          fontFamily: "JetBrains Mono, Menlo, monospace",
          attributionLogo: false,
        },
        width: containerEl.clientWidth,
        height: 120,
        grid: {
          vertLines: { visible: settings.gridVisible, color: gridColorVal, style: LineStyle.Solid },
          horzLines: { visible: settings.gridVisible, color: gridColorVal, style: LineStyle.Solid },
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: {
            color: "#64748b",
            width: 1,
            style: LineStyle.Dashed,
            labelBackgroundColor: "#1e293b",
          },
          horzLine: {
            color: "#64748b",
            width: 1,
            style: LineStyle.Dashed,
            labelBackgroundColor: "#1e293b",
          },
        },
        rightPriceScale: {
          borderVisible: false,
          alignLabels: true,
          scaleMargins: {
            top: 0.15,
            bottom: 0.15,
          },
        },
        timeScale: {
          visible: false,
        },
        handleScroll: isMini ? false : { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
        handleScale: isMini ? false : { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      });

      subChartsRef.current[pane] = paneChart;

      // Render respective series
      if (pane === "RSI" && indicatorDataRef.current.rsi) {
        const rsiSeries = paneChart.addLineSeries({
          color: "#8b5cf6",
          lineWidth: settings.lineThickness || 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        rsiSeries.setData(indicatorDataRef.current.rsi as any);

        // Standard OB/OS levels
        rsiSeries.createPriceLine({
          price: 70,
          color: "rgba(239, 68, 68, 0.3)",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
        });
        rsiSeries.createPriceLine({
          price: 30,
          color: "rgba(34, 197, 94, 0.3)",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
        });
      } else if (pane === "MACD" && indicatorDataRef.current.macd) {
        const macdData = indicatorDataRef.current.macd;

        const macdLineSeries = paneChart.addLineSeries({
          color: "#3b82f6",
          lineWidth: settings.lineThickness || 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        macdLineSeries.setData(macdData.map(d => ({ time: d.time, value: d.macd })) as any);

        const signalLineSeries = paneChart.addLineSeries({
          color: "#ea580c",
          lineWidth: settings.lineThickness || 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        signalLineSeries.setData(macdData.map(d => ({ time: d.time, value: d.signal })) as any);

        const histSeries = paneChart.addHistogramSeries({
          priceFormat: { type: "volume" },
          priceScaleId: "macd-hist",
        });

        paneChart.priceScale("macd-hist").applyOptions({
          borderVisible: false,
          scaleMargins: { top: 0.2, bottom: 0.2 },
        });

        histSeries.setData(macdData.map(d => ({
          time: d.time,
          value: d.histogram,
          color: d.histogram >= 0 ? "rgba(34, 197, 94, 0.4)" : "rgba(239, 68, 68, 0.4)"
        })) as any);
      } else if (pane === "Stochastic" && indicatorDataRef.current.stoch) {
        const stochData = indicatorDataRef.current.stoch;

        const kSeries = paneChart.addLineSeries({
          color: "#3b82f6",
          lineWidth: settings.lineThickness || 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        kSeries.setData(stochData.map(d => ({ time: d.time, value: d.k })) as any);

        const dSeries = paneChart.addLineSeries({
          color: "#ea580c",
          lineWidth: settings.lineThickness || 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        dSeries.setData(stochData.map(d => ({ time: d.time, value: d.d })) as any);

        kSeries.createPriceLine({
          price: 80,
          color: "rgba(239, 68, 68, 0.3)",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
        });
        kSeries.createPriceLine({
          price: 20,
          color: "rgba(34, 197, 94, 0.3)",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
        });
      } else if (pane === "ATR" && indicatorDataRef.current.atr) {
        const atrSeries = paneChart.addLineSeries({
          color: "#ec4899",
          lineWidth: settings.lineThickness || 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        atrSeries.setData(indicatorDataRef.current.atr as any);
      }

      // Time scale syncing
      const mainTimeScale = mainChart.timeScale();
      const paneTimeScale = paneChart.timeScale();

      const currentRange = mainTimeScale.getVisibleLogicalRange();
      if (currentRange) {
        paneTimeScale.setVisibleLogicalRange(currentRange);
      }

      let isSyncing = false;

      const mainListener = (range: any) => {
        if (isSyncing || !range) return;
        isSyncing = true;
        paneTimeScale.setVisibleLogicalRange(range);
        isSyncing = false;
      };

      const paneListener = (range: any) => {
        if (isSyncing || !range) return;
        isSyncing = true;
        mainTimeScale.setVisibleLogicalRange(range);
        isSyncing = false;
      };

      mainTimeScale.subscribeVisibleLogicalRangeChange(mainListener);
      paneTimeScale.subscribeVisibleLogicalRangeChange(paneListener);

      // Bidirectional Crosshair Syncing
      paneChart.subscribeCrosshairMove((param) => {
        if (isSyncingCrosshairRef.current) return;
        isSyncingCrosshairRef.current = true;

        const time = param.time;
        setHoveredTime(time as number | null);

        if (time) {
          const mainCandle = findClosestData(candles, time as number);
          if (mainCandle && candleSeriesRef.current) {
            mainChart.setCrosshairPosition(mainCandle.close, time, candleSeriesRef.current);
            setHoveredCandle(mainCandle);
          }
        } else {
          mainChart.clearCrosshairPosition();
          setHoveredCandle(null);
        }

        // Sync other sub-charts
        Object.keys(subChartsRef.current).forEach(otherPane => {
          if (otherPane === pane) return;
          const otherChart = subChartsRef.current[otherPane];
          if (!otherChart) return;

          if (time) {
            let otherPrice = 0;
            if (otherPane === "RSI" && indicatorDataRef.current.rsi) {
              otherPrice = indicatorDataRef.current.rsi.find(d => d.time === time)?.value ?? 50;
            } else if (otherPane === "MACD" && indicatorDataRef.current.macd) {
              otherPrice = indicatorDataRef.current.macd.find(d => d.time === time)?.macd ?? 0;
            } else if (otherPane === "Stochastic" && indicatorDataRef.current.stoch) {
              otherPrice = indicatorDataRef.current.stoch.find(d => d.time === time)?.k ?? 50;
            } else if (otherPane === "ATR" && indicatorDataRef.current.atr) {
              otherPrice = indicatorDataRef.current.atr.find(d => d.time === time)?.value ?? 0;
            }
            otherChart.setCrosshairPosition(otherPrice, time, null as any);
          } else {
            otherChart.clearCrosshairPosition();
          }
        });

        isSyncingCrosshairRef.current = false;
      });

      (paneChart as any)._cleanupSync = () => {
        mainTimeScale.unsubscribeVisibleLogicalRangeChange(mainListener);
        paneTimeScale.unsubscribeVisibleLogicalRangeChange(paneListener);
      };
    });

    let lastSubWidth = chartContainerRef.current?.clientWidth || 0;
    const resizeObserver = new ResizeObserver(() => {
      const container = chartContainerRef.current;
      if (!container) return;
      const newWidth = container.clientWidth;
      if (Math.abs(newWidth - lastSubWidth) > 3) {
        Object.keys(subChartsRef.current).forEach(paneKey => {
          const paneChart = subChartsRef.current[paneKey];
          if (paneChart) {
            paneChart.applyOptions({ width: newWidth });
          }
        });
        lastSubWidth = newWidth;
      }
    });

    if (chartContainerRef.current) {
      resizeObserver.observe(chartContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      Object.keys(subChartsRef.current).forEach(paneKey => {
        const paneChart = subChartsRef.current[paneKey];
        if (paneChart) {
          if ((paneChart as any)._cleanupSync) {
            (paneChart as any)._cleanupSync();
          }
          paneChart.remove();
        }
      });
      subChartsRef.current = {};
    };
  }, [activePanes, candles, loading, settings.gridVisible, settings.lineThickness]);

  const isTouchUI = viewportWidth < 768;

  // Sync drawings state into Lightweight Charts primitive
  useEffect(() => {
    if (!drawingsEnabled || !drawingsPrimitiveRef.current) return;
    drawingsPrimitiveRef.current.setState({
      drawings,
      draftDrawing,
      selectedId: selectedDrawingId,
      hoveredId: hoveredDrawingId,
      allLocked,
      allHidden,
      candles,
      snapPoint: snapPreview,
      measurePair,
      isDark: isDarkTheme,
      isTouchUI,
    });
  }, [
    drawingsEnabled,
    drawings,
    draftDrawing,
    selectedDrawingId,
    hoveredDrawingId,
    allLocked,
    allHidden,
    candles,
    snapPreview,
    measurePair,
    isDarkTheme,
    isTouchUI,
    loading,
  ]);

  // Persistent refs for zero-churn pointer interaction (never drop active drags mid-gesture)
  const activeToolRef = useRef<DrawingToolId>(activeTool);
  const drawingsRef = useRef<ChartDrawing[]>(drawings);
  const draftDrawingRef = useRef<ChartDrawing | null>(draftDrawing);
  const hoveredDrawingIdRef = useRef<string | null>(hoveredDrawingId);
  const selectedDrawingIdRef = useRef<string | null>(selectedDrawingId);
  const magnetEnabledRef = useRef<boolean>(magnetEnabled);
  const stayInDrawingModeRef = useRef<boolean>(stayInDrawingMode);
  const allLockedRef = useRef<boolean>(allLocked);
  const allHiddenRef = useRef<boolean>(allHidden);

  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
  useEffect(() => { drawingsRef.current = drawings; }, [drawings]);
  useEffect(() => { draftDrawingRef.current = draftDrawing; }, [draftDrawing]);
  useEffect(() => { hoveredDrawingIdRef.current = hoveredDrawingId; }, [hoveredDrawingId]);
  useEffect(() => { selectedDrawingIdRef.current = selectedDrawingId; }, [selectedDrawingId]);
  useEffect(() => { magnetEnabledRef.current = magnetEnabled; }, [magnetEnabled]);
  useEffect(() => { stayInDrawingModeRef.current = stayInDrawingMode; }, [stayInDrawingMode]);
  useEffect(() => { allLockedRef.current = allLocked; }, [allLocked]);
  useEffect(() => { allHiddenRef.current = allHidden; }, [allHidden]);

  // Interactive Drawing Pointer & Keyboard Controller (binds once per drawingsEnabled session)
  useEffect(() => {
    if (!drawingsEnabled) return;
    const container = chartContainerRef.current;
    if (!container) return;

    type DragState =
      | { kind: "none" }
      | {
          kind: "move-handle";
          drawingId: string;
          handleIndex: number;
          initialPoints: DrawingPoint[];
          initialChannelOffset?: number;
        }
      | {
          kind: "move-body";
          drawingId: string;
          startPoint: DrawingPoint;
          startLogical: number;
          downScreen: { x: number; y: number };
          isTouch: boolean;
          movedPastThreshold: boolean;
          initialPoints: DrawingPoint[];
          initialLogicals: number[];
        }
      | {
          kind: "touch-place-single";
          tool: "hline" | "longPos" | "shortPos";
        }
      | {
          kind: "touch-place-text";
          point: DrawingPoint;
          screenX: number;
          screenY: number;
        }
      | {
          kind: "touch-aim-p1";
          downScreen: { x: number; y: number };
        }
      | {
          kind: "draft-two-or-three";
          downScreen: { x: number; y: number };
        }
      | {
          kind: "touch-place-next";
          downScreen: { x: number; y: number };
        }
      | {
          kind: "ruler-drag" | "ruler-click-wait";
          startPoint: DrawingPoint;
          downScreen: { x: number; y: number };
          touchWaitCommit?: boolean;
        };

    let drag: DragState = { kind: "none" };
    let activePointerId: number | null = null;

    const buildPositionPoints = (
      posTool: "longPos" | "shortPos",
      entryPoint: DrawingPoint
    ): DrawingPoint[] => {
      const candlesArr = candlesRef.current;
      const step = getMedianBarStep(candlesArr);
      const curLogical = timestampToLogical(entryPoint.time, candlesArr) ?? candlesArr.length - 1;
      const visRange = chartRef.current?.timeScale().getVisibleLogicalRange();
      const visibleBars = visRange ? Math.max(10, visRange.to - visRange.from) : 60;
      const barWidth = Math.max(4, Math.min(20, Math.round(visibleBars * 0.16)));
      const endTime = logicalToTimestamp(curLogical + barWidth, candlesArr) ?? entryPoint.time + step * barWidth;

      const paneH = chartRef.current?.paneSize().height || 340;
      const topP = candleSeriesRef.current?.coordinateToPrice(0);
      const botP = candleSeriesRef.current?.coordinateToPrice(paneH);
      const visibleSpan =
        topP !== null && botP !== null && Number.isFinite(topP) && Number.isFinite(botP)
          ? Math.abs(topP - botP)
          : 0;
      const tpStep = visibleSpan > 0 ? visibleSpan * 0.18 : entryPoint.price * 0.04;
      const slStep = visibleSpan > 0 ? visibleSpan * 0.09 : entryPoint.price * 0.02;

      const targetPrice = posTool === "longPos" ? entryPoint.price + tpStep : entryPoint.price - tpStep;
      const stopPrice =
        posTool === "longPos" ? Math.max(0.000001, entryPoint.price - slStep) : entryPoint.price + slStep;

      return [
        entryPoint,
        { time: endTime, price: targetPrice },
        { time: endTime, price: stopPrice },
      ];
    };

    const getStyleForTool = (tool: ChartDrawing["tool"]) => {
      const defaults = DEFAULT_TOOL_STYLE[tool] || {};
      return {
        color: defaults.color || "#3b82f6",
        lineWidth: defaults.lineWidth ?? 1.5,
        lineStyle: defaults.lineStyle || ("solid" as const),
        fillOpacity: defaults.fillOpacity,
      };
    };

    const finishOrStay = (placedId?: string) => {
      if (!stayInDrawingModeRef.current) {
        setActiveTool("cursor");
        if (placedId) setSelectedDrawingId(placedId);
      }
      setSnapPreview(null);
    };

    const beginPointerCapture = (pointerId: number) => {
      container.style.touchAction = "none";
      chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
      try {
        container.setPointerCapture(pointerId);
        activePointerId = pointerId;
      } catch {
        // ignore pointer capture error
      }
    };

    const restoreChartControls = () => {
      container.style.touchAction = "";
      if (activePointerId !== null) {
        try {
          if (container.hasPointerCapture(activePointerId)) {
            container.releasePointerCapture(activePointerId);
          }
        } catch {
          // ignore release error
        }
        activePointerId = null;
      }
      chartRef.current?.applyOptions({
        handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
        handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      });
    };

    const resolveAtClient = (clientX: number, clientY: number, allowSnap = true) => {
      const chart = chartRef.current;
      const series = candleSeriesRef.current;
      if (!chart || !series || !candlesRef.current.length) return null;
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const pane = chart.paneSize();
      if (x < 0 || y < 0 || x > pane.width || y > pane.height) return null;
      const mapped = screenToPoint(
        x,
        y,
        candlesRef.current,
        chart.timeScale(),
        series,
        allowSnap && magnetEnabledRef.current
      );
      if (!mapped) return null;
      return { x, y, pane, point: mapped.point, snapped: Boolean(mapped.snappedCandleTime) };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const chart = chartRef.current;
      const series = candleSeriesRef.current;
      if (!chart || !series || !candlesRef.current.length) return;

      chartWrapperRef.current?.focus({ preventScroll: true });

      const resolved = resolveAtClient(e.clientX, e.clientY, true);
      if (!resolved) return;
      const { x, y, pane, point, snapped } = resolved;
      const isTouch = e.pointerType === "touch";
      setSnapPreview(snapped ? point : null);

      const curTool = activeToolRef.current;
      const curDrawings = drawingsRef.current;

      if (curTool === "cursor") {
        if (!allHiddenRef.current) {
          const hit = hitTestDrawings(
            x,
            y,
            curDrawings,
            candlesRef.current,
            chart.timeScale(),
            series,
            pane.width,
            pane.height,
            isTouch
          );
          if (hit) {
            const target = curDrawings.find((d) => d.id === hit.drawingId);
            const wasAlreadySelected = selectedDrawingIdRef.current === hit.drawingId;
            setSelectedDrawingId(hit.drawingId);
            setMeasurePair(null);
            // On touch, first tap selects unselected bodies without hijacking chart pan; handles & selected shapes drag immediately
            if (isTouch && hit.handleIndex === null && !wasAlreadySelected) {
              return;
            }
            if (target && !allLockedRef.current && !target.locked) {
              e.stopPropagation();
              e.preventDefault();
              beginPointerCapture(e.pointerId);
              if (hit.handleIndex !== null) {
                const initialChannelOffset =
                  target.tool === "channel" && target.points.length >= 3
                    ? getChannelPriceOffset(target.points[0], target.points[1], target.points[2], candlesRef.current)
                    : undefined;
                drag = {
                  kind: "move-handle",
                  drawingId: hit.drawingId,
                  handleIndex: hit.handleIndex,
                  initialPoints: target.points.map((p) => ({ ...p })),
                  initialChannelOffset,
                };
              } else {
                const startLogical = timestampToLogical(point.time, candlesRef.current) ?? 0;
                drag = {
                  kind: "move-body",
                  drawingId: hit.drawingId,
                  startPoint: point,
                  startLogical,
                  downScreen: { x, y },
                  isTouch,
                  movedPastThreshold: false,
                  initialPoints: target.points.map((p) => ({ ...p })),
                  initialLogicals: target.points.map(
                    (p) => timestampToLogical(p.time, candlesRef.current) ?? startLogical
                  ),
                };
              }
              return;
            }
          }
        }
        setSelectedDrawingId(null);
        setMeasurePair(null);
        return;
      }

      // Active drawing / measure / zoom tool
      e.stopPropagation();
      e.preventDefault();
      setSelectedDrawingId(null);

      if (curTool === "ruler") {
        if (drag.kind === "ruler-click-wait") {
          if (isTouch) {
            setMeasurePair([drag.startPoint, point]);
            drag = { kind: "ruler-drag", startPoint: drag.startPoint, downScreen: { x, y }, touchWaitCommit: true };
            beginPointerCapture(e.pointerId);
            return;
          }
          setMeasurePair([drag.startPoint, point]);
          drag = { kind: "none" };
          restoreChartControls();
          return;
        }
        setMeasurePair([point, point]);
        drag = { kind: "ruler-drag", startPoint: point, downScreen: { x, y } };
        beginPointerCapture(e.pointerId);
        return;
      }

      if (curTool === "text") {
        if (isTouch) {
          drag = {
            kind: "touch-place-text",
            point,
            screenX: Math.min(x, Math.max(20, pane.width - 210)),
            screenY: Math.max(14, y - 42),
          };
          beginPointerCapture(e.pointerId);
          return;
        }
        setTextEditor({
          mode: "create",
          point,
          screenX: Math.min(x, Math.max(20, pane.width - 210)),
          screenY: Math.max(14, y - 42),
          value: "",
        });
        return;
      }

      if (curTool === "longPos" || curTool === "shortPos") {
        const pts = buildPositionPoints(curTool, point);
        if (isTouch) {
          const previewDraft: ChartDrawing = {
            id: "draft",
            tool: curTool,
            points: pts,
            style: getStyleForTool(curTool),
          };
          draftDrawingRef.current = previewDraft;
          setDraftDrawing(previewDraft);
          drag = { kind: "touch-place-single", tool: curTool };
          beginPointerCapture(e.pointerId);
          return;
        }
        const created: ChartDrawing = {
          id: createDrawingId(),
          tool: curTool,
          points: pts,
          style: getStyleForTool(curTool),
        };
        commitDrawings((prev) => [...prev, created]);
        finishOrStay(created.id);
        return;
      }

      const required = getToolRequiredPoints(curTool);
      if (required === 1) {
        if (isTouch && curTool === "hline") {
          const previewDraft: ChartDrawing = {
            id: "draft",
            tool: "hline",
            points: [point],
            style: getStyleForTool("hline"),
          };
          draftDrawingRef.current = previewDraft;
          setDraftDrawing(previewDraft);
          drag = { kind: "touch-place-single", tool: "hline" };
          beginPointerCapture(e.pointerId);
          return;
        }
        const created: ChartDrawing = {
          id: createDrawingId(),
          tool: curTool as ChartDrawing["tool"],
          points: [point],
          style: getStyleForTool(curTool as ChartDrawing["tool"]),
        };
        commitDrawings((prev) => [...prev, created]);
        finishOrStay(created.id);
        return;
      }

      // 2-point or 3-point tool placement
      const curDraft = draftDrawingRef.current;
      if (!curDraft) {
        const nextDraft: ChartDrawing = {
          id: "draft",
          tool: curTool as ChartDrawing["tool"],
          points: [point, point],
          style: getStyleForTool(curTool as ChartDrawing["tool"]),
        };
        draftDrawingRef.current = nextDraft;
        setDraftDrawing(nextDraft);
        drag = isTouch
          ? { kind: "touch-aim-p1", downScreen: { x, y } }
          : { kind: "draft-two-or-three", downScreen: { x, y } };
        beginPointerCapture(e.pointerId);
      } else if (isTouch) {
        // On touch, allow sliding/aiming Point 2 or Point 3 until finger lifts (onPointerUp)
        const pts = [...curDraft.points];
        if (curDraft.tool === "channel" && pts.length === 3) {
          pts[2] = normalizeChannelControlPoint(pts[0], pts[1], point, candlesRef.current);
        } else {
          pts[pts.length - 1] = point;
        }
        const updatedDraft = { ...curDraft, points: pts };
        draftDrawingRef.current = updatedDraft;
        setDraftDrawing(updatedDraft);
        drag = { kind: "touch-place-next", downScreen: { x, y } };
        beginPointerCapture(e.pointerId);
      } else if (required === 3 && curDraft.points.length < 3) {
        const thirdInit =
          curDraft.tool === "channel"
            ? normalizeChannelControlPoint(curDraft.points[0], point, point, candlesRef.current, 0)
            : point;
        const nextDraft: ChartDrawing = {
          ...curDraft,
          points: [curDraft.points[0], point, thirdInit],
        };
        draftDrawingRef.current = nextDraft;
        setDraftDrawing(nextDraft);
      } else {
        const thirdFinal =
          required === 3 && curDraft.tool === "channel"
            ? normalizeChannelControlPoint(curDraft.points[0], curDraft.points[1], point, candlesRef.current)
            : point;
        const finalPoints =
          required === 3
            ? [curDraft.points[0], curDraft.points[1], thirdFinal]
            : [curDraft.points[0], point];
        const created: ChartDrawing = {
          id: createDrawingId(),
          tool: curDraft.tool,
          points: finalPoints,
          style: curDraft.style,
        };
        draftDrawingRef.current = null;
        setDraftDrawing(null);
        commitDrawings((prev) => [...prev, created]);
        finishOrStay(created.id);
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (activeToolRef.current !== "cursor" || allHiddenRef.current) return;
      const chart = chartRef.current;
      const series = candleSeriesRef.current;
      if (!chart || !series || !candlesRef.current.length) return;
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const pane = chart.paneSize();
      const curDrawings = drawingsRef.current;
      const hit = hitTestDrawings(x, y, curDrawings, candlesRef.current, chart.timeScale(), series, pane.width, pane.height);
      if (!hit) return;
      const target = curDrawings.find((d) => d.id === hit.drawingId);
      if (target && target.tool === "text" && !allLockedRef.current && !target.locked) {
        e.stopImmediatePropagation();
        setTextEditor({
          mode: "edit",
          point: target.points[0],
          drawingId: target.id,
          screenX: Math.min(x, Math.max(20, pane.width - 210)),
          screenY: Math.max(14, y - 42),
          value: target.text || "",
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const chart = chartRef.current;
      const series = candleSeriesRef.current;
      if (!chart || !series || !candlesRef.current.length) return;

      const resolved = resolveAtClient(e.clientX, e.clientY, true);

      if (drag.kind === "move-handle" && resolved) {
        const { drawingId, handleIndex, initialPoints, initialChannelOffset } = drag;
        previewDrawings((prev) =>
          prev.map((d) => {
            if (d.id !== drawingId) return d;
            if (d.tool === "channel" && initialPoints.length >= 3) {
              const nextPts = initialPoints.map((p) => ({ ...p }));
              if (handleIndex === 0 || handleIndex === 1) {
                nextPts[handleIndex] = resolved.point;
                nextPts[2] = normalizeChannelControlPoint(
                  nextPts[0],
                  nextPts[1],
                  nextPts[2],
                  candlesRef.current,
                  initialChannelOffset
                );
              } else if (handleIndex === 2) {
                nextPts[2] = normalizeChannelControlPoint(
                  nextPts[0],
                  nextPts[1],
                  resolved.point,
                  candlesRef.current
                );
              }
              return { ...d, points: nextPts };
            }
            if ((d.tool === "longPos" || d.tool === "shortPos") && initialPoints.length >= 3) {
              const nextPts = initialPoints.map((p) => ({ ...p }));
              nextPts[handleIndex] = resolved.point;
              const isLong = d.tool === "longPos";
              const minEps = Math.max(Math.abs(nextPts[0].price) * 0.0005, 1e-6);
              if (handleIndex === 0) {
                if (isLong) {
                  nextPts[1] = { ...nextPts[1], price: Math.max(nextPts[1].price, nextPts[0].price + minEps) };
                  nextPts[2] = { ...nextPts[2], price: Math.min(nextPts[2].price, nextPts[0].price - minEps) };
                } else {
                  nextPts[1] = { ...nextPts[1], price: Math.min(nextPts[1].price, nextPts[0].price - minEps) };
                  nextPts[2] = { ...nextPts[2], price: Math.max(nextPts[2].price, nextPts[0].price + minEps) };
                }
              } else {
                const syncedTime = resolved.point.time;
                nextPts[1] = { ...nextPts[1], time: syncedTime };
                nextPts[2] = { ...nextPts[2], time: syncedTime };
                if (handleIndex === 1) {
                  nextPts[1].price = isLong
                    ? Math.max(resolved.point.price, nextPts[0].price + minEps)
                    : Math.min(resolved.point.price, nextPts[0].price - minEps);
                } else {
                  nextPts[2].price = isLong
                    ? Math.min(resolved.point.price, nextPts[0].price - minEps)
                    : Math.max(resolved.point.price, nextPts[0].price + minEps);
                }
              }
              return { ...d, points: nextPts };
            }
            const nextPts = initialPoints.map((p, idx) => (idx === handleIndex ? resolved.point : p));
            return { ...d, points: nextPts };
          })
        );
        return;
      }

      if (drag.kind === "move-body" && resolved) {
        if (!drag.movedPastThreshold) {
          const threshold = drag.isTouch ? 6 : 2;
          if (Math.hypot(resolved.x - drag.downScreen.x, resolved.y - drag.downScreen.y) < threshold) {
            return;
          }
          drag.movedPastThreshold = true;
        }
        const curLogical = timestampToLogical(resolved.point.time, candlesRef.current) ?? drag.startLogical;
        const dLogical = curLogical - drag.startLogical;
        const dPrice = resolved.point.price - drag.startPoint.price;
        const { drawingId, initialPoints, initialLogicals } = drag;
        previewDrawings((prev) =>
          prev.map((d) => {
            if (d.id !== drawingId) return d;
            const nextPts = initialPoints.map((p, idx) => {
              const nextTime = logicalToTimestamp(initialLogicals[idx] + dLogical, candlesRef.current) ?? p.time;
              return { time: nextTime, price: p.price + dPrice };
            });
            return { ...d, points: nextPts };
          })
        );
        return;
      }

      if (drag.kind === "touch-place-single" && resolved && draftDrawingRef.current) {
        const pts =
          drag.tool === "hline"
            ? [resolved.point]
            : buildPositionPoints(drag.tool, resolved.point);
        const nextDraft = { ...draftDrawingRef.current, points: pts };
        draftDrawingRef.current = nextDraft;
        setDraftDrawing(nextDraft);
        setSnapPreview(resolved.snapped ? resolved.point : null);
        return;
      }

      if (drag.kind === "touch-place-text" && resolved) {
        drag.point = resolved.point;
        drag.screenX = Math.min(resolved.x, Math.max(20, resolved.pane.width - 210));
        drag.screenY = Math.max(14, resolved.y - 42);
        setSnapPreview(resolved.snapped ? resolved.point : null);
        return;
      }

      if (drag.kind === "touch-aim-p1" && resolved && draftDrawingRef.current) {
        const dist = Math.hypot(resolved.x - drag.downScreen.x, resolved.y - drag.downScreen.y);
        if (dist >= 24) {
          // User dragged continuously: lock Point 1 and switch to dragging Point 2
          const prev = draftDrawingRef.current;
          const nextDraft = { ...prev, points: [prev.points[0], resolved.point] };
          draftDrawingRef.current = nextDraft;
          setDraftDrawing(nextDraft);
          drag = { kind: "draft-two-or-three", downScreen: drag.downScreen };
        } else {
          // Fine-tune Point 1 smoothly under fingertip
          const nextDraft = { ...draftDrawingRef.current, points: [resolved.point, resolved.point] };
          draftDrawingRef.current = nextDraft;
          setDraftDrawing(nextDraft);
        }
        setSnapPreview(resolved.snapped ? resolved.point : null);
        return;
      }

      if ((drag.kind === "ruler-drag" || drag.kind === "ruler-click-wait") && resolved) {
        setMeasurePair([drag.startPoint, resolved.point]);
        return;
      }

      if (draftDrawingRef.current && resolved) {
        const prev = draftDrawingRef.current;
        const pts = [...prev.points];
        if (prev.tool === "channel" && pts.length === 3) {
          pts[2] = normalizeChannelControlPoint(pts[0], pts[1], resolved.point, candlesRef.current);
        } else {
          pts[pts.length - 1] = resolved.point;
        }
        const nextDraft = { ...prev, points: pts };
        draftDrawingRef.current = nextDraft;
        setDraftDrawing(nextDraft);
        setSnapPreview(resolved.snapped ? resolved.point : null);
        return;
      }

      if (activeToolRef.current !== "cursor") {
        setSnapPreview(resolved?.snapped ? resolved.point : null);
        container.style.cursor = resolved ? "crosshair" : "default";
        return;
      }

      // Hover hit-testing in cursor mode
      if (!resolved || allHiddenRef.current) {
        if (hoveredDrawingIdRef.current !== null) setHoveredDrawingId(null);
        container.style.cursor = "crosshair";
        return;
      }

      const hit = hitTestDrawings(
        resolved.x,
        resolved.y,
        drawingsRef.current,
        candlesRef.current,
        chart.timeScale(),
        series,
        resolved.pane.width,
        resolved.pane.height
      );
      const nextHover = hit?.drawingId || null;
      if (nextHover !== hoveredDrawingIdRef.current) {
        setHoveredDrawingId(nextHover);
      }
      const hoverTarget = hit ? drawingsRef.current.find((d) => d.id === hit.drawingId) : null;
      const hoverLocked = Boolean(hoverTarget && (allLockedRef.current || hoverTarget.locked));
      container.style.cursor = hit
        ? hoverLocked
          ? "pointer"
          : hit.handleIndex !== null
          ? "pointer"
          : "grab"
        : "crosshair";
    };

    const onPointerUp = (e: PointerEvent) => {
      if (drag.kind === "move-handle" || drag.kind === "move-body") {
        const snapshot = drag.initialPoints;
        const targetId = drag.drawingId;
        drag = { kind: "none" };
        restoreChartControls();
        const latest = drawingsRef.current.find((d) => d.id === targetId);
        const changed =
          latest &&
          latest.points.some(
            (pt, idx) =>
              !snapshot[idx] ||
              pt.time !== snapshot[idx].time ||
              pt.price !== snapshot[idx].price
          );
        if (changed) {
          setDrawingHistory((h) => ({
            ...h,
            past: [
              ...h.past.slice(-29),
              h.present.map((d) => (d.id === targetId ? { ...d, points: snapshot } : d)),
            ],
            present: h.present,
            future: [],
          }));
        }
        return;
      }

      if (drag.kind === "touch-place-single" && draftDrawingRef.current) {
        const curDraft = draftDrawingRef.current;
        const created: ChartDrawing = {
          id: createDrawingId(),
          tool: curDraft.tool,
          points: curDraft.points,
          style: curDraft.style,
        };
        draftDrawingRef.current = null;
        setDraftDrawing(null);
        drag = { kind: "none" };
        restoreChartControls();
        commitDrawings((prev) => [...prev, created]);
        finishOrStay(created.id);
        return;
      }

      if (drag.kind === "touch-place-text") {
        const { point: finalPt, screenX, screenY } = drag;
        drag = { kind: "none" };
        restoreChartControls();
        setSnapPreview(null);
        setTextEditor({
          mode: "create",
          point: finalPt,
          screenX,
          screenY,
          value: "",
        });
        return;
      }

      if (drag.kind === "touch-aim-p1") {
        // Point 1 placed cleanly on tap release; keep draft active awaiting Tap 2
        drag = { kind: "none" };
        restoreChartControls();
        setSnapPreview(null);
        return;
      }

      if (drag.kind === "touch-place-next" && draftDrawingRef.current) {
        drag = { kind: "none" };
        restoreChartControls();
        setSnapPreview(null);
        const curDraft = draftDrawingRef.current;
        const required = getToolRequiredPoints(curDraft.tool);
        if (required === 3 && curDraft.points.length < 3) {
          const thirdInit =
            curDraft.tool === "channel"
              ? normalizeChannelControlPoint(curDraft.points[0], curDraft.points[1], curDraft.points[1], candlesRef.current, 0)
              : curDraft.points[1];
          const nextDraft: ChartDrawing = {
            ...curDraft,
            points: [curDraft.points[0], curDraft.points[1], thirdInit],
          };
          draftDrawingRef.current = nextDraft;
          setDraftDrawing(nextDraft);
        } else {
          const created: ChartDrawing = {
            id: createDrawingId(),
            tool: curDraft.tool,
            points: curDraft.points,
            style: curDraft.style,
          };
          draftDrawingRef.current = null;
          setDraftDrawing(null);
          commitDrawings((prev) => [...prev, created]);
          finishOrStay(created.id);
        }
        return;
      }

      if (drag.kind === "ruler-drag") {
        const wasTouchCommit = Boolean(drag.touchWaitCommit);
        const moved =
          Math.hypot(
            e.clientX - container.getBoundingClientRect().left - drag.downScreen.x,
            e.clientY - container.getBoundingClientRect().top - drag.downScreen.y
          ) > 6;
        restoreChartControls();
        if (wasTouchCommit || moved) {
          drag = { kind: "none" };
        } else {
          drag = { kind: "ruler-click-wait", startPoint: drag.startPoint, downScreen: drag.downScreen };
        }
        return;
      }

      if (drag.kind === "draft-two-or-three" && draftDrawingRef.current) {
        const rect = container.getBoundingClientRect();
        const dist = Math.hypot(
          e.clientX - rect.left - drag.downScreen.x,
          e.clientY - rect.top - drag.downScreen.y
        );
        drag = { kind: "none" };
        restoreChartControls();
        const curDraft = draftDrawingRef.current;
        const required = getToolRequiredPoints(curDraft.tool);
        if (dist > 8 && required === 2) {
          const resolved = resolveAtClient(e.clientX, e.clientY, true);
          const endPoint = resolved ? resolved.point : curDraft.points[1];
          const created: ChartDrawing = {
            id: createDrawingId(),
            tool: curDraft.tool,
            points: [curDraft.points[0], endPoint],
            style: curDraft.style,
          };
          draftDrawingRef.current = null;
          setDraftDrawing(null);
          commitDrawings((prev) => [...prev, created]);
          finishOrStay(created.id);
        } else if (dist > 8 && required === 3 && curDraft.points.length === 2) {
          const resolved = resolveAtClient(e.clientX, e.clientY, true);
          const secondPoint = resolved ? resolved.point : curDraft.points[1];
          const thirdInit =
            curDraft.tool === "channel"
              ? normalizeChannelControlPoint(curDraft.points[0], secondPoint, secondPoint, candlesRef.current, 0)
              : secondPoint;
          const nextDraft: ChartDrawing = {
            ...curDraft,
            points: [curDraft.points[0], secondPoint, thirdInit],
          };
          draftDrawingRef.current = nextDraft;
          setDraftDrawing(nextDraft);
        }
      } else if (drag.kind !== "none") {
        drag = { kind: "none" };
        restoreChartControls();
      }
    };

    const onPointerCancel = () => {
      if (drag.kind !== "none") {
        drag = { kind: "none" };
        restoreChartControls();
      }
    };

    const onPointerLeave = () => {
      setSnapPreview(null);
      if (hoveredDrawingIdRef.current !== null) setHoveredDrawingId(null);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (activeToolRef.current !== "cursor") {
        e.preventDefault();
        return;
      }
      if (allHiddenRef.current) return;
      const chart = chartRef.current;
      const series = candleSeriesRef.current;
      if (!chart || !series || !candlesRef.current.length) return;
      const touch = e.touches[0];
      const rect = container.getBoundingClientRect();
      const x = touch.clientX - rect.left;
      const y = touch.clientY - rect.top;
      const pane = chart.paneSize();
      if (x < 0 || y < 0 || x > pane.width || y > pane.height) return;
      const hit = hitTestDrawings(
        x,
        y,
        drawingsRef.current,
        candlesRef.current,
        chart.timeScale(),
        series,
        pane.width,
        pane.height,
        true
      );
      if (hit) {
        const target = drawingsRef.current.find((d) => d.id === hit.drawingId);
        const canDragTouch = hit.handleIndex !== null || hit.drawingId === selectedDrawingIdRef.current;
        if (canDragTouch && target && !allLockedRef.current && !target.locked) {
          e.preventDefault();
        }
      }
    };

    container.addEventListener("touchstart", onTouchStart, { passive: false, capture: true });
    container.addEventListener("pointerdown", onPointerDown, { capture: true });
    container.addEventListener("dblclick", onDoubleClick, { capture: true });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    container.addEventListener("pointerleave", onPointerLeave);

    return () => {
      container.removeEventListener("touchstart", onTouchStart, { capture: true });
      container.removeEventListener("pointerdown", onPointerDown, { capture: true });
      container.removeEventListener("dblclick", onDoubleClick, { capture: true });
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      container.removeEventListener("pointerleave", onPointerLeave);
      restoreChartControls();
    };
  }, [drawingsEnabled, commitDrawings, previewDrawings]);

  // Keyboard shortcuts: Escape, Delete/Backspace, Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z
  useEffect(() => {
    if (!drawingsEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === "INPUT" || targetTag === "TEXTAREA") return;
      const wrapper = chartWrapperRef.current;
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const hasChartContext =
        wrapper.contains(document.activeElement) ||
        Boolean(selectedDrawingId || draftDrawing || measurePair || activeTool !== "cursor");
      if (!hasChartContext) return;

      if (e.key === "Escape") {
        setDraftDrawing(null);
        setMeasurePair(null);
        setTextEditor(null);
        setSnapPreview(null);
        setSelectedDrawingId(null);
        setActiveTool("cursor");
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && selectedDrawingId) {
        const target = drawings.find((d) => d.id === selectedDrawingId);
        if (target && !allLocked && !target.locked) {
          e.preventDefault();
          handleDeleteSelectedDrawing();
        }
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const keyLower = e.key.toLowerCase();
      if (mod && (keyLower === "y" || (keyLower === "z" && e.shiftKey)) && canRedo) {
        e.preventDefault();
        handleRedoDrawing();
        return;
      }
      if (mod && keyLower === "z" && !e.shiftKey && canUndo) {
        e.preventDefault();
        handleUndoDrawing();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    drawingsEnabled,
    selectedDrawingId,
    draftDrawing,
    measurePair,
    activeTool,
    drawings,
    allLocked,
    canUndo,
    canRedo,
    handleDeleteSelectedDrawing,
    handleUndoDrawing,
    handleRedoDrawing,
  ]);

  const handleSaveTextAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textEditor) return;
    const trimmed = textEditor.value.trim();
    if (!trimmed) {
      setTextEditor(null);
      return;
    }

    if (textEditor.mode === "edit" && textEditor.drawingId) {
      const targetId = textEditor.drawingId;
      commitDrawings((prev) =>
        prev.map((d) => (d.id === targetId ? { ...d, text: trimmed } : d))
      );
      setSelectedDrawingId(targetId);
    } else {
      const created: ChartDrawing = {
        id: createDrawingId(),
        tool: "text",
        points: [textEditor.point],
        style: {
          color: "#3b82f6",
          lineWidth: 1.5,
          lineStyle: "solid",
        },
        text: trimmed,
      };
      commitDrawings((prev) => [...prev, created]);
      if (!stayInDrawingMode) {
        setActiveTool("cursor");
        setSelectedDrawingId(created.id);
      }
    }
    setTextEditor(null);
  };

  const zoomIn = useCallback(() => {
    const range = chartRef.current?.timeScale().getVisibleLogicalRange();
    if (!range) return;
    chartRef.current?.timeScale().setVisibleLogicalRange({ from: range.from + 4, to: range.to - 4 });
  }, []);

  const zoomOut = useCallback(() => {
    const range = chartRef.current?.timeScale().getVisibleLogicalRange();
    if (!range) return;
    chartRef.current?.timeScale().setVisibleLogicalRange({ from: range.from - 4, to: range.to + 4 });
  }, []);

  if (isMini) {
    return (
      <div className="relative w-full h-full">
        {loading && <LoadingChart height={height} />}
        <div
          ref={chartContainerRef}
          className={`w-full h-full cursor-crosshair transition-opacity duration-300 ease-out ${loading ? "opacity-0 absolute pointer-events-none" : "opacity-100"
            }`}
          style={{ height: `${height}px` }}
        />
      </div>
    );
  }

  return (
    <div
      ref={chartWrapperRef}
      tabIndex={-1}
      className={`w-full flex flex-col select-none outline-none ${isFullscreen
        ? "bg-white dark:bg-[#080808] p-3 sm:p-6 overflow-y-auto fixed inset-0 z-[99] h-full w-full"
        : "space-y-1"
        }`}
    >
      {hasSymbol && !onMetaLoaded && (
        <ChartHeader
          name={meta.name}
          symbol={symbol}
          exchange={meta.exchange}
          price={meta.price}
          change={meta.change}
          changePercent={meta.changePercent}
          marketState={meta.marketState}
          currency={meta.currency}
        />
      )}

      <div className="relative z-30">
        {hasSymbol ? (
          <ChartToolbar
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onReset={() => chartRef.current?.timeScale().fitContent()}
            currentInterval={currentInterval}
            onIntervalChange={handleIntervalChange}
            activeOverlays={activeOverlays}
            activePanes={activePanes}
            onToggleOverlay={toggleOverlay}
            onTogglePane={togglePane}
            onClearAll={clearAllIndicators}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onTakeScreenshot={handleTakeScreenshot}
            settings={settings}
            onSettingsChange={setSettings}
            showDrawingToggle={drawingsEnabled}
            mobileDrawBarOpen={mobileDrawBarOpen}
            drawingToolActive={activeTool !== "cursor"}
            onToggleMobileDrawBar={() => setMobileDrawBarOpen((prev) => !prev)}
          />
        ) : (
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-3 pb-2 border-b border-slate-100 dark:border-white/5">
            {/* Hovered stats */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              {hoveredCandle ? (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                    <span className="text-slate-450 dark:text-slate-500 font-bold uppercase">Invested:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-black">
                      {currencySymbol}{Number(hoveredCandle.invested).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 pl-3 border-l border-slate-150 dark:border-white/5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-slate-450 dark:text-slate-500 font-bold uppercase">Current Value:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-black">
                      {currencySymbol}{Number(hoveredCandle.value).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 pl-3 border-l border-slate-150 dark:border-white/5">
                    <span className="text-slate-450 dark:text-slate-500 font-bold uppercase">P&L:</span>
                    <span className={`font-black ${Number(hoveredCandle.value) >= Number(hoveredCandle.invested) ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {Number(hoveredCandle.value) >= Number(hoveredCandle.invested) ? '+' : ''}
                      {currencySymbol}{(Number(hoveredCandle.value) - Number(hoveredCandle.invested)).toFixed(2)}
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-slate-400 dark:text-slate-500 font-bold italic">Hover on graph to view details</span>
              )}
            </div>

            {/* Zoom Controls */}
            <div className="flex gap-1.5 ml-auto">
              <button onClick={zoomIn} title="Zoom In" className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-350 transition-all text-xs font-bold leading-none w-8 h-8 flex items-center justify-center">
                +
              </button>
              <button onClick={zoomOut} title="Zoom Out" className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-350 transition-all text-xs font-bold leading-none w-8 h-8 flex items-center justify-center">
                -
              </button>
              <button onClick={() => chartRef.current?.timeScale().fitContent()} title="Reset Zoom" className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-355 transition-all text-xs font-bold px-3 h-8 flex items-center justify-center">
                Reset
              </button>
            </div>
          </div>
        )}



        {hasSymbol && displayFundamentals && displayMetrics && (
          <PriceInfoBar
            hoveredData={hoveredCandle}
            fundamentals={displayFundamentals}
            metrics={displayMetrics}
          />
        )}

        {/* Hovered Overlays Badge Row */}
        {!loading && hasSymbol && activeOverlays.filter(ov => !["Last Price", "Previous Close", "Day High", "Day Low"].includes(ov)).length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 px-2.5 sm:py-2 sm:px-3 bg-blue-50/20 dark:bg-white/[0.02] rounded-xl border border-slate-100 dark:border-white/5 font-mono text-[10px] sm:text-[11px] mb-2.5 sm:mb-3">
            <span className="font-bold text-slate-400 dark:text-slate-500 select-none">INDICATORS:</span>
            {activeOverlays
              .filter(ov => !["Last Price", "Previous Close", "Day High", "Day Low"].includes(ov))
              .map(ov => {
                const time = hoveredTime || (displayCandles.length > 0 ? displayCandles[displayCandles.length - 1].time : null);
                if (!time) return null;

                let valStr = "N/A";
                if (ov === "EMA 20" && indicatorDataRef.current.ema20) {
                  const item = findClosestData(indicatorDataRef.current.ema20, time);
                  if (item) valStr = item.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                } else if (ov === "EMA 50" && indicatorDataRef.current.ema50) {
                  const item = findClosestData(indicatorDataRef.current.ema50, time);
                  if (item) valStr = item.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                } else if (ov === "EMA 200" && indicatorDataRef.current.ema200) {
                  const item = findClosestData(indicatorDataRef.current.ema200, time);
                  if (item) valStr = item.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                } else if (ov === "SMA" && indicatorDataRef.current.sma) {
                  const item = findClosestData(indicatorDataRef.current.sma, time);
                  if (item) valStr = item.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                } else if (ov === "VWAP" && indicatorDataRef.current.vwap) {
                  const item = findClosestData(indicatorDataRef.current.vwap, time);
                  if (item) valStr = item.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                } else if (ov === "Bollinger Bands" && indicatorDataRef.current.bb) {
                  const item = findClosestData(indicatorDataRef.current.bb, time);
                  if (item) valStr = `Basis:${item.middle.toFixed(2)} Upper:${item.upper.toFixed(2)} Lower:${item.lower.toFixed(2)}`;
                }

                let colorClass = "text-blue-600 dark:text-blue-400";
                if (ov === "EMA 50") colorClass = "text-emerald-500";
                if (ov === "EMA 200") colorClass = "text-rose-500";
                if (ov === "SMA") colorClass = "text-purple-500";
                if (ov === "VWAP") colorClass = "text-yellow-500";
                if (ov === "Bollinger Bands") colorClass = "text-orange-500";

                return (
                  <div key={ov} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-white/[0.02] border border-slate-200/40 dark:border-white/5 shadow-sm text-[11px]">
                    <span className="font-extrabold text-slate-400 dark:text-slate-500">{ov}:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[8px] px-1 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 uppercase font-black tracking-wider leading-none">{symbol}</span>
                      <span className={`font-black ${colorClass}`}>{valStr}</span>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <div
        className={`relative z-10 w-full ${
          drawingsEnabled
            ? "flex flex-col md:flex-row items-stretch rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white dark:bg-[#0A0A0A] shadow-xs"
            : ""
        }`}
      >
        {drawingsEnabled && (
          <DrawingToolbar
            activeTool={activeTool}
            onSelectTool={(tool) => {
              setDraftDrawing(null);
              setMeasurePair(null);
              setTextEditor(null);
              setActiveTool(tool);
            }}
            magnetEnabled={magnetEnabled}
            onToggleMagnet={() => setMagnetEnabled((prev) => !prev)}
            stayInDrawingMode={stayInDrawingMode}
            onToggleStayInMode={() => setStayInDrawingMode((prev) => !prev)}
            allLocked={effectiveAllLocked}
            onToggleLockAll={handleToggleLockAll}
            allHidden={allHidden}
            onToggleHideAll={() => setAllHidden((prev) => !prev)}
            canUndo={canUndo}
            onUndo={handleUndoDrawing}
            canRedo={canRedo}
            onRedo={handleRedoDrawing}
            mobileOpen={mobileDrawBarOpen}
            onCloseMobileBar={() => setMobileDrawBarOpen(false)}
          />
        )}

        <div className="relative flex-1 min-w-0">
          {loading && <LoadingChart height={effectiveHeight} />}

          {drawingsEnabled && selectedDrawing && !textEditor && (
            <DrawingPropertiesBar
              drawing={selectedDrawing}
              isLocked={allLocked || Boolean(selectedDrawing.locked)}
              onUpdateStyle={(patch) => {
                const targetId = selectedDrawing.id;
                commitDrawings((prev) =>
                  prev.map((d) =>
                    d.id === targetId ? { ...d, style: { ...d.style, ...patch } } : d
                  )
                );
              }}
              onUpdateDrawing={(patch) => {
                const targetId = selectedDrawing.id;
                commitDrawings((prev) =>
                  prev.map((d) => (d.id === targetId ? { ...d, ...patch } : d))
                );
              }}
              onToggleLock={() => {
                const targetId = selectedDrawing.id;
                if (allLocked) {
                  setAllLocked(false);
                  commitDrawings((prev) =>
                    prev.map((d) =>
                      d.id === targetId ? { ...d, locked: false } : { ...d, locked: true }
                    )
                  );
                } else {
                  commitDrawings((prev) =>
                    prev.map((d) => (d.id === targetId ? { ...d, locked: !d.locked } : d))
                  );
                }
              }}
              onEditText={() => {
                if (!chartRef.current || !candleSeriesRef.current) return;
                const paneW = chartRef.current.paneSize().width;
                const logical = timestampToLogical(selectedDrawing.points[0].time, candlesRef.current);
                const sx = logical !== null ? chartRef.current.timeScale().logicalToCoordinate(logical as any) : 60;
                const sy = candleSeriesRef.current.priceToCoordinate(selectedDrawing.points[0].price);
                setTextEditor({
                  mode: "edit",
                  point: selectedDrawing.points[0],
                  drawingId: selectedDrawing.id,
                  screenX: Math.min(Math.max(10, (sx ?? 60) - 20), Math.max(10, paneW - 210)),
                  screenY: Math.max(14, (sy ?? 60) - 42),
                  value: selectedDrawing.text || "",
                });
              }}
              onDelete={handleDeleteSelectedDrawing}
              onClose={() => setSelectedDrawingId(null)}
            />
          )}

          {drawingsEnabled && textEditor && (
            <form
              onSubmit={handleSaveTextAnnotation}
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute z-30 left-2 right-2 top-2 md:left-auto md:right-auto max-w-[calc(100%-16px)] flex items-center gap-1.5 p-1.5 rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#141414] shadow-2xl"
              style={isTouchUI ? undefined : { left: `${textEditor.screenX}px`, top: `${textEditor.screenY}px` }}
            >
              <input
                autoFocus
                type="text"
                value={textEditor.value}
                onChange={(e) => setTextEditor((prev) => (prev ? { ...prev, value: e.target.value } : null))}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    setTextEditor(null);
                  }
                }}
                placeholder="Type note..."
                className="flex-1 min-w-0 md:w-44 px-2.5 py-1.5 md:px-2 md:py-1 text-xs rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0A0A0A] text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer shrink-0"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setTextEditor(null)}
                aria-label="Cancel text note"
                className="p-1.5 md:p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {drawingsEnabled &&
            isTouchUI &&
            !loading &&
            !selectedDrawing &&
            !textEditor &&
            (activeTool !== "cursor" || Boolean(draftDrawing) || Boolean(measurePair)) && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute bottom-8 left-2 z-20 max-w-[calc(100%-64px)] flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200/90 dark:border-[#2a2a2a] bg-white/90 dark:bg-[#141414]/90 backdrop-blur-md shadow-md text-[11px]"
              >
                <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                  {(() => {
                    if (activeTool === "hline") return "H-Line · Touch & slide, release to set";
                    if (activeTool === "longPos") return "Long · Touch & slide entry, release";
                    if (activeTool === "shortPos") return "Short · Touch & slide entry, release";
                    if (activeTool === "text") return "Text · Tap location to add note";
                    if (activeTool === "ruler") {
                      return measurePair ? "Ruler measurement" : "Ruler · Tap or drag 2 points";
                    }
                    if (activeTool === "channel") {
                      if (!draftDrawing) return "Channel · Tap/drag start (1/3)";
                      if (draftDrawing.points.length < 3) return "Channel · Tap/slide end (2/3)";
                      return "Channel · Tap/slide width (3/3)";
                    }
                    const labels: Record<string, string> = {
                      trendline: "Trend Line",
                      ray: "Ray",
                      fib: "Fib",
                      rect: "Zone",
                      priceRange: "Range",
                    };
                    const name = labels[activeTool] || "Draw";
                    return draftDrawing ? `${name} · Tap/slide 2nd point` : `${name} · Tap 2 points or drag`;
                  })()}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDrawing(null);
                    setMeasurePair(null);
                    setSnapPreview(null);
                    if (activeTool !== "ruler" || !measurePair) {
                      setActiveTool("cursor");
                    }
                  }}
                  aria-label="Cancel or exit drawing tool"
                  className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-semibold text-[10px] hover:bg-slate-200 dark:hover:bg-white/15 shrink-0 cursor-pointer"
                >
                  {draftDrawing ? "Cancel" : measurePair ? "Clear" : "Done"}
                </button>
              </div>
            )}

          <div
            ref={chartContainerRef}
            className={`w-full cursor-crosshair transition-opacity duration-300 ease-out ${
              drawingsEnabled && activeTool !== "cursor" ? "touch-none" : ""
            } ${loading ? "opacity-0 absolute pointer-events-none" : "opacity-100"}`}
            style={{ height: `${effectiveHeight}px` }}
          />
        </div>
      </div>

      {/* Synced Indicator Panes */}

      {!loading && hasSymbol && activePanes.map(pane => (
        <div key={pane} className="relative w-full border border-slate-100 dark:border-white/5 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-white/[0.01] p-2">
          <div className="absolute top-2 left-3 z-20 flex items-center justify-between w-[95%] pointer-events-none">
            <span className="text-[10px] font-black tracking-wider uppercase font-mono text-slate-500 dark:text-slate-400 bg-white/90 dark:bg-[#141414] px-1.5 py-0.5 rounded border border-slate-100 dark:border-[#242424] shadow-sm">
              {pane === "RSI" && (() => {
                const time = hoveredTime || (displayCandles.length > 0 ? displayCandles[displayCandles.length - 1].time : null);
                const item = time ? indicatorDataRef.current.rsi?.find(d => d.time === time) : null;
                return `RSI (14): ${item ? item.value.toFixed(2) : "N/A"}`;
              })()}
              {pane === "MACD" && (() => {
                const time = hoveredTime || (displayCandles.length > 0 ? displayCandles[displayCandles.length - 1].time : null);
                const item = time ? indicatorDataRef.current.macd?.find(d => d.time === time) : null;
                return `MACD (12, 26, 9): ${item ? `MACD: ${item.macd.toFixed(2)}  Signal: ${item.signal.toFixed(2)}  Hist: ${item.histogram.toFixed(2)}` : "N/A"}`;
              })()}
              {pane === "Stochastic" && (() => {
                const time = hoveredTime || (displayCandles.length > 0 ? displayCandles[displayCandles.length - 1].time : null);
                const item = time ? indicatorDataRef.current.stoch?.find(d => d.time === time) : null;
                return `Stochastic (14, 3, 3): ${item ? `%K: ${item.k.toFixed(2)}  %D: ${item.d.toFixed(2)}` : "N/A"}`;
              })()}
              {pane === "ATR" && (() => {
                const time = hoveredTime || (displayCandles.length > 0 ? displayCandles[displayCandles.length - 1].time : null);
                const item = time ? indicatorDataRef.current.atr?.find(d => d.time === time) : null;
                return `ATR (14): ${item ? item.value.toFixed(2) : "N/A"}`;
              })()}
            </span>
            <button
              onClick={() => togglePane(pane)}
              className="text-slate-400 hover:text-rose-500 p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors pointer-events-auto shadow-sm"
              title="Close indicator"
            >
              <X size={10} className="stroke-[3]" />
            </button>
          </div>
          <div
            id={`pane-container-${pane}`}
            className="w-full cursor-crosshair"
            style={{ height: "120px" }}
          />
        </div>
      ))}
    </div>
  );
}