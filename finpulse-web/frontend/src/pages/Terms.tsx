export default function Terms() {
  const sections = [
    {
      num: "01",
      title: "Scope of Service",
      points: [
        "FinPulse AI provides global market quotes, interactive charts, financial statement views, stock screening, news aggregation, and portfolio tracking tools.",
        "All figures, comparisons, and analytics on the platform are provided for informational and educational purposes only.",
        "By accessing the web application or API endpoints, you agree to follow these Terms of Service.",
      ],
    },
    {
      num: "02",
      title: "Accounts & Session Security",
      points: [
        "You are responsible for maintaining accurate account information and safeguarding your password, OTP codes, and 6-digit device PIN.",
        "You may inspect and revoke active device sessions at any time from your Profile settings.",
        "Notify us promptly at afinpulse@gmail.com if you suspect unauthorized access to your account.",
      ],
    },
    {
      num: "03",
      title: "Acceptable Use & Rate Limits",
      points: [
        "Do not use automated scrapers, bots, or bulk extraction scripts to mirror market datasets, screener tables, or news feeds.",
        "API and search endpoints enforce per-IP rate limits to keep market data responsive for all users; excessive requests may be throttled or blocked.",
        "Do not attempt to bypass authentication checks, probe internal infrastructure, or interfere with service availability.",
      ],
    },
    {
      num: "04",
      title: "Intellectual Property & Third-Party Data",
      points: [
        "The FinPulse AI interface, layout, exported report templates, and application code are the property of FinPulse AI.",
        "Underlying market prices, company fundamentals, and third-party news articles remain the property of their respective exchanges and publishers.",
      ],
    },
    {
      num: "05",
      title: "Changes & Termination",
      points: [
        "We may update features, data sources, or these terms as the platform evolves.",
        "We reserve the right to suspend or terminate accounts or API access involved in abusive traffic, scraping, or policy violations.",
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
          Terms of Service
        </h1>
        <p className="mt-2 text-xs font-medium text-slate-500 dark:text-neutral-400">
          Last updated: June 26, 2026
        </p>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          Rules and guidelines governing use of the FinPulse AI web platform, portfolio tools, and REST API.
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
