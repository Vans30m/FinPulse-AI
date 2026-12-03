import { useEffect, useState, memo } from "react";
import { Clock, Globe, CheckCircle } from "lucide-react";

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

  return (
    <div className="bg-white/70 dark:bg-white/[0.02] backdrop-blur-sm p-4 sm:p-5 rounded-2xl border border-slate-200/60 dark:border-white/[0.06] shadow-sm transition-all duration-300 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100/80 dark:border-white/[0.05]">
        <div className="flex items-center gap-3">
          <div>
            <h3 className="text-sm cool-heading uppercase">
              Global Market Clock
            </h3>
            <p className="text-[10px] text-slate-550 dark:text-slate-455 mt-0.5">Live exchange status — updates every second</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Live</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {MARKETS_CONFIG.map((config) => {
          const status = getMarketStatus(config);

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

          return (
            <div
              key={config.name}
              className={`p-3 sm:p-3.5 rounded-xl border transition-all duration-300 ${status.isOpen
                  ? "border-emerald-500/25 bg-emerald-50/50 dark:bg-emerald-500/[0.03]"
                  : "border-slate-200/40 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-start gap-2.5">
                  <span className="flex-shrink-0 mt-0.5 select-none">
                    {getMarketFlag(config.city)}
                  </span>
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200">{config.name}</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wide">{config.city}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-xs font-mono font-black text-slate-900 dark:text-white">
                        {status.timeStr}
                      </span>
                      <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">
                        ({config.openTime} - {config.closeTime})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1.5">
                    {/* Pulsing neon status dot */}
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
                      <span className="relative flex h-2 w-2">
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                      </span>
                    )}

                    <span className={`text-[9px] font-black uppercase tracking-wider ${status.isOpen
                      ? "text-emerald-600 dark:text-emerald-400"
                      : status.isLunch
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-rose-600 dark:text-rose-455"
                      }`}>
                      {status.isOpen ? "Open" : status.isLunch ? "Lunch" : "Closed"}
                    </span>
                  </div>

                  <span className="text-[9.5px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    {status.countdownStr}
                  </span>
                </div>
              </div>

              {/* Session Progress bar (only visible when open) */}
              {status.isOpen && (
                <div className="w-full bg-slate-100 dark:bg-slate-800/80 rounded-full h-1 mt-2.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-1000"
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
