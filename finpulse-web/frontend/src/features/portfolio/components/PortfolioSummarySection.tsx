import { memo } from "react";
import { motion } from "framer-motion";
import {
  Banknote,
  CircleDollarSign,
  CreditCard,
  Landmark,
  Percent,
  PiggyBank,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";

export type PortfolioSummaryMetric = {
  id: string;
  title: string;
  value: number;
  format: "currency" | "percent" | "number";
  helperText: string;
  trendLabel: string;
  isPositive: boolean;
  iconKey: PortfolioSummaryIconKey;
  actionLabel?: string;
  onClick?: () => void;
};

export type PortfolioSummaryIconKey =
  | "invested"
  | "portfolio"
  | "today"
  | "total"
  | "return"
  | "cash"
  | "power"
  | "margin";

interface Props {
  metrics: PortfolioSummaryMetric[];
  currencySymbol: string;
  loading?: boolean;
}

const SUMMARY_ICON_MAP: Record<PortfolioSummaryIconKey, LucideIcon> = {
  invested: Wallet,
  portfolio: CircleDollarSign,
  today: TrendingUp,
  total: Banknote,
  return: Percent,
  cash: PiggyBank,
  power: CreditCard,
  margin: Landmark,
};

function PortfolioSummarySection({ metrics, currencySymbol, loading = false }: Props) {
  return (
    <section className="glass-panel p-3.5 sm:p-5 relative overflow-hidden">
      <div className="mb-4">
        <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Portfolio Summary</h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#141414] p-3.5 animate-pulse">
              <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-[#1C1C1C] mb-3" />
              <div className="h-3 w-20 rounded bg-slate-200 dark:bg-[#1C1C1C] mb-2" />
              <div className="h-6 w-28 rounded bg-slate-200 dark:bg-[#1C1C1C]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
          {metrics.map((metric, index) => {
            const Icon = SUMMARY_ICON_MAP[metric.iconKey];
            const accentClass = metric.iconKey === "today" || metric.iconKey === "total"
              ? "text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
              : metric.iconKey === "return"
                ? "text-amber-500 dark:text-amber-400 bg-amber-500/10 border-amber-500/20"
                : metric.iconKey === "cash" || metric.iconKey === "power"
                  ? "text-orange-500 dark:text-orange-400 bg-orange-500/10 border-orange-500/20"
                  : "text-blue-600 dark:text-blue-400 bg-blue-600/10 dark:bg-blue-400/15 border-blue-600/20 dark:border-blue-400/25";

            return (
              <motion.article
                key={metric.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04, duration: 0.25, ease: "easeOut" }}
                onClick={metric.onClick}
                className={`group relative overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] p-3.5 sm:p-4 transition-colors ${
                  metric.onClick ? "cursor-pointer hover:border-blue-500/40 dark:hover:border-blue-500/40" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${accentClass}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  {metric.actionLabel && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 group-hover:underline">
                      {metric.actionLabel}
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">{metric.title}</p>
                  {(() => {
                    const isPLMetric = ["today-pnl", "total-pnl", "overall-return", "booked-pnl"].includes(metric.id);
                    const colorClass = isPLMetric
                      ? metric.isPositive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-500"
                      : "text-slate-900 dark:text-white";
                    const signPrefix = isPLMetric ? (metric.isPositive ? "+" : "-") : "";

                    return (
                      <div className={`mt-1 text-sm sm:text-lg xl:text-xl font-black tracking-tight ${colorClass} truncate`}>
                        {metric.format === "currency" ? (
                          <AnimatedNumber value={metric.value} prefix={signPrefix + currencySymbol} decimals={2} className="font-black" />
                        ) : metric.format === "percent" ? (
                          <AnimatedNumber value={metric.value} prefix={signPrefix} suffix="%" decimals={2} className="font-black" />
                        ) : (
                          <AnimatedNumber value={metric.value} prefix={signPrefix} decimals={0} className="font-black" />
                        )}
                      </div>
                    );
                  })()}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default memo(PortfolioSummarySection);