import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function Contact() {
  const topics = [
    {
      num: "01",
      title: "Account & PIN Recovery",
      description:
        "Help with 6-digit device PIN resets, OTP delivery issues, Google sign-in linking, or revoking active sessions.",
    },
    {
      num: "02",
      title: "Market Data & Screener",
      description:
        "Report missing tickers, delayed quotes, chart gaps, or currency conversion discrepancies across global exchanges.",
    },
    {
      num: "03",
      title: "Portfolio & Exports",
      description:
        "Questions about realized P&L tracking, benchmark comparisons, paper trading sync, or PDF and CSV exports.",
    },
    {
      num: "04",
      title: "API & Integrations",
      description:
        "Guidance on endpoint usage, authentication tokens, rate limits, or requesting credentials for external integrations.",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-10">
      {/* Intro Header */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 sm:p-10 shadow-sm">
        <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
          Contact Support
        </span>
        <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight max-w-2xl">
          Get help from the FinPulse AI team.
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          Reach out for account and session troubleshooting, market data questions, bug reports, or API access inquiries.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href="mailto:afinpulse@gmail.com"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white text-xs font-semibold transition-colors"
          >
            <span>Email Support</span>
          </a>
          <Link
            to="/api-docs"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 hover:bg-slate-100 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] text-slate-700 dark:text-neutral-200 text-xs font-semibold transition-colors"
          >
            <span>View API Documentation</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Direct Channels & Location */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm space-y-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Support Desk
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Direct email for users and developers
            </p>
          </div>

          <ul className="space-y-2 pt-1 text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0" />
              <span>
                Email:{" "}
                <a
                  href="mailto:afinpulse@gmail.com"
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  afinpulse@gmail.com
                </a>
              </span>
            </li>
            <li className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-neutral-400">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0" />
              <span>Typical response within 1–2 business days (Mon–Fri, 09:30–18:30 IST)</span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm space-y-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Office Location
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Engineering & operations
            </p>
          </div>

          <div className="pt-1 text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-white">FinPulse AI</p>
            <p>Sector 16, Panchkula, Haryana, India</p>
          </div>
        </div>
      </section>

      {/* Common Topics */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            What we can help with
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-1">
            Common support areas covered by the team.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {topics.map((topic) => (
            <div
              key={topic.title}
              className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm space-y-2"
            >
              <div className="flex items-baseline gap-2.5">
                <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
                  {topic.num}
                </span>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {topic.title}
                </h3>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed pl-6">
                {topic.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Before Writing Note */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
          Helpful details to include in your email
        </h2>
        <ul className="mt-2.5 space-y-2 text-xs sm:text-[13px] text-slate-600 dark:text-neutral-400">
          <li className="flex items-start gap-2.5">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0" />
            <span>The email address associated with your FinPulse AI account (never share your password or PIN).</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0" />
            <span>The ticker symbol, page URL, or browser console error if you are reporting a data or UI issue.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-neutral-500 shrink-0" />
            <span>Whether the issue appears on desktop or mobile view, and in light or dark mode.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
