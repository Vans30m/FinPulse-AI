import { TrendingUp, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";

interface StatisticCardProps {
  icon?: React.ReactNode;
  title: string;
  value: string | number;
  change?: string | number;
  isPositive?: boolean;
  delayIndex?: number;
}

export default function StatisticCard({
  title,
  value,
  change,
  isPositive = true,
  delayIndex = 0
}: StatisticCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: delayIndex * 0.04 }}
      className="profile-stat-card group rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-3 sm:p-4 md:p-5 hover:border-slate-300 dark:hover:border-[#333333] transition-colors flex flex-col justify-between gap-1.5 sm:gap-2 shadow-xs"
    >
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 truncate" title={title}>
          {title}
        </p>
        {change !== undefined && (
          <span className={`hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono items-center gap-0.5 shrink-0 ${
            isPositive
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
          }`}>
            {isPositive ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
            {change}
          </span>
        )}
      </div>

      <div className="min-w-0">
        <h4 className="text-sm sm:text-xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight truncate" title={String(value)}>
          {value}
        </h4>
        {change !== undefined && (
          <span className={`sm:hidden inline-flex items-center gap-1 text-[10px] font-bold font-mono mt-0.5 ${
            isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
          }`}>
            {isPositive ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
            {change}
          </span>
        )}
      </div>
    </motion.div>
  );
}
