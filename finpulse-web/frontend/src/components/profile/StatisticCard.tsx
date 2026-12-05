import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";

interface StatisticCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  change?: string | number;
  isPositive?: boolean;
  delayIndex?: number;
}

export default function StatisticCard({
  icon,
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
      className="profile-stat-card group rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-4 sm:p-5 hover:border-slate-300 dark:hover:border-[#333333] transition-colors"
    >
      <div className="flex flex-col justify-between h-full gap-3 sm:gap-4">
        {/* Top Row: Icon & Status Badge */}
        <div className="flex items-center justify-between w-full gap-2">
          <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#171717] border border-slate-200/80 dark:border-[#242424] text-slate-700 dark:text-slate-300 shrink-0">
            {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: 'h-4 w-4 sm:h-5 sm:w-5' })}
          </div>
          
          {change !== undefined && (
            <span className={`px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold font-mono border flex items-center gap-1 shrink-0 ${
              isPositive
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
            }`}>
              {isPositive ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
              {change}
            </span>
          )}
        </div>

        {/* Bottom Row: Title & Value */}
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-neutral-400 truncate" title={title}>
            {title}
          </p>
          <h4 className="text-base sm:text-xl font-black text-slate-900 dark:text-white mt-1 font-mono tracking-tight truncate" title={String(value)}>
            {value}
          </h4>
        </div>
      </div>
    </motion.div>
  );
}
