interface TechnicalData {
  rsi?: string | number;
  macd?: string | number;
  signal?: string | number;
  histogram?: string | number;
  sma50?: string | number;
  ema20?: string | number;
  adx?: string | number;
  bbandsUpper?: string | number;
  bbandsLower?: string | number;
  verdict?: string;
  recommendation?: string;
  confidence?: number;
  reasons?: string[];
}

interface TechnicalCardProps {
  data: TechnicalData | null;
  loading?: boolean;
  price?: number;
  dayHigh?: number;
  dayLow?: number;
  previousClose?: number;
  isIndex?: boolean;
}

export default function TechnicalCard({
  data,
  loading,
  price: propPrice,
  dayHigh,
  dayLow,
  previousClose,
  isIndex = false
}: TechnicalCardProps) {
  if (loading) {
    return (
      <div className="p-4 sm:p-6 border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] rounded-xl animate-pulse space-y-4">
        <div className="h-4 bg-slate-200 dark:bg-[#1C1C1C] rounded w-1/3" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-10 bg-slate-200 dark:bg-[#1C1C1C] rounded-lg" />
          <div className="h-10 bg-slate-200 dark:bg-[#1C1C1C] rounded-lg" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 text-center text-sm text-slate-400 dark:text-neutral-500 border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] rounded-xl">
        No technical analysis data available.
      </div>
    );
  }

  const price = propPrice || 0;
  const high = dayHigh || price;
  const low = dayLow || price;
  const close = previousClose || price;

  const hasKeyLevels = price > 0 && high > 0 && low > 0;
  let PP = 0, R1 = 0, S1 = 0, R2 = 0, S2 = 0;
  let keyVerdict = "Neutral";
  let verdictColor = "text-slate-500 dark:text-neutral-400 bg-slate-500/10 border-slate-500/20";

  if (hasKeyLevels) {
    PP = (high + low + close) / 3;
    R1 = (2 * PP) - low;
    S1 = (2 * PP) - high;
    R2 = PP + (high - low);
    S2 = PP - (high - low);

    if (price > R1) {
      keyVerdict = "Bullish";
      verdictColor = "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
    } else if (price < S1) {
      keyVerdict = "Bearish";
      verdictColor = "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20";
    } else {
      keyVerdict = "Neutral";
      verdictColor = "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20";
    }
  }

  const formatNum = (val: number) => {
    return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatMetricVal = (val?: string | number) => {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    if (!Number.isNaN(n)) return formatNum(n);
    return String(val);
  };

  const getVerdictColor = (verdict = "") => {
    const v = verdict.toLowerCase();
    if (v.includes("buy") || v.includes("bullish")) return "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
    if (v.includes("sell") || v.includes("bearish") || v.includes("pullback")) return "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20";
    return "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20";
  };

  const curPrefix = isIndex ? "" : "$";
  const rsiNum = data.rsi !== undefined && data.rsi !== null && !Number.isNaN(Number(data.rsi)) ? Number(data.rsi) : null;
  const rsiZone = rsiNum !== null ? (rsiNum >= 70 ? "Overbought" : rsiNum <= 30 ? "Oversold" : "Neutral") : null;

  const coreIndicatorRows = [
    { label: "RSI (14)", value: formatMetricVal(data.rsi) || "N/A", tag: rsiZone },
    { label: "MACD Line", value: formatMetricVal(data.macd) || "N/A" },
    { label: "Signal Line", value: formatMetricVal(data.signal) || "N/A" },
    ...(formatMetricVal(data.histogram) ? [{ label: "MACD Histogram", value: formatMetricVal(data.histogram)! }] : []),
    ...(formatMetricVal(data.ema20) ? [{ label: "EMA (20)", value: `${curPrefix}${formatMetricVal(data.ema20)}` }] : []),
    ...(formatMetricVal(data.sma50) ? [{ label: "SMA (50)", value: `${curPrefix}${formatMetricVal(data.sma50)}` }] : []),
    ...(formatMetricVal(data.adx) ? [{ label: "ADX Trend", value: formatMetricVal(data.adx)! }] : []),
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#242424] p-4 sm:p-6 bg-white dark:bg-[#111111] shadow-xs transition-colors">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#242424] pb-3 mb-4 sm:mb-5">
        <h3 className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
          Structural Technical Levels
        </h3>
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border font-mono shrink-0 ${getVerdictColor(data.verdict)}`}>
          {data.verdict || "Neutral"}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {/* Core Indicators Sub-Card */}
        <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-4 flex flex-col justify-start space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-[#242424] pb-2.5">
            Core Indicators
          </h4>

          <div className="divide-y divide-slate-200/80 dark:divide-[#242424] text-xs">
            {coreIndicatorRows.map((row) => (
              <div key={row.label} className="flex justify-between items-center py-2.5 first:pt-1 last:pb-1 gap-2">
                <span className="text-slate-600 dark:text-neutral-400 font-medium">{row.label}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {row.tag && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-[#1f1f1f] text-slate-600 dark:text-neutral-300">
                      {row.tag}
                    </span>
                  )}
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{row.value}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Major Key Levels Sub-Card */}
        {hasKeyLevels ? (
          <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-4 flex flex-col justify-start space-y-3">
            <div className="flex justify-between items-center border-b border-slate-200/80 dark:border-[#242424] pb-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Major Key Levels</h4>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border font-mono ${verdictColor}`}>
                {keyVerdict}
              </span>
            </div>

            {(() => {
              const minLevel = S2;
              const maxLevel = R2;
              const range = maxLevel - minLevel;
              const getPct = (val: number) => {
                if (!range || range <= 0) return 50;
                return Math.max(0, Math.min(100, ((val - minLevel) / range) * 100));
              };
              const pricePct = getPct(price);

              return (
                <div className="space-y-3 pt-1 flex-1 flex flex-col justify-between">
                  {/* Price Position Gauge */}
                  <div className="p-2.5 bg-white dark:bg-[#0D0D0D] rounded-md border border-slate-200 dark:border-[#242424]">
                    <div className="relative pt-6 pb-2">
                      {/* Current Price Pointer above track */}
                      <div
                        className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-300 ease-out z-10"
                        style={{ left: `${pricePct}%` }}
                      >
                        <span className="bg-slate-100 dark:bg-[#1C1C1C] text-slate-900 dark:text-neutral-100 border border-slate-200 dark:border-[#2A2A2A] px-1.5 py-0.5 rounded text-[10px] font-bold font-mono whitespace-nowrap">
                          {curPrefix}{formatNum(price)}
                        </span>
                        <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] border-t-slate-400 dark:border-t-neutral-300 mt-0.5" />
                      </div>

                      {/* Horizontal track */}
                      <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#22C55E] via-[#A3A3A3] to-[#EF4444] opacity-85 border border-slate-200 dark:border-[#242424] relative" />

                      {/* Tick marks on the track */}
                      <div className="relative flex justify-between text-[9px] font-bold font-mono mt-1.5">
                        <span className="text-emerald-600 dark:text-emerald-400">S2</span>
                        <span className="text-emerald-600 dark:text-emerald-400">S1</span>
                        <span className="text-slate-500 dark:text-neutral-400">PP</span>
                        <span className="text-rose-600 dark:text-rose-400">R1</span>
                        <span className="text-rose-600 dark:text-rose-400">R2</span>
                      </div>
                    </div>
                  </div>

                  {/* Detailed Levels List */}
                  <div className="space-y-1">
                    {[
                      { label: "R2 (Resistance 2)", value: R2, textClass: "text-rose-600 dark:text-rose-400", dotClass: "bg-rose-500", bgClass: "hover:bg-rose-500/5" },
                      { label: "R1 (Resistance 1)", value: R1, textClass: "text-rose-600 dark:text-rose-400", dotClass: "bg-rose-500", bgClass: "hover:bg-rose-500/5" },
                      { label: "PP (Pivot Point)", value: PP, textClass: "text-slate-700 dark:text-neutral-300", dotClass: "bg-slate-400 dark:bg-neutral-400", bgClass: "bg-slate-100/80 dark:bg-[#1C1C1C]/70 border border-slate-200 dark:border-[#242424]" },
                      { label: "S1 (Support 1)", value: S1, textClass: "text-emerald-600 dark:text-emerald-400", dotClass: "bg-emerald-500", bgClass: "hover:bg-emerald-500/5" },
                      { label: "S2 (Support 2)", value: S2, textClass: "text-emerald-600 dark:text-emerald-400", dotClass: "bg-emerald-500", bgClass: "hover:bg-emerald-500/5" },
                    ].map((lvl, idx) => {
                      const isAbove = price >= lvl.value;
                      return (
                        <div
                          key={idx}
                          className={`flex justify-between items-center px-2.5 py-1.5 rounded-md transition-colors ${lvl.bgClass}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${lvl.dotClass}`} />
                            <span className={`font-mono text-[11px] font-medium truncate ${lvl.textClass}`}>{lvl.label}</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-slate-900 dark:text-neutral-100 shrink-0">
                            <span>{curPrefix}{formatNum(lvl.value)}</span>
                            <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${isAbove ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
                              {isAbove ? "Above" : "Below"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="bg-slate-50/70 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] rounded-lg p-4 text-center py-8 text-slate-500 dark:text-neutral-400 text-xs">
            No price stats available to compute pivot levels.
          </div>
        )}

        {/* Technical Verdict Summary Sub-Card */}
        <div className="bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl p-4 flex flex-col justify-start space-y-3">
          <div className="border-b border-slate-200/80 dark:border-[#242424] pb-2.5">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Technical Summary</h4>
          </div>

          <div className="flex-1 flex flex-col justify-start space-y-3">
            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {data.recommendation || "Hold"}
            </div>

            {data.reasons && data.reasons.length > 0 && (
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {data.reasons.slice(0, 3).map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0 mt-1.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
