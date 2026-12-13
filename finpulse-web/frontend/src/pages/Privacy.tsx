export default function Privacy() {
  const sections = [
    {
      num: "01",
      title: "Information We Collect",
      intro:
        "We collect only the information needed to run your FinPulse AI workspace and keep your account secure:",
      points: [
        "Account details such as your name, email address, and Google OAuth profile identifier if you sign in with Google.",
        "Security credentials including your hashed password, hashed 6-digit device PIN, and active session metadata (device label, browser, and last active timestamp).",
        "Workspace data you create, including watchlists, portfolio holdings, closed trade P&L records, paper trading positions, and currency or theme preferences.",
        "Basic request logs used for rate limiting, error diagnostics, and protecting the API from abuse.",
      ],
    },
    {
      num: "02",
      title: "How We Use Your Data",
      intro:
        "Your information is used strictly to operate and improve the platform experience:",
      points: [
        "Authenticating your sessions and verifying new devices with OTP or PIN checks.",
        "Calculating portfolio valuations, benchmark comparisons, and watchlist updates in your chosen currency.",
        "Delivering account recovery emails, OTP codes, and optional market digest subscriptions you opt into.",
        "We do not sell, rent, or monetize your personal information, watchlists, or portfolio positions.",
      ],
    },
    {
      num: "03",
      title: "Third-Party Services & External Links",
      intro:
        "FinPulse AI connects with external market data feeds, public financial news RSS sources, and Google Identity services:",
      points: [
        "Market quotes, financial statements, and news headlines are fetched from third-party data providers.",
        "Clicking an external news article or creator link opens a third-party site governed by its own privacy policy.",
      ],
    },
    {
      num: "04",
      title: "Data Security, Retention & Your Rights",
      intro:
        "You remain in control of your stored workspace data at all times:",
      points: [
        "Sessions use signed JWT tokens and can be reviewed or revoked individually from your Profile page.",
        "You may request a copy of your account data or permanent deletion of your profile, watchlists, and portfolio records at any time.",
        "For privacy or data deletion requests, email afinpulse@gmail.com from your registered address.",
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
          Privacy Policy
        </h1>
        <p className="mt-2 text-xs font-medium text-slate-500 dark:text-neutral-400">
          Last updated: August 15, 2026
        </p>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          This policy explains what data FinPulse AI collects, how it is used to power your research and portfolio workspace, and how you can manage or delete it.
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
            <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed sm:pl-7">
              {section.intro}
            </p>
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

      {/* Contact Note */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm">
        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
          Questions or data deletion requests can be sent to{" "}
          <a
            href="mailto:afinpulse@gmail.com"
            className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            afinpulse@gmail.com
          </a>
          .
        </p>
      </section>
    </div>
  );
}
