import { useEffect, useState, memo } from "react";
import { Globe } from "lucide-react";

interface MarketClock {
  name: string;
  city: string;
  timeZone: string;
  openTime: string;  // HH:MM 24h
  closeTime: string; // HH:MM 24h
  lunchStart?: string;
  lunchEnd?: string;
}

const MARKETS_CONFIG: MarketClock[] = [
  { name: "NYSE / NASDAQ", city: "New York", timeZone: "America/New_York", openTime: "09:30", closeTime: "16:00" },
  { name: "NSE / BSE", city: "Mumbai", timeZone: "Asia/Kolkata", openTime: "09:15", closeTime: "15:30" },
  { name: "LSE", city: "London", timeZone: "Europe/London", openTime: "08:00", closeTime: "16:30" },
  { name: "TSE", city: "Tokyo", timeZone: "Asia/Tokyo", openTime: "09:00", closeTime: "15:00", lunchStart: "11:30", lunchEnd: "12:30" },
  { name: "ASX", city: "Sydney", timeZone: "Australia/Sydney", openTime: "10:00", closeTime: "16:00" },
  { name: "FSX", city: "Frankfurt", timeZone: "Europe/Berlin", openTime: "09:00", closeTime: "17:30" },
  { name: "TSX", city: "Toronto", timeZone: "America/Toronto", openTime: "09:30", closeTime: "16:00" },
  { name: "SGX", city: "Singapore", timeZone: "Asia/Singapore", openTime: "09:00", closeTime: "17:00", lunchStart: "12:00", lunchEnd: "13:00" }
];

export const GlobalMarketClock = memo(function GlobalMarketClock() {
  const [, setTicks] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTicks(t => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getMarketStatus = (config: MarketClock) => {
    try {
      // Get current time in target timezone
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: config.timeZone,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
        hour12: false
      });

      const parts = formatter.formatToParts(new Date());
      const getVal = (type: string) => Number(parts.find(p => p.type === type)?.value);

      const year = getVal("year");
      const month = getVal("month") - 1;
      const day = getVal("day");
      const hour = getVal("hour");
      const minute = getVal("minute");

      const localDate = new Date(year, month, day, hour, minute);
      const dayOfWeek = localDate.getDay(); // 0 = Sunday, 6 = Saturday

      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      const [openH, openM] = config.openTime.split(":").map(Number);
      const [closeH, closeM] = config.closeTime.split(":").map(Number);

      const openMinutes = openH * 60 + openM;
      const closeMinutes = closeH * 60 + closeM;
      const currentMinutes = hour * 60 + minute;

      const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

      // Check lunch break
      let isLunch = false;
      if (config.lunchStart && config.lunchEnd) {
        const [lStartH, lStartM] = config.lunchStart.split(":").map(Number);
        const [lEndH, lEndM] = config.lunchEnd.split(":").map(Number);
        const lunchStartMin = lStartH * 60 + lStartM;
        const lunchEndMin = lEndH * 60 + lEndM;
        isLunch = currentMinutes >= lunchStartMin && currentMinutes < lunchEndMin;
      }

      const isOpen = !isWeekend && currentMinutes >= openMinutes && currentMinutes < closeMinutes && !isLunch;

      // Calculate countdown progress & string
      let countdownStr = "";
      let progressPercent = 0;

      if (isWeekend) {
        countdownStr = "Weekend Closed";
      } else if (isLunch) {
        countdownStr = "Lunch Break";
      } else if (isOpen) {
        const remaining = closeMinutes - currentMinutes;
        const h = Math.floor(remaining / 60);
        const m = remaining % 60;
        countdownStr = `Closes in ${h > 0 ? `${h}h ` : ""}${m}m`;
        progressPercent = ((currentMinutes - openMinutes) / (closeMinutes - openMinutes)) * 100;
      } else {
        // Calculate opens in
        let diffMinutes = 0;
        if (currentMinutes < openMinutes) {
          diffMinutes = openMinutes - currentMinutes;
        } else {
          diffMinutes = (1440 - currentMinutes) + openMinutes;
        }
        const h = Math.floor(diffMinutes / 60);
        const m = diffMinutes % 60;
        countdownStr = `Opens in ${h > 0 ? `${h}h ` : ""}${m}m`;
      }

      return {
        timeStr,
        isOpen,
        isLunch,
        isWeekend,
        countdownStr,
        progressPercent
      };
    } catch (e) {
      return {
        timeStr: "--:--",
        isOpen: false,
        isLunch: false,
        isWeekend: false,
        countdownStr: "Unknown",
        progressPercent: 0
      };
    }
  };

  const marketStatuses = MARKETS_CONFIG.map((config) => ({
    config,
    status: getMarketStatus(config),
  }));
  const openCount = marketStatuses.filter((item) => item.status.isOpen).length;

  return (
    <div className="bg-white dark:bg-[#111111] p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-[#242424] shadow-xs transition-colors space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-[#242424]">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
            Global Market Clock
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">Live exchange status — updates every second</p>
        </div>
        {openCount > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              {openCount} of {MARKETS_CONFIG.length} Open
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#171717] border border-slate-200 dark:border-[#242424] shrink-0">
            <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-neutral-500" />
            <span className="text-[10px] font-bold text-slate-600 dark:text-neutral-400 uppercase tracking-wider">
              Markets Closed
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        {marketStatuses.map(({ config, status }) => {

          // Flag Mapping
          const getMarketFlag = (city: string) => {
            let code = "us";
            if (city.includes("New York")) code = "us";
            else if (city.includes("Mumbai")) code = "in";
            else if (city.includes("London")) code = "gb";
            else if (city.includes("Tokyo")) code = "jp";
            else if (city.includes("Sydney")) code = "au";
            else if (city.includes("Frankfurt")) code = "de";
            else if (city.includes("Toronto")) code = "ca";
            else if (city.includes("Singapore")) code = "sg";
            else return <Globe className="h-4 w-4 text-slate-400" />;

            return (
              <img 
                src={`https://flagcdn.com/w40/${code}.png`} 
                srcSet={`https://flagcdn.com/w80/${code}.png 2x`}
                width="20"
                alt={city}
                className="rounded shadow-sm mt-0.5 border border-slate-200/50 dark:border-white/10"
              />
            );
          };

          const detailLabel = status.isWeekend ? "Weekend" : status.countdownStr;

          return (
            <div
              key={config.name}
              className={`p-3 sm:p-3.5 rounded-lg border transition-colors ${status.isOpen
                  ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                  : "border-slate-200 dark:border-[#242424] bg-slate-50/70 dark:bg-[#141414] hover:bg-slate-100/70 dark:hover:bg-[#181818]"
                }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="flex-shrink-0 mt-0.5 select-none">
                    {getMarketFlag(config.city)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-neutral-100 truncate">{config.name}</span>
                      <span className="text-[10px] text-slate-400 dark:text-neutral-500 font-semibold uppercase tracking-wide shrink-0">{config.city}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                        {status.timeStr}
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-neutral-500 font-mono">
                        ({config.openTime} - {config.closeTime})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    {status.isOpen ? (
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                    ) : status.isLunch ? (
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                      </span>
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                    )}

                    <span className={`text-[10px] font-bold uppercase tracking-wider ${status.isOpen
                      ? "text-emerald-600 dark:text-emerald-400"
                      : status.isLunch
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-rose-600 dark:text-rose-400"
                      }`}>
                      {status.isOpen ? "Open" : status.isLunch ? "Lunch" : "Closed"}
                    </span>
                  </div>

                  <span className="text-[10px] font-semibold text-slate-500 dark:text-neutral-400 uppercase tracking-wide">
                    {detailLabel}
                  </span>
                </div>
              </div>

              {/* Session Progress bar (only visible when open) */}
              {status.isOpen && (
                <div className="w-full bg-slate-200 dark:bg-[#222222] rounded-full h-1 mt-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-1000"
                    style={{ width: `${status.progressPercent}%` }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
