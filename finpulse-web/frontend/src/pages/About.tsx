import { Globe, LineChart, Briefcase, ShieldCheck, ArrowUpRight, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function About() {
  const team = [
    {
      name: "Vansh Thakur",
      initials: "VT",
      url: "https://vanshthakur.me",
    },
    {
      name: "Tanish Mehta",
      initials: "TM",
      url: "https://tanishmehta.me",
    },
  ];

  const pillars = [
    {
      icon: Globe,
      title: "Global Market Coverage",
      description:
        "Follow equities, ETFs, currencies, digital assets, and major market indices across North America, Europe, and Asia-Pacific from one workspace.",
    },
    {
      icon: LineChart,
      title: "Fundamentals & Charting",
      description:
        "Inspect interactive price charts, quarterly financial statements, valuation multiples, analyst estimates, and ownership breakdowns side by side.",
    },
    {
      icon: Briefcase,
      title: "Multi-Currency Portfolios",
      description:
        "Monitor live holdings, realized P&L, and benchmark comparisons in your preferred currency, or test ideas in the paper trading sandbox.",
    },
    {
      icon: ShieldCheck,
      title: "Session & Account Security",
      description:
        "Protected with JWT authentication, 6-digit device PIN verification, and per-device session controls you can revoke anytime.",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-10">
      {/* Intro Header */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 sm:p-10 shadow-sm">
        <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
          About FinPulse
        </span>
        <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight max-w-3xl">
          A clear workspace for global market research and portfolio tracking.
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          FinPulse brings live quotes, financial statements, watchlists, and portfolio analytics together so investors anywhere in the world can research markets without noisy clutter.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to="/pulse"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            <span>Explore Market Pulse</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/screener"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 hover:bg-slate-100 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] text-slate-700 dark:text-neutral-200 text-xs font-semibold transition-colors"
          >
            <span>Open Stock Screener</span>
          </Link>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Built for everyday research
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-1">
            Practical tools designed around speed, clean numbers, and international market access.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm flex items-start gap-4"
              >
                <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-[#161616] border border-blue-100 dark:border-[#242424] text-blue-600 dark:text-blue-400 shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Creators Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Creators
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-1">
              Designed and built by the FinPulse engineering team.
            </p>
          </div>
          <a
            href="mailto:afinpulse@gmail.com"
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            afinpulse@gmail.com
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {team.map((member) => (
            <a
              key={member.name}
              href={member.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] hover:border-blue-500/40 dark:hover:border-blue-500/40 p-5 shadow-sm flex items-center justify-between gap-4 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-10 w-10 rounded-lg bg-slate-100 dark:bg-[#161616] border border-slate-200 dark:border-[#242424] flex items-center justify-center text-xs font-bold text-slate-700 dark:text-neutral-200 shrink-0">
                  {member.initials}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                    {member.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                    {member.url.replace(/^https?:\/\//, "")}
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-colors" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
