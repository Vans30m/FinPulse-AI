import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

interface EndpointItem {
  method: "GET" | "POST" | "DELETE" | "PATCH";
  path: string;
  auth: "Public" | "Bearer JWT";
  description: string;
}

interface EndpointGroup {
  title: string;
  subtitle: string;
  endpoints: EndpointItem[];
}

export default function ApiDocumentation() {
  const endpointGroups: EndpointGroup[] = [
    {
      title: "Market Data & Fundamentals",
      subtitle: "Global quotes, historical OHLCV charts, financial statements, and technical indicators.",
      endpoints: [
        {
          method: "GET",
          path: "/api/search?q={query}",
          auth: "Public",
          description: "Search equities, ETFs, currencies, digital assets, and indices by ticker or name.",
        },
        {
          method: "GET",
          path: "/api/asset-details/:symbol",
          auth: "Public",
          description: "Returns quote summary, company profile, analyst targets, calendar events, and ownership.",
        },
        {
          method: "GET",
          path: "/api/charts/:symbol",
          auth: "Public",
          description: "Historical OHLCV candlestick series for interactive charting across timeframes.",
        },
        {
          method: "GET",
          path: "/api/fundamentals/:symbol",
          auth: "Public",
          description: "Quarterly and annual income statement, balance sheet, cash flow, and valuation ratios.",
        },
        {
          method: "GET",
          path: "/api/technical/:symbol",
          auth: "Public",
          description: "Technical indicators including RSI, MACD signal, trend status, and beta.",
        },
        {
          method: "GET",
          path: "/api/screener/global",
          auth: "Public",
          description: "Global equity screener dataset with market cap, P/E, ROE, ROCE, and sector filters.",
        },
        {
          method: "GET",
          path: "/api/global-indices",
          auth: "Public",
          description: "Live snapshots for major North American, European, and Asia-Pacific market indices.",
        },
      ],
    },
    {
      title: "News & Market Pulse",
      subtitle: "Curated market headlines, sentiment gauges, and macro calendars.",
      endpoints: [
        {
          method: "GET",
          path: "/api/news",
          auth: "Public",
          description: "Aggregated global financial news feed across equities, macro, and markets.",
        },
        {
          method: "GET",
          path: "/api/company-news/:symbol",
          auth: "Public",
          description: "Recent news articles and coverage for a specific asset symbol.",
        },
        {
          method: "GET",
          path: "/api/ai/global-market-pulse",
          auth: "Public",
          description: "Cross-market breadth summary and session momentum snapshot.",
        },
        {
          method: "GET",
          path: "/api/ai/fear-greed",
          auth: "Public",
          description: "Current market sentiment index reading and component breakdown.",
        },
      ],
    },
    {
      title: "Portfolio & Watchlists",
      subtitle: "Authenticated endpoints for managing holdings, benchmarks, and saved watchlists.",
      endpoints: [
        {
          method: "GET",
          path: "/api/portfolio/holdings",
          auth: "Bearer JWT",
          description: "List active and closed portfolio positions with live valuation and P&L.",
        },
        {
          method: "POST",
          path: "/api/portfolio/holdings",
          auth: "Bearer JWT",
          description: "Add a new asset position to the authenticated user's portfolio.",
        },
        {
          method: "GET",
          path: "/api/portfolio/benchmark-comparison",
          auth: "Bearer JWT",
          description: "Compare portfolio returns, volatility, and Sharpe metrics against global benchmarks.",
        },
        {
          method: "GET",
          path: "/api/watchlists",
          auth: "Bearer JWT",
          description: "Retrieve all saved watchlists and their tracked symbols.",
        },
        {
          method: "POST",
          path: "/api/watchlists/:listId/items",
          auth: "Bearer JWT",
          description: "Add a ticker symbol to an existing watchlist.",
        },
      ],
    },
  ];

  const methodBadgeClass = (method: EndpointItem["method"]) => {
    switch (method) {
      case "GET":
        return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20";
      case "POST":
        return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20";
      case "DELETE":
        return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20";
      case "PATCH":
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20";
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-10">
      {/* Intro Header */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 sm:p-10 shadow-sm">
        <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
          Developer Reference
        </span>
        <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
          FinPulse AI REST API
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
          Build integrations with FinPulse AI global market quotes, financial statements, technical indicators, watchlists, and portfolio analytics.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href="mailto:afinpulse@gmail.com"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white text-xs font-semibold transition-colors"
          >
            <span>Request API Access</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 hover:bg-slate-100 dark:bg-[#161616] dark:hover:bg-[#1c1c1c] text-slate-700 dark:text-neutral-200 text-xs font-semibold transition-colors"
          >
            <span>Contact Support</span>
          </Link>
        </div>
      </section>

      {/* Auth & Rate Limits */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm space-y-2">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
              01
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Authentication
            </h2>
          </div>
          <p className="text-xs sm:text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed pl-6">
            Protected routes require a session token in the{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#161616] text-slate-800 dark:text-neutral-200 font-mono text-[11px]">
              Authorization: Bearer &lt;token&gt;
            </code>{" "}
            header. Public market endpoints require no credentials.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm space-y-2">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
              02
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Response Format & Rate Limits
            </h2>
          </div>
          <p className="text-xs sm:text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed pl-6">
            All endpoints return UTF-8{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#161616] text-slate-800 dark:text-neutral-200 font-mono text-[11px]">
              application/json
            </code>{" "}
            with standard HTTP status codes (<code className="font-mono text-[11px]">200</code>,{" "}
            <code className="font-mono text-[11px]">401</code>,{" "}
            <code className="font-mono text-[11px]">429</code>). Per-IP rate limits apply across search, auth, and market routes.
          </p>
        </div>
      </section>

      {/* Endpoint Reference */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Core Endpoints
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-1">
            Primary REST routes exposed by the FinPulse AI backend service.
          </p>
        </div>

        <div className="space-y-5">
          {endpointGroups.map((group) => (
            <div
              key={group.title}
              className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] shadow-sm overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#242424]">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {group.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  {group.subtitle}
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-[#1f1f1f]">
                {group.endpoints.map((ep) => (
                  <div
                    key={ep.path}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold font-mono border ${methodBadgeClass(
                            ep.method
                          )}`}
                        >
                          {ep.method}
                        </span>
                        <code className="text-xs font-mono font-semibold text-slate-900 dark:text-neutral-100 break-all">
                          {ep.path}
                        </code>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-neutral-400">
                        {ep.description}
                      </p>
                    </div>
                    <span className="self-start sm:self-center shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] text-slate-600 dark:text-neutral-300">
                      {ep.auth}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Example Request */}
      <section className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-5 sm:p-6 shadow-sm space-y-3">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
          Example Request
        </h2>
        <pre className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-950 text-slate-100 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
          {`curl -s "https://finpulse-app.afinpulse.workers.dev/api/asset-details/AAPL" \\
  -H "Accept: application/json"`}
        </pre>
      </section>
    </div>
  );
}
