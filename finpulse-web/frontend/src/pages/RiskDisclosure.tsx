export default function RiskDisclosure() {
  const sections = [
    {
      num: "01",
      title: "Informational & Educational Purpose Only",
      points: [
        "FinPulse AI provides market quotes, charts, financial statements, news summaries, and portfolio tracking tools solely for informational and educational use.",
        "FinPulse AI is not a registered investment advisor, broker-dealer, or tax/legal advisor in any jurisdiction.",
        "Nothing displayed on this platform constitutes a recommendation, solicitation, or offer to buy or sell any financial instrument.",
      ],
    },
    {
      num: "02",
      title: "Market Volatility & Capital Risk",
      points: [
        "Investing in global equities, ETFs, currencies, and digital assets carries substantial risk, including the possible loss of some or all invested capital.",
        "Historical returns, rolling CAGR calculations, and backtested or benchmark comparisons do not guarantee future performance.",
      ],
    },
    {
      num: "03",
      title: "Data Accuracy & Provider Latency",
      points: [
        "Market prices, valuation ratios, analyst targets, and calendar dates are sourced from third-party market data providers and may be delayed, incomplete, or subject to revision.",
        "Always cross-check critical figures against primary exchange filings or official issuer disclosures.",
      ],
    },
    {
      num: "04",
      title: "Paper Trading & Simulated Analytics",
      points: [
        "Virtual portfolios, paper trading orders, and simulated P&L figures are illustrative tools.",
        "Simulated results do not account for live order-book liquidity, slippage, brokerage commissions, currency conversion spreads, or local taxes.",
      ],
    },
    {
      num: "05",
      title: "Independent Advice",
      points: [
        "Consult a qualified, locally licensed financial advisor before making any investment, tax, or asset-allocation decision.",
      ],
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-8">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 sm:p-10 shadow-sm">
        <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
          Legal
        </span>
        <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Risk Disclosure
        </h1>
        <p className="mt-2 text-xs font-medium text-slate-500 dark:text-neutral-400">
          Please read carefully before acting on market information
        </p>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          Important disclosures regarding market risk, third-party data limitations, and the educational nature of FinPulse AI tools.
        </p>
      </section>

      {/* Numbered Sections */}
      <div className="space-y-4">
        {sections.map((section) => (
          <section
            key={section.num}
            className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-7 shadow-sm space-y-3"
          >
            <div className="flex items-baseline gap-3">
              <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
                {section.num}
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {section.title}
              </h2>
            </div>
            <ul className="space-y-2 sm:pl-7 text-xs sm:text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed">
              {section.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
