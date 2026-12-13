import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { fetchGlobalMarkets } from "../services/marketService";

import AIMarketSentiment from "../features/dashboard/components/AIMarketSentiment";
import { GlobalMarketClock } from "../features/dashboard/components/GlobalMarketClock";
import FearGreedIndex from "../features/dashboard/components/FearGreedIndex";
import AIPickOfTheDay from "../features/dashboard/components/AIPickOfTheDay";
import MarketScreeners from "../features/dashboard/components/MarketScreeners";
import InvestmentCalculator from "../features/dashboard/components/InvestmentCalculator";
import AlertsTimeline from "../features/dashboard/components/AlertsTimeline";
import MarketCompass from "../features/dashboard/components/MarketCompass";

export default function Pulse() {
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.prefetchQuery({
      queryKey: ["globalMarkets"],
      queryFn: fetchGlobalMarkets,
    });
  }, [queryClient]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
    >
      <div className="space-y-5 sm:space-y-8 w-full max-w-7xl mx-auto px-0 sm:px-2 md:px-1 relative animate-fadeIn">

        {/* Page Header (Aligned with Watchlists, Portfolio, Performance, Compare, News) */}
        <div className="flex flex-col gap-1 border-b border-slate-100 dark:border-[#242424] pb-3 sm:pb-4">
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-display">
            Market Pulse
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-neutral-400">
            Global market sentiment, sector momentum, top movers, and live macro indicators.
          </p>
        </div>

        {/* ── 1. MARKET SUMMARY & GLOBAL PULSE (Merged Hero) ── */}
        <section aria-label="Market Summary">
          <AIMarketSentiment />
        </section>

        {/* ── 2. GLOBAL TOP MOVERS ── */}
        <section aria-label="Global Top Movers">
          <MarketScreeners />
        </section>

        {/* ── 3. RISK & PSYCHOLOGY ── */}
        <section aria-label="Risk and Market Psychology" className="space-y-5 sm:space-y-8">
          <FearGreedIndex />
          <div className="hidden md:block">
            <MarketCompass />
          </div>
          <AIPickOfTheDay />
        </section>

        {/* ── 4. GLOBAL MARKET CLOCK ── */}
        <section aria-label="Global Market Clock">
          <GlobalMarketClock />
        </section>

        {/* ── 5. NEWS & CALCULATOR ── */}
        <section aria-label="News and Wealth Calculator">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-stretch">
            <div className="h-auto lg:h-[600px]">
              <AlertsTimeline fullPage={true} linkToNewsPage={true} />
            </div>
            <div className="h-auto lg:h-[600px]">
              <InvestmentCalculator />
            </div>
          </div>
        </section>

      </div>
    </motion.div>
  );
}

