import { useState, useMemo } from 'react';
import { TrendingUp } from 'lucide-react';

const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', locale: 'en-IN' },
  { code: 'USD', symbol: '$', locale: 'en-US' },
  { code: 'EUR', symbol: '€', locale: 'en-US' },
  { code: 'GBP', symbol: '£', locale: 'en-GB' },
] as const;

export default function InvestmentCalculator() {
  const [isSip, setIsSip] = useState(true);
  const [currencyCode, setCurrencyCode] = useState<(typeof CURRENCY_OPTIONS)[number]['code']>('INR');

  const activeCurrency = CURRENCY_OPTIONS.find((c) => c.code === currencyCode) || CURRENCY_OPTIONS[0];

  // Use string states to allow natural typing, clearing, and backspacing
  const [amountStr, setAmountStr] = useState('5000');
  const [rateStr, setRateStr] = useState('12');
  const [yearsStr, setYearsStr] = useState('10');

  // Convert string values to non-negative numbers for calculation
  const amount = useMemo(() => Math.max(0, parseFloat(amountStr) || 0), [amountStr]);
  const rate = useMemo(() => Math.max(0, parseFloat(rateStr) || 0), [rateStr]);
  const years = useMemo(() => Math.max(0, parseFloat(yearsStr) || 0), [yearsStr]);

  // Calculate Returns based on SIP or Lumpsum formulas
  const results = useMemo(() => {
    const safeAmount = Math.max(0, amount);
    const safeRate = Math.max(0, rate);
    const safeYears = Math.max(0, years);

    let totalInvested = 0;
    let totalValue = 0;

    if (isSip) {
      // SIP Calculation (annuity due): P × ({[1 + i]^n - 1} / i) × (1 + i)
      const monthlyRate = safeRate / 12 / 100;
      const months = Math.max(0, Math.round(safeYears * 12));
      totalInvested = safeAmount * months;
      if (months === 0 || safeAmount === 0) {
        totalValue = 0;
      } else if (monthlyRate === 0) {
        totalValue = totalInvested;
      } else {
        totalValue =
          safeAmount *
          ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) *
          (1 + monthlyRate);
      }
    } else {
      // Lumpsum Calculation: P(1 + r/100)^t
      totalInvested = safeAmount;
      totalValue = safeYears === 0 ? safeAmount : safeAmount * Math.pow(1 + safeRate / 100, safeYears);
    }

    const roundedInvested = Math.round(totalInvested);
    const safeTotal = Number.isFinite(totalValue) ? Math.max(totalValue, totalInvested) : totalInvested;
    const roundedTotal = Math.round(safeTotal);
    // Derive returns from rounded totals so Invested + Est. Returns === Total Value
    const roundedReturns = Math.max(0, roundedTotal - roundedInvested);

    const returnsSharePercentage = roundedTotal > 0 ? (roundedReturns / roundedTotal) * 100 : 0;
    const investedPercentage = roundedTotal > 0 ? 100 - returnsSharePercentage : 100;
    const totalReturnPercentage = roundedInvested > 0 ? (roundedReturns / roundedInvested) * 100 : 0;
    const multiplier = roundedInvested > 0 ? roundedTotal / roundedInvested : 0;

    // SVG Doughnut constants
    const radius = 60;
    const circumference = 2 * Math.PI * radius; // ~377
    const returnsStrokeOffset = circumference - (returnsSharePercentage / 100) * circumference;

    return {
      totalInvested: roundedInvested,
      estimatedReturns: roundedReturns,
      totalValue: roundedTotal,
      investedPercentage,
      returnsSharePercentage,
      totalReturnPercentage,
      multiplier,
      circumference,
      returnsStrokeOffset
    };
  }, [isSip, amount, rate, years]);

  // Format currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat(activeCurrency.locale, {
      style: 'currency',
      currency: activeCurrency.code,
      maximumFractionDigits: 0,
    }).format(value);
  };

  // UI change handlers
  const sanitizeDecimal = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const dotIndex = clean.indexOf('.');
    if (dotIndex === -1) return clean;
    return clean.slice(0, dotIndex + 1) + clean.slice(dotIndex + 1).replace(/\./g, '');
  };

  const handleAmountStrChange = (val: string) => {
    setAmountStr(sanitizeDecimal(val));
  };

  const handleRateStrChange = (val: string) => {
    setRateStr(sanitizeDecimal(val));
  };

  const handleYearsStrChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setYearsStr(clean);
  };

  const toggleSip = (sipMode: boolean) => {
    if (sipMode === isSip) return;
    setIsSip(sipMode);
    setAmountStr(sipMode ? '5000' : '25000');
  };

  const minAmount = isSip ? 500 : 5000;
  const maxAmount = isSip ? 1000000 : 10000000;
  const clampedAmountSlider = Math.min(maxAmount, Math.max(minAmount, amount));
  const clampedRateSlider = Math.min(30, Math.max(1, rate));
  const clampedYearsSlider = Math.min(40, Math.max(1, years));

  return (
    <>
      <style>{`
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type=number] {
          -moz-appearance: textfield;
        }
        /* Custom styled slider tracks */
        .premium-slider {
          -webkit-appearance: none;
          width: 100%;
          background: transparent;
        }
        .premium-slider:focus {
          outline: none;
        }
        /* Webkit runnable track */
        .premium-slider::-webkit-slider-runnable-track {
          width: 100%;
          height: 6px;
          cursor: pointer;
          background: #e2e8f0;
          border-radius: 9999px;
        }
        .dark .premium-slider::-webkit-slider-runnable-track {
          background: #262626;
        }
        /* Moz range track */
        .premium-slider::-moz-range-track {
          width: 100%;
          height: 6px;
          cursor: pointer;
          background: #e2e8f0;
          border-radius: 9999px;
        }
        .dark .premium-slider::-moz-range-track {
          background: #262626;
        }
        /* Webkit thumb */
        .premium-slider::-webkit-slider-thumb {
          height: 18px;
          width: 18px;
          border-radius: 50%;
          background: #2563eb;
          cursor: pointer;
          -webkit-appearance: none;
          margin-top: -6px;
          transition: transform 0.15s ease, background-color 0.15s ease;
        }
        .dark .premium-slider::-webkit-slider-thumb {
          background: #60a5fa;
        }
        .premium-slider::-webkit-slider-thumb:hover {
          transform: scale(1.12);
        }
        /* Moz thumb */
        .premium-slider::-moz-range-thumb {
          height: 18px;
          width: 18px;
          border-radius: 50%;
          background: #2563eb;
          cursor: pointer;
          border: none;
          transition: transform 0.15s ease, background-color 0.15s ease;
        }
        .dark .premium-slider::-moz-range-thumb {
          background: #60a5fa;
        }
        .premium-slider::-moz-range-thumb:hover {
          transform: scale(1.12);
        }
      `}</style>
      <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] shadow-xs h-full flex flex-col justify-between">

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-[#242424] shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
            Wealth Compound Calculator
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
            Project SIP and lump-sum compounding returns.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <select
            aria-label="Calculator currency"
            value={currencyCode}
            onChange={(e) => setCurrencyCode(e.target.value as (typeof CURRENCY_OPTIONS)[number]['code'])}
            className="h-8 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] px-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code}
              </option>
            ))}
          </select>

          {/* SIP / Lumpsum Toggle Switch */}
          <div className="flex bg-slate-100 dark:bg-[#161616] border border-slate-200 dark:border-[#242424] p-0.5 rounded-lg gap-0.5">
            <button
              type="button"
              onClick={() => toggleSip(true)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                isSip
                  ? 'bg-blue-600 dark:bg-blue-500 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              SIP
            </button>
            <button
              type="button"
              onClick={() => toggleSip(false)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                !isSip
                  ? 'bg-blue-600 dark:bg-blue-500 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              Lumpsum
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12 flex-1 items-center p-4 sm:p-5">
        {/* Left Side: Controls & Sliders */}
        <div className="lg:col-span-7 flex flex-col justify-around gap-5 h-full py-2 sm:py-4">
          {/* Amount Field */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider">
                {isSip ? 'Monthly Investment' : 'Total Investment'}
              </label>
              <div className="relative flex items-center max-w-[160px] rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] px-3 py-1.5 focus-within:border-blue-500 transition-colors">
                <span className="text-xs text-slate-400 dark:text-neutral-500 font-bold mr-1">{activeCurrency.symbol}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => handleAmountStrChange(e.target.value)}
                  className="w-full bg-transparent text-right font-mono font-bold text-sm text-blue-600 dark:text-blue-400 outline-none"
                  placeholder="0"
                />
              </div>
            </div>
            <input
              type="range"
              min={minAmount}
              max={maxAmount}
              step={isSip ? 500 : 5000}
              value={clampedAmountSlider}
              onChange={(e) => setAmountStr(e.target.value)}
              className="premium-slider"
            />
          </div>

          {/* Return Rate Field */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider">Expected Return Rate (p.a)</label>
              <div className="flex items-center max-w-[110px] rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] px-3 py-1.5 focus-within:border-blue-500 transition-colors">
                <input
                  type="text"
                  inputMode="decimal"
                  value={rateStr}
                  onChange={(e) => handleRateStrChange(e.target.value)}
                  className="w-full bg-transparent text-right font-mono font-bold text-sm text-blue-600 dark:text-blue-400 outline-none"
                  placeholder="0"
                />
                <span className="text-xs text-slate-400 dark:text-neutral-500 font-bold ml-1">%</span>
              </div>
            </div>
            <input
              type="range"
              min="1"
              max="30"
              step="0.1"
              value={clampedRateSlider}
              onChange={(e) => setRateStr(e.target.value)}
              className="premium-slider"
            />
          </div>

          {/* Time Period Field */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider">Time Period</label>
              <div className="flex items-center max-w-[110px] rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#161616] px-3 py-1.5 focus-within:border-blue-500 transition-colors">
                <input
                  type="text"
                  inputMode="numeric"
                  value={yearsStr}
                  onChange={(e) => handleYearsStrChange(e.target.value)}
                  className="w-full bg-transparent text-right font-mono font-bold text-sm text-blue-600 dark:text-blue-400 outline-none"
                  placeholder="0"
                />
                <span className="text-xs text-slate-400 dark:text-neutral-500 font-bold ml-1">Yr</span>
              </div>
            </div>
            <input
              type="range"
              min="1"
              max="40"
              step="1"
              value={clampedYearsSlider}
              onChange={(e) => setYearsStr(e.target.value)}
              className="premium-slider"
            />
          </div>
        </div>

        {/* Right Side: Results Card with SVG Doughnut Visualizer */}
        <div className="lg:col-span-5 h-full bg-slate-50/70 dark:bg-[#141414] rounded-lg p-4 sm:p-5 border border-slate-200 dark:border-[#242424] flex flex-col items-center justify-between relative overflow-hidden">
          {/* Doughnut SVG */}
          <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center my-2">
            <svg viewBox="0 0 150 150" className="w-36 h-36 transform -rotate-90 z-10">
              {/* Invested amount */}
              <circle
                cx="75"
                cy="75"
                r={60}
                fill="transparent"
                stroke="#64748b"
                strokeWidth="12"
                className="opacity-15 dark:opacity-25"
              />
              {/* Returns amount overlay */}
              <circle
                cx="75"
                cy="75"
                r={60}
                fill="transparent"
                stroke="#10b981"
                strokeWidth="12"
                strokeDasharray={results.circumference}
                strokeDashoffset={results.returnsStrokeOffset}
                strokeLinecap={results.returnsSharePercentage > 0 ? 'round' : 'butt'}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none text-center px-2">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-neutral-400 tracking-wider">Gain Share</span>
              <span className="text-xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                {results.returnsSharePercentage.toFixed(1)}%
              </span>
              <span className="text-[10px] font-medium text-slate-400 dark:text-neutral-500">of total value</span>
            </div>
          </div>

          {/* Capital Growth Multiplier & Total Return Card */}
          <div className="w-full bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] rounded-lg p-3 text-center my-2">
            <div className="flex items-center justify-center gap-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-neutral-400">Total Return</span>
              <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                +{results.totalReturnPercentage.toFixed(1)}%
              </span>
            </div>
            <span className="text-base font-extrabold text-blue-600 dark:text-blue-400 mt-1 block tabular-nums">
              {results.multiplier.toFixed(2)}x Capital Growth
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-0.5 block">
              {results.totalInvested > 0
                ? `Every ${activeCurrency.symbol}1 invested grows to ${activeCurrency.symbol}${results.multiplier.toFixed(2)}`
                : 'Enter investment details above'}
            </span>
          </div>

          {/* Breakdown labels */}
          <div className="w-full space-y-3 mt-2">
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="flex items-center gap-2 text-slate-500 dark:text-neutral-400 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 dark:bg-neutral-600 block" />
                  Invested Amount
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-neutral-200">{formatCurrency(results.totalInvested)}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="flex items-center gap-2 text-slate-500 dark:text-neutral-400 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 block" />
                  Est. Returns
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(results.estimatedReturns)}</span>
              </div>
            </div>

            <div className="h-px bg-slate-200 dark:bg-[#242424]" />

            <div className="flex justify-between items-center pt-0.5">
              <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-neutral-400 tracking-wider">Total Value</span>
              <span className="text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                {formatCurrency(results.totalValue)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}