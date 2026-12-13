export default function CookiePolicy() {
  const sections = [
    {
      num: "01",
      title: "How FinPulse AI Uses Browser Storage",
      points: [
        "FinPulse AI uses browser cookies and local storage to keep your session signed in, remember display preferences, and load your workspace reliably.",
        "We do not sell browsing activity or use third-party advertising trackers.",
      ],
    },
    {
      num: "02",
      title: "Essential Storage & Session State",
      points: [
        "Authentication tokens (JWT) and device verification flags that keep your account signed in across page reloads.",
        "UI preferences such as light or dark theme, active currency display, and chart/screener view settings.",
        "Temporary paper-trading or form state stored locally before syncing with your account.",
      ],
    },
    {
      num: "03",
      title: "Third-Party Authentication Cookies",
      points: [
        "If you choose to sign in with Google, Google Identity Services may set strictly necessary authentication cookies governed by Google's privacy policy.",
        "Standard email/password login relies only on first-party session tokens.",
      ],
    },
    {
      num: "04",
      title: "Managing or Clearing Storage",
      points: [
        "You can clear cookies and local storage anytime through your browser's privacy settings.",
        "Clearing essential storage will sign you out of your active session and reset local theme or layout preferences.",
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
          Cookie Policy
        </h1>
        <p className="mt-2 text-xs font-medium text-slate-500 dark:text-neutral-400">
          Last updated: October 2026
        </p>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          Details on the essential cookies and local storage keys FinPulse AI uses to run your workspace.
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
