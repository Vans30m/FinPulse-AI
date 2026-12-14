import { History, LogOut, Trash2, Smartphone, Monitor, ChevronRight, KeyRound } from "lucide-react";

export interface SessionData {
  id: string;
  device: string;
  browser: string;
  ipAddress: string;
  createdAt: string;
  expiresAt: string;
}

interface SecurityCardProps {
  onChangePassword?: () => void;
  onToggle2FA?: () => void;
  onDeleteAccount?: () => void;
  onRevokeSession?: (id: string) => void;
  twoFactorEnabled?: boolean;
  sessions?: SessionData[];
  currentSessionId?: string;
  onLogout?: () => void;
}

function formatMaskedIp(ip?: string): string {
  if (!ip) return 'Unknown';
  const clean = ip.trim();
  if (clean.includes(':')) {
    const parts = clean.split(':').filter(Boolean);
    return parts.length >= 2 ? `${parts[0]}:${parts[1]}::*` : clean;
  }
  const parts = clean.split('.');
  return parts.length >= 2 ? `${parts[0]}.${parts[1]}.*.*` : clean;
}

export default function SecurityCard({
  onChangePassword,
  onDeleteAccount,
  onRevokeSession,
  sessions = [],
  currentSessionId = "",
  onLogout
}: SecurityCardProps) {

  const getSessionIcon = (device: string) => {
    const devLower = device.toLowerCase();
    if (devLower.includes("mobile") || devLower.includes("phone") || devLower.includes("android") || devLower.includes("ios") || devLower.includes("iphone")) {
      return <Smartphone className="h-4 w-4 text-slate-500 dark:text-neutral-400 shrink-0" />;
    }
    return <Monitor className="h-4 w-4 text-slate-500 dark:text-neutral-400 shrink-0" />;
  };

  return (
    <div className="profile-security-card rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5">
      <div>
        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
          Security & Login Actions
        </h3>
        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
          Manage passwords, authentication methods, and active browser sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Actions List */}
        <div className="space-y-2.5 sm:space-y-3">
          <button
            type="button"
            onClick={onChangePassword}
            className="profile-inner-card w-full flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] hover:border-blue-500/40 dark:hover:border-blue-500/40 bg-slate-50/70 dark:bg-[#161616] hover:bg-slate-100/70 dark:hover:bg-[#1a1a1a] text-left transition-colors group cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <KeyRound className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">Change Password</h4>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">Update your account login credentials</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="profile-inner-card w-full flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-lg border border-slate-200 dark:border-[#242424] hover:border-amber-500/40 dark:hover:border-amber-400/40 bg-slate-50/70 dark:bg-[#161616] hover:bg-slate-100/70 dark:hover:bg-[#1a1a1a] text-left transition-colors group cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <LogOut className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">Account Logout</h4>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">End current active session safely</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-amber-500 transition-colors shrink-0" />
          </button>

          <button
            type="button"
            onClick={onDeleteAccount}
            className="w-full flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-lg border border-rose-500/20 dark:border-rose-500/25 hover:border-rose-500/50 dark:hover:border-rose-400/50 bg-rose-500/[0.04] dark:bg-rose-500/[0.06] hover:bg-rose-500/10 text-left transition-colors group cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">Delete Account</h4>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">Permanently delete profile &amp; portfolio data</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-rose-500 transition-colors shrink-0" />
          </button>
        </div>

        {/* Sessions Activity */}
        <div className="profile-inner-well p-3.5 sm:p-4 bg-slate-50/70 dark:bg-[#141414] border border-slate-200 dark:border-[#242424] rounded-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              <History className="h-3.5 w-3.5 text-slate-500 dark:text-neutral-400 shrink-0" />
              <span>Active Sessions</span>
            </div>
            <span className="profile-accent-chip px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-[10px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
              {sessions.length || 1} Device{sessions.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="space-y-1 max-h-[260px] overflow-y-auto pr-0.5 divide-y divide-slate-200/70 dark:divide-[#242424]">
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-neutral-500 font-medium text-center py-4">No active sessions found.</p>
            ) : (
              sessions.map((s, idx) => {
                const isCurrent = s.id === currentSessionId || idx === 0;
                return (
                  <div key={s.id || idx} className="flex items-center justify-between gap-2.5 py-2.5 first:pt-1 last:pb-1">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="mt-0.5 shrink-0">
                        {getSessionIcon(s.device)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-neutral-200 truncate">
                            {s.device} ({s.browser})
                          </p>
                          {isCurrent && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-neutral-400 font-mono mt-0.5 truncate">
                          {formatMaskedIp(s.ipAddress)} · {new Date(s.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    {isCurrent ? (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md uppercase tracking-wider shrink-0">
                        Current
                      </span>
                    ) : onRevokeSession ? (
                      <button
                        type="button"
                        onClick={() => onRevokeSession(s.id)}
                        className="text-[10px] font-bold text-rose-500 hover:text-white bg-transparent hover:bg-rose-500 px-2.5 py-1 rounded-md border border-rose-500/30 hover:border-rose-500 uppercase transition-colors shrink-0 cursor-pointer"
                      >
                        Revoke
                      </button>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
