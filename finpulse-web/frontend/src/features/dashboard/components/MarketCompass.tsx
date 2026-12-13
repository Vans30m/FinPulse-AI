export default function MarketCompass() {
  const sentimentZones = [
    {
      label: "Extreme Fear",
      range: "0-24",
      color: "bg-red-500",
      textColor: "text-red-500",
      description: "High panic. Max opportunity; deep discount values."
    },
    {
      label: "Fear",
      range: "25-44",
      color: "bg-orange-500",
      textColor: "text-orange-500",
      description: "Caution. Investors scale into defensive assets."
    },
    {
      label: "Neutral",
      range: "45-54",
      color: "bg-amber-500",
      textColor: "text-amber-500",
      description: "Consolidation. Range-bound trading dominates."
    },
    {
      label: "Greed",
      range: "55-74",
      color: "bg-emerald-500",
      textColor: "text-emerald-500",
      description: "Momentum. Growth rallies; tighten stop-losses."
    },
    {
      label: "Euphoria",
      range: "75-100",
      color: "bg-teal-500",
      textColor: "text-teal-500",
      description: "Extreme greed. Overvalued; scale out / hedge."
    },
  ];

  return (
    <div className="hidden md:flex w-full h-full bg-white dark:bg-[#111111] p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs flex-col gap-5">

      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#242424] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
            Market Sentiment Scale
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
            Reference bands for interpreting Fear &amp; Greed levels
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">

        {/* Sentiment Spectrum bar */}
        <div className="space-y-2.5 mb-1">
          <div className="flex justify-between items-center text-[10px] font-bold uppercase text-slate-500 dark:text-neutral-400 tracking-wider">
            <span>Sentiment Spectrum</span>
            <span>0 — 100 Index</span>
          </div>

          {/* Color bar */}
          <div className="flex h-2 w-full rounded-full overflow-hidden">
            <div className="h-full w-[25%] bg-rose-500" />
            <div className="h-full w-[20%] bg-orange-500" />
            <div className="h-full w-[10%] bg-amber-500" />
            <div className="h-full w-[20%] bg-emerald-500" />
            <div className="h-full w-[25%] bg-teal-500" />
          </div>

          {/* Labels under the bar */}
          <div className="grid grid-cols-5 gap-1 text-[10px] font-bold text-center text-slate-500 dark:text-neutral-400">
            <div>Fear</div>
            <div>Caution</div>
            <div>Neutral</div>
            <div>Greed</div>
            <div>Euphoria</div>
          </div>
        </div>

        {/* Detailed Psychology Guide */}
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-neutral-400 tracking-wider mb-2">
            Psychology Zone Guide
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#242424]">
            {sentimentZones.map((zone, idx) => (
              <div key={idx} className="p-3 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className={`h-1.5 w-1.5 rounded-full ${zone.color}`} />
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${zone.textColor}`}>
                      {zone.label}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-slate-600 dark:text-neutral-300">
                    {zone.description}
                  </p>
                </div>
                <span className="text-[10px] font-mono font-semibold text-slate-400 dark:text-neutral-500">
                  Score {zone.range}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Strategic pillars at the bottom */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 dark:border-[#242424] pt-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block mb-1">Capital Guard</span>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
            Preserve core assets in high-risk volatility cycles; allocate cash selectively on pullbacks.
          </p>
        </div>

        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-800 dark:text-neutral-200 block mb-1">Asset Allocation</span>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
            Rebalance regularly and diversify across uncorrelated sectors and asset classes.
          </p>
        </div>

        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">Cycle Discipline</span>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
            Accumulate gradually during fear regimes; trim extended winners during euphoria.
          </p>
        </div>
      </div>

    </div>
  );
}
