import { Globe, Users, Target, ShieldCheck } from "lucide-react";

export default function About() {
  const team = [
    { name: "Vansh Thakur", url: "https://vanshthakur.me" },
    { name: "Tanish Mehta", url: "https://tanishmehta.me" }
  ];

  return (
    <div className="space-y-12">
      {/* Hero / Value Statement */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Our Mission
        </h1>
        <p className="text-lg text-slate-500 dark:text-slate-400">
          Market data, portfolio tracking, and fundamental research built for everyday investors.
        </p>
      </div>

      {/* Grid of Values */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 space-y-4 text-center shadow-sm">
          <div className="mx-auto p-3 rounded-xl bg-blue-50 dark:bg-[#161616] text-blue-600 dark:text-blue-400 w-12 h-12 flex items-center justify-center">
            <Target className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white">Clear Market Context</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Track price trends, analyst estimates, and key catalysts without sifting through cluttered terminals.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 space-y-4 text-center shadow-sm">
          <div className="mx-auto p-3 rounded-xl bg-blue-50 dark:bg-[#161616] text-blue-600 dark:text-blue-400 w-12 h-12 flex items-center justify-center">
            <Globe className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white">Domestic &amp; Global Coverage</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Follow NSE, BSE, and major US equities and indices together from a single workspace.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 space-y-4 text-center shadow-sm">
          <div className="mx-auto p-3 rounded-xl bg-blue-50 dark:bg-[#161616] text-blue-600 dark:text-blue-400 w-12 h-12 flex items-center justify-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white">Account Security</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Protected with JWT authentication, device PIN verification, and active session controls.
          </p>
        </div>
      </div>

      {/* Creators Section */}
      <div className="space-y-6 mt-16">
        <h2 className="text-2xl font-bold text-center text-slate-900 dark:text-white flex items-center justify-center gap-2">
          <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          Creators
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {team.map((t, idx) => (
            <a
              key={idx}
              href={t.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-6 text-center hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-colors border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] rounded-xl shadow-sm block cursor-pointer"
            >
              <h3 className="text-lg font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors">{t.name}</h3>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
