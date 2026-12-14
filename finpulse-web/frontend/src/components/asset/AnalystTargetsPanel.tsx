interface AnalystData {
  recommendationKey?: string | null;
  recommendationMean?: number | null;
  numberOfAnalysts?: number | null;
  targetLow?: number | null;
  targetMedian?: number | null;
  targetMeanPrice?: number | null;
  targetHigh?: number | null;
}

interface AnalystTargetsPanelProps {
  analysts: AnalystData;
  currentPrice?: number | null;
  formatVal: (val: any, isCurrency?: boolean, isPct?: boolean) => string;
  /** Modal surface is dark-only; page view follows active light/dark theme */
  surface?: "auto" | "dark";
}

function formatRecommendationLabel(raw?: string | null): string {
  if (!raw || raw.toLowerCase() === "none") return "N/A";
  return raw
    .replace(/_/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Shared Analyst Recommendation Rating and Price Target Thresholds panel
 * for both the dedicated AssetDetails page and quick-view AssetChartModal.
 */
export default function AnalystTargetsPanel({
  analysts,
  currentPrice,
  formatVal,
  surface = "auto",
}: AnalystTargetsPanelProps) {
  const isDarkOnly = surface === "dark";

  const cardClass = isDarkOnly
    ? "bg-[#111111] border border-[#242424] rounded-xl p-4 sm:p-6 shadow-xs"
    : "bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-xl p-4 sm:p-6 shadow-xs";

  const subCardClass = isDarkOnly
    ? "bg-[#141414] border border-[#242424] rounded-xl"
    : "bg-slate-50 dark:bg-[#141414] border border-slate-200/80 dark:border-[#242424] rounded-xl";

  const dividerClass = isDarkOnly
    ? "border-b border-[#242424]"
    : "border-b border-slate-100 dark:border-[#242424]";

  const topDividerClass = isDarkOnly
    ? "border-t border-[#242424]"
    : "border-t border-slate-100 dark:border-[#242424]";

  const headingClass = isDarkOnly
    ? "text-xs font-bold uppercase text-slate-400 tracking-wider"
    : "text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider";

  const primaryTextClass = isDarkOnly ? "text-white" : "text-slate-900 dark:text-white";
  const bodyTextClass = isDarkOnly ? "text-slate-300" : "text-slate-600 dark:text-slate-300";
  const mutedTextClass = isDarkOnly ? "text-slate-400" : "text-slate-500 dark:text-slate-400";
  const trackBgClass = isDarkOnly ? "bg-[#222222]" : "bg-slate-200 dark:bg-[#222222]";

  const rawMeanScore = analysts.recommendationMean;
  const hasMeanScore = typeof rawMeanScore === "number" && rawMeanScore > 0;
  const clampedMean = hasMeanScore ? Math.max(1, Math.min(5, rawMeanScore)) : 3;

  // Map 1.0..5.0 linearly onto 2.5%..97.5% so the indicator never clips past track edges
  const gaugeLeftPct = 2.5 + ((clampedMean - 1) / 4) * 95;

  const scoreToneClass = !hasMeanScore
    ? mutedTextClass
    : clampedMean <= 2.4
      ? isDarkOnly
        ? "text-emerald-400"
        : "text-emerald-600 dark:text-emerald-400"
      : clampedMean <= 3.4
        ? isDarkOnly
          ? "text-amber-400"
          : "text-amber-600 dark:text-amber-400"
        : isDarkOnly
          ? "text-rose-400"
          : "text-rose-600 dark:text-rose-400";

  const pointerBorderClass = !hasMeanScore
    ? "border-slate-400"
    : clampedMean <= 2.4
      ? "border-emerald-500"
      : clampedMean <= 3.4
        ? "border-amber-500"
        : "border-rose-500";

  const ratingSegments = [
    {
      key: "sb",
      active: hasMeanScore && clampedMean <= 1.8,
      activeCls: "bg-emerald-500/80",
      idleCls: "bg-emerald-500/20",
    },
    {
      key: "b",
      active: hasMeanScore && clampedMean > 1.8 && clampedMean <= 2.6,
      activeCls: "bg-emerald-500/70",
      idleCls: "bg-emerald-500/15",
    },
    {
      key: "h",
      active: hasMeanScore && clampedMean > 2.6 && clampedMean <= 3.4,
      activeCls: "bg-amber-500/75",
      idleCls: isDarkOnly ? "bg-[#2a2a2a]" : "bg-slate-300/75 dark:bg-[#2a2a2a]",
    },
    {
      key: "u",
      active: hasMeanScore && clampedMean > 3.4 && clampedMean <= 4.2,
      activeCls: "bg-rose-500/70",
      idleCls: "bg-rose-500/15",
    },
    {
      key: "ss",
      active: hasMeanScore && clampedMean > 4.2,
      activeCls: "bg-rose-500/80",
      idleCls: "bg-rose-500/20",
    },
  ];

  const low = Number(analysts.targetLow);
  const high = Number(analysts.targetHigh);
  const median = Number(analysts.targetMedian);
  const mean = Number(analysts.targetMeanPrice);
  const current = Number(currentPrice);

  const refTarget = mean > 0 ? mean : median;
  const impliedPct = current > 0 && refTarget > 0 ? ((refTarget - current) / current) * 100 : null;

  const hasValidTargets = !Number.isNaN(low) && !Number.isNaN(high) && low > 0 && high >= low;
  const isSingleTarget = hasValidTargets && Math.abs(high - low) < 0.01 * Math.max(high, low, 1);
  const showSpectrum = hasValidTargets && (!isSingleTarget || current > 0);

  const analystCount = Number(analysts.numberOfAnalysts || 0);
  const hasAnyCoverageSignal =
    hasMeanScore ||
    hasValidTargets ||
    (analysts.recommendationKey && analysts.recommendationKey.toLowerCase() !== "none");

  const spectrumModel = (() => {
    if (!showSpectrum) return null;

    if (isSingleTarget) {
      const targetVal = refTarget > 0 ? refTarget : low;
      const diffPct = current > 0 && targetVal > 0 ? ((targetVal - current) / current) * 100 : 0;
      const isVirtuallyEqual = current > 0 && Math.abs(targetVal - current) < 0.005 * Math.max(targetVal, 1);
      const isUpside = current > 0 && current < targetVal && !isVirtuallyEqual;
      const isAboveTarget = current > 0 && current > targetVal && !isVirtuallyEqual;

      const statusText = isVirtuallyEqual
        ? "Trading at consensus target"
        : isUpside
          ? `+${diffPct.toFixed(1)}% implied upside to target`
          : `${(((current - targetVal) / targetVal) * 100).toFixed(1)}% above consensus target`;

      const statusTone = isUpside
        ? isDarkOnly
          ? "text-emerald-400"
          : "text-emerald-600 dark:text-emerald-400"
        : mutedTextClass;

      return {
        mode: "single" as const,
        targetVal,
        isVirtuallyEqual,
        isUpside,
        isAboveTarget,
        statusText,
        statusTone,
      };
    }

    const hasCurrent = !Number.isNaN(current) && current > 0;
    const rawMin = hasCurrent ? Math.min(low, current) : low;
    const rawMax = hasCurrent ? Math.max(high, current) : high;
    const span = rawMax - rawMin || 1;
    const toPct = (v: number) => Math.max(0, Math.min(100, ((v - rawMin) / span) * 100));

    const lowPct = toPct(low);
    const highPct = toPct(high);
    const currentPct = hasCurrent ? toPct(current) : 50;

    let statusText = "Within analyst target range";
    let statusTone = mutedTextClass;

    if (hasCurrent) {
      if (current < low) {
        const upsideLow = ((low - current) / current) * 100;
        statusText = `+${upsideLow.toFixed(1)}% upside to low target`;
        statusTone = isDarkOnly ? "text-emerald-400" : "text-emerald-600 dark:text-emerald-400";
      } else if (current > high) {
        const aboveHigh = ((current - high) / high) * 100;
        statusText = `${aboveHigh.toFixed(1)}% above high target`;
        statusTone = isDarkOnly ? "text-amber-400" : "text-amber-600 dark:text-amber-400";
      }
    }

    return {
      mode: "band" as const,
      hasCurrent,
      lowPct,
      highPct,
      currentPct,
      statusText,
      statusTone,
    };
  })();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
      {/* Panel 1: Analyst Recommendation Rating */}
      <div className={`${cardClass} flex flex-col justify-between gap-6`}>
        <div>
          <h4 className={`${headingClass} ${dividerClass} pb-2.5 mb-5`}>
            Analyst Recommendation Rating
          </h4>

          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <span className={`text-[10px] ${mutedTextClass} uppercase tracking-wider font-bold block`}>
                Consensus Rating
              </span>
              <span className={`text-2xl sm:text-3xl font-black ${primaryTextClass} mt-1 block font-sans`}>
                {formatRecommendationLabel(analysts.recommendationKey)}
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className={`text-[10px] ${mutedTextClass} uppercase tracking-wider font-bold block`}>
                Mean Score (1-5)
              </span>
              <span className={`text-2xl sm:text-3xl font-black ${scoreToneClass} mt-1 block font-mono`}>
                {hasMeanScore ? rawMeanScore.toFixed(2) : "N/A"}
              </span>
            </div>
          </div>

          {hasMeanScore && (
            <div className="space-y-2.5">
              <div className="relative h-5 flex items-center">
                <div className="grid grid-cols-5 gap-1 w-full h-2 rounded-full overflow-hidden">
                  {ratingSegments.map((seg) => (
                    <div
                      key={seg.key}
                      className={`h-full rounded-sm transition-colors ${seg.active ? seg.activeCls : seg.idleCls}`}
                    />
                  ))}
                </div>
                <div
                  className={`absolute w-3.5 h-3.5 bg-white dark:bg-[#111111] border-[2.5px] ${pointerBorderClass} rounded-full -translate-x-1/2 z-10 shadow-xs transition-all duration-300`}
                  style={{ left: `${gaugeLeftPct}%` }}
                  title={`Mean Score: ${rawMeanScore.toFixed(2)} / 5.00`}
                />
              </div>
              <div className={`flex justify-between text-[10px] ${mutedTextClass} font-semibold uppercase tracking-wider`}>
                <span>Strong Buy (1.0)</span>
                <span>Hold (3.0)</span>
                <span>Strong Sell (5.0)</span>
              </div>
            </div>
          )}
        </div>

        <div className={`${subCardClass} p-3.5 sm:p-4 flex items-center justify-between gap-4`}>
          <div className="min-w-0">
            <span className={`text-[10px] ${mutedTextClass} uppercase font-bold tracking-wider block`}>
              Coverage Pool
            </span>
            <span className={`${bodyTextClass} text-xs mt-0.5 block font-sans`}>
              Based on consensus analyst evaluations
            </span>
          </div>
          <div className="text-right shrink-0">
            {analystCount > 0 ? (
              <>
                <span className={`text-xl sm:text-2xl font-black ${primaryTextClass} font-mono`}>
                  {analystCount}
                </span>
                <span className={`text-[10px] ${mutedTextClass} uppercase font-bold tracking-wider block`}>
                  {analystCount === 1 ? "Analyst" : "Analysts"}
                </span>
              </>
            ) : (
              <>
                <span className={`text-sm font-bold ${bodyTextClass} font-mono block`}>
                  {hasAnyCoverageSignal ? "Disclosed N/A" : "0"}
                </span>
                <span className={`text-[10px] ${mutedTextClass} uppercase font-bold tracking-wider block`}>
                  {hasAnyCoverageSignal ? "Count Unreported" : "Analysts"}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Panel 2: Price Target Thresholds */}
      <div className={`${cardClass} space-y-5`}>
        <div className={`flex items-center justify-between gap-2 ${dividerClass} pb-2.5`}>
          <h4 className={headingClass}>Price Target Thresholds</h4>
          {impliedPct !== null && (
            <span
              className={`text-[11px] font-bold font-mono px-2 py-0.5 rounded-md border ${
                impliedPct >= 0
                  ? isDarkOnly
                    ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                    : "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                  : isDarkOnly
                    ? "text-rose-400 bg-rose-500/10 border-rose-500/20"
                    : "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
              }`}
            >
              {impliedPct >= 0 ? "+" : ""}
              {impliedPct.toFixed(1)}% vs {mean > 0 ? "Mean" : "Median"}
            </span>
          )}
        </div>

        {/* Price Targets Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {[
            { label: "Low", value: formatVal(analysts.targetLow, true) },
            { label: "Median", value: formatVal(analysts.targetMedian, true) },
            { label: "Mean", value: formatVal(analysts.targetMeanPrice, true) },
            { label: "High", value: formatVal(analysts.targetHigh, true) },
          ].map((item) => (
            <div key={item.label} className={`${subCardClass} p-3 sm:p-3.5 text-left sm:text-center`}>
              <span className={`text-[10px] ${mutedTextClass} uppercase font-bold tracking-wider block`}>
                {item.label}
              </span>
              <span className={`text-sm sm:text-base font-bold font-mono ${primaryTextClass} block mt-1`}>
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {/* Price Target Visualization */}
        {spectrumModel && (
          <div className={`pt-4 ${topDividerClass} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {current > 0 && (
                <span className="target-current-chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold font-mono">
                  <span className="ownership-bar-inst w-2 h-2 rounded-full shrink-0" />
                  <span>Current: {formatVal(current, true)}</span>
                </span>
              )}
              {current > 0 && (
                <span className={`text-[11px] font-semibold ${spectrumModel.statusTone}`}>
                  {spectrumModel.statusText}
                </span>
              )}
            </div>

            {spectrumModel.mode === "single" ? (
              <>
                <div className="relative h-5 flex items-center">
                  <div className={`w-full h-2 rounded-full ${trackBgClass} overflow-hidden`} />
                  {spectrumModel.isVirtuallyEqual ? (
                    <div
                      className="target-current-dot absolute w-3.5 h-3.5 rounded-full -translate-x-1/2 z-10"
                      style={{ left: "50%" }}
                      title={`Current & Target: ${formatVal(current, true)}`}
                    />
                  ) : spectrumModel.isUpside ? (
                    <>
                      <div
                        className="absolute inset-0 my-auto h-2 rounded-full bg-emerald-500/80 pointer-events-none"
                      />
                      <div
                        className="target-current-dot absolute w-3.5 h-3.5 rounded-full -translate-x-1/2 z-10"
                        style={{ left: "7px" }}
                        title={`Current: ${formatVal(current, true)}`}
                      />
                      <div
                        className={`absolute w-3 h-3 rounded-full bg-emerald-500 border-2 ${
                          isDarkOnly ? "border-[#111111]" : "border-white dark:border-[#111111]"
                        } -translate-x-1/2 z-10`}
                        style={{ left: "calc(100% - 6px)" }}
                        title={`Consensus Target: ${formatVal(spectrumModel.targetVal, true)}`}
                      />
                    </>
                  ) : (
                    <>
                      <div
                        className="absolute inset-0 my-auto h-2 rounded-full bg-blue-600/75 dark:bg-blue-400/75 pointer-events-none"
                      />
                      <div
                        className={`absolute w-3 h-3 rounded-full bg-slate-400 border-2 ${
                          isDarkOnly ? "border-[#111111]" : "border-white dark:border-[#111111]"
                        } -translate-x-1/2 z-10`}
                        style={{ left: "6px" }}
                        title={`Consensus Target: ${formatVal(spectrumModel.targetVal, true)}`}
                      />
                      <div
                        className="target-current-dot absolute w-3.5 h-3.5 rounded-full -translate-x-1/2 z-10"
                        style={{ left: "calc(100% - 7px)" }}
                        title={`Current: ${formatVal(current, true)}`}
                      />
                    </>
                  )}
                </div>

                <div className={`flex items-center justify-between gap-2 text-[11px] font-mono ${mutedTextClass}`}>
                  {spectrumModel.isAboveTarget ? (
                    <>
                      <div className="text-left">
                        <span className="text-[9px] font-sans font-bold uppercase block opacity-80">
                          Consensus Target
                        </span>
                        <span className={`font-bold ${bodyTextClass}`}>
                          {formatVal(spectrumModel.targetVal, true)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] font-sans font-bold uppercase block text-blue-600 dark:text-blue-400">
                          Current
                        </span>
                        <span className={`font-bold ${primaryTextClass}`}>{formatVal(current, true)}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-left">
                        <span className="text-[9px] font-sans font-bold uppercase block text-blue-600 dark:text-blue-400">
                          Current
                        </span>
                        <span className={`font-bold ${primaryTextClass}`}>{formatVal(current, true)}</span>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-[9px] font-sans font-bold uppercase block ${
                            isDarkOnly ? "text-emerald-400" : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          Consensus Target
                        </span>
                        <span
                          className={`font-bold ${
                            isDarkOnly ? "text-emerald-400" : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {formatVal(spectrumModel.targetVal, true)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="relative h-5 flex items-center">
                  <div className={`w-full h-2 rounded-full ${trackBgClass} overflow-hidden relative`}>
                    {spectrumModel.hasCurrent && current < low ? (
                      <>
                        <div
                          className="absolute inset-y-0 left-0 bg-emerald-500/45 pointer-events-none"
                          style={{ width: `${spectrumModel.lowPct}%` }}
                        />
                        <div
                          className="target-range-track absolute inset-y-0 right-0 pointer-events-none"
                          style={{ left: `${spectrumModel.lowPct}%` }}
                        />
                      </>
                    ) : spectrumModel.hasCurrent && current > high ? (
                      <>
                        <div
                          className="target-range-track absolute inset-y-0 left-0 pointer-events-none"
                          style={{ width: `${spectrumModel.highPct}%` }}
                        />
                        <div
                          className="absolute inset-y-0 right-0 bg-amber-500/40 pointer-events-none"
                          style={{ left: `${spectrumModel.highPct}%` }}
                        />
                      </>
                    ) : (
                      <div className="target-range-track w-full h-full pointer-events-none" />
                    )}
                  </div>
                  {spectrumModel.hasCurrent && (
                    <div
                      className="target-current-dot absolute w-3.5 h-3.5 rounded-full -translate-x-1/2 z-10 transition-all duration-300"
                      style={{ left: `clamp(7px, ${spectrumModel.currentPct}%, calc(100% - 7px))` }}
                      title={`Current: ${formatVal(current, true)}`}
                    />
                  )}
                </div>

                {!spectrumModel.hasCurrent || (current >= low && current <= high) ? (
                  <div className={`flex items-center justify-between gap-2 text-[11px] font-mono ${mutedTextClass}`}>
                    <div className="text-left">
                      <span className="text-[9px] font-sans font-bold uppercase block opacity-80">Low</span>
                      <span className={`font-bold ${bodyTextClass}`}>{formatVal(low, true)}</span>
                    </div>
                    {median > 0 && (
                      <div className="text-center">
                        <span className="text-[9px] font-sans font-bold uppercase block opacity-80">Median</span>
                        <span className={`font-bold ${bodyTextClass}`}>{formatVal(median, true)}</span>
                      </div>
                    )}
                    <div className="text-right">
                      <span
                        className={`text-[9px] font-sans font-bold uppercase block ${
                          isDarkOnly ? "text-emerald-400" : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        High
                      </span>
                      <span
                        className={`font-bold ${
                          isDarkOnly ? "text-emerald-400" : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {formatVal(high, true)}
                      </span>
                    </div>
                  </div>
                ) : current < low ? (
                  <div className={`flex items-center justify-between gap-2 text-[11px] font-mono ${mutedTextClass}`}>
                    <div className="text-left">
                      <span className="text-[9px] font-sans font-bold uppercase block text-blue-600 dark:text-blue-400">Current</span>
                      <span className={`font-bold ${primaryTextClass}`}>{formatVal(current, true)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-sans font-bold uppercase block opacity-80">
                        Analyst Band (Low – High)
                      </span>
                      <span className={`font-bold ${bodyTextClass}`}>
                        {formatVal(low, true)} – {formatVal(high, true)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className={`flex items-center justify-between gap-2 text-[11px] font-mono ${mutedTextClass}`}>
                    <div className="text-left">
                      <span className="text-[9px] font-sans font-bold uppercase block opacity-80">
                        Analyst Band (Low – High)
                      </span>
                      <span className={`font-bold ${bodyTextClass}`}>
                        {formatVal(low, true)} – {formatVal(high, true)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-sans font-bold uppercase block text-blue-600 dark:text-blue-400">Current</span>
                      <span className={`font-bold ${primaryTextClass}`}>{formatVal(current, true)}</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

