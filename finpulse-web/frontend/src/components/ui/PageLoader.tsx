import { Loader2 } from "lucide-react";

interface PageLoaderProps {
  title?: string;
  message?: string;
}

export default function PageLoader({
  title = "FinPulse AI Intelligence",
  message = "Syncing live market data..."
}: PageLoaderProps) {
  return (
    <div className="w-full flex flex-col items-center justify-center py-28 px-4 text-center">
      <div className="flex flex-col items-center p-8 rounded-md bg-white dark:bg-[#111111] border border-slate-200 dark:border-[#242424] shadow-none max-w-sm w-full">
        <div className="relative flex items-center justify-center w-16 h-16 mb-4">
          <div className="absolute inset-0 rounded-full border-4 border-slate-200 dark:border-slate-800" />
          <Loader2 className="h-9 w-9 text-slate-600 dark:text-slate-400 animate-spin" />
        </div>

        <h3 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
          {title}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mt-1">
          {message}
        </p>
      </div>
    </div>
  );
}
