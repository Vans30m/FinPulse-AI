interface AISummaryProps {
  symbol: string;
  displayName?: string;
  trend?: string;
  momentum?: string;
  support?: string | number;
  resistance?: string | number;
  risk?: "Low" | "Medium" | "High";
  volatility?: "Low" | "Medium" | "High";
  summary?: string;
  keyPoints?: string[];
  recommendation?: "BUY" | "HOLD" | "SELL" | "STRONG BUY" | "STRONG SELL";
  score?: number;
  isIndex?: boolean;
}

function formatTextNumbers(text: string): string {
  return text.replace(/\b(\d{4,})(\.\d+)?\b/g, (match, intPart, decPart = "") => {
    const n = Number(intPart);
    if (!decPart && ((n >= 1900 && n <= 2099) || text.includes(`${intPart}-day`))) {
      return match;
    }
    return `${n.toLocaleString("en-US")}${decPart}`;
  });
}

function formatLevelValue(val: string | number | undefined, isIndex: boolean): string | null {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return null;
    return `${isIndex ? "" : "$"}${val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  const n = Number(val);
  if (!Number.isNaN(n)) {
    return `${isIndex ? "" : "$"}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return val;
}

export default function AISummaryCard({
  symbol,
  displayName,
  trend = "Neutral",
  momentum = "Neutral Momentum",
  support,
  resistance,
  risk = "Medium",
  volatility = "Medium",
  summary,
  keyPoints,
  recommendation = "HOLD",
  isIndex = false
}: AISummaryProps) {

  const getRecColor = (rec: string) => {
    const r = rec.toUpperCase();
    if (r.includes("BUY")) return "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
    if (r.includes("SELL")) return "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20";
    return "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20";
  };

  const getTrendColor = (val: string) => {
    const v = val.toLowerCase();
    if (v.includes("bull")) return "text-emerald-600 dark:text-emerald-400";
    if (v.includes("bear")) return "text-rose-600 dark:text-rose-400";
    return "text-slate-900 dark:text-white";
  };

  const getRiskColor = (val: string) => {
    const v = val.toLowerCase();
    if (v === "low") return "text-emerald-600 dark:text-emerald-400";
    if (v === "high") return "text-rose-600 dark:text-rose-400";
    return "text-amber-600 dark:text-amber-400";
  };

  const getMomentumColor = (val: string) => {
    const v = val.toLowerCase();
    if (v.includes("strong")) return "text-emerald-600 dark:text-emerald-400";
    if (v.includes("weak") || v.includes("soft")) return "text-rose-600 dark:text-rose-400";
    if (v.includes("recover")) return "text-amber-600 dark:text-amber-400";
    return "text-slate-900 dark:text-white";
  };

  const cleanLabel = displayName || symbol.replace(/^\^/, "");
  const formattedSupport = formatLevelValue(support, isIndex);
  const formattedResistance = formatLevelValue(resistance, isIndex);

  const normalizedMomentum = momentum.toLowerCase();
  const generatedSummary = formatTextNumbers(
    summary ||
    `${cleanLabel} shows ${normalizedMomentum} within a ${trend.toLowerCase()} trend structure${formattedSupport ? `, holding key support near ${formattedSupport}` : ""}. Short-term upside checkpoints sit near ${formattedResistance || "recent session highs"} under ${risk.toLowerCase()} risk and ${volatility.toLowerCase()} volatility.`
  );
  const formattedPoints = Array.isArray(keyPoints)
    ? keyPoints.slice(0, 3).map((pt) => formatTextNumbers(pt))
    : [];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#242424] p-4 sm:p-6 bg-white dark:bg-[#111111] shadow-xs transition-colors">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#242424] pb-3 mb-4 sm:mb-5">
        <h3 className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
          Sentiment &amp; Trend Overview
        </h3>
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border font-mono shrink-0 ${getRecColor(recommendation)}`}>
          {recommendation}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-[#141414] rounded-xl border border-slate-200/80 dark:border-[#242424] min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">Trend Alignment</span>
          <div className={`text-xs sm:text-sm font-bold font-sans mt-1 ${getTrendColor(trend)}`}>
            {trend}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-[#141414] rounded-xl border border-slate-200/80 dark:border-[#242424] min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">Momentum Signal</span>
          <div className={`text-xs sm:text-sm font-bold font-sans mt-1 ${getMomentumColor(momentum)}`}>
            {momentum}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-[#141414] rounded-xl border border-slate-200/80 dark:border-[#242424] min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">Support Base</span>
          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 font-mono mt-1">
            {formattedSupport || "N/A"}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-[#141414] rounded-xl border border-slate-200/80 dark:border-[#242424] min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">Resistance Target</span>
          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 font-mono mt-1">
            {formattedResistance || "N/A"}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-[#141414] rounded-xl border border-slate-200/80 dark:border-[#242424] min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">Risk Profile</span>
          <div className={`text-xs sm:text-sm font-bold font-sans mt-1 ${getRiskColor(risk)}`}>
            {risk}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-[#141414] rounded-xl border border-slate-200/80 dark:border-[#242424] min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">Volatility Level</span>
          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 font-sans mt-1">
            {volatility}
          </div>
        </div>
      </div>

      <div className="mt-4 sm:mt-5 pt-4 sm:pt-5 border-t border-slate-100 dark:border-[#242424] space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Outlook Summary</h4>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {generatedSummary}
        </p>
        {formattedPoints.length > 0 && (
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
            {formattedPoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0 mt-1.5" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
