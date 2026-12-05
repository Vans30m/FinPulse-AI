import { Fingerprint, History, Laptop, LogOut, Trash2, Smartphone, Monitor, Mail, ChevronRight } from "lucide-react";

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

export default function SecurityCard({
  onChangePassword,
  onToggle2FA,
  onDeleteAccount,
  onRevokeSession,
  twoFactorEnabled = false,
  sessions = [],
  currentSessionId = "",
  onLogout
}: SecurityCardProps) {

  const getSessionIcon = (device: string) => {
    const devLower = device.toLowerCase();
    if (devLower.includes("mobile") || devLower.includes("phone") || devLower.includes("android") || devLower.includes("ios") || devLower.includes("iphone")) {
      return <Smartphone className="profile-accent-text h-4 w-4 text-blue-600 dark:text-blue-500" />;
    }
    return <Monitor className="profile-accent-text h-4 w-4 text-blue-600 dark:text-blue-500" />;
  };

  return (
    <div className="profile-security-card rounded-lg border border-slate-200/60 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Fingerprint className="profile-accent-text h-5 w-5 text-blue-600 dark:text-blue-500" /> Security & Login Actions
        </h3>
        <p className="text-xs text-slate-400 dark:text-neutral-400 mt-1">Manage passwords, authentication methods, and active browser sessions.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Actions List */}
        <div className="space-y-4">
          <button
            onClick={onChangePassword}
            className="profile-inner-card w-full flex items-center justify-between p-4 rounded-xl border border-slate-200/60 dark:border-[#242424] hover:border-blue-600/50 dark:hover:border-blue-500/40 bg-slate-50/50 dark:bg-[#161616] hover:bg-slate-50 dark:hover:bg-[#1a1a1a] text-left transition-all duration-200 group shadow-sm"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="profile-accent-chip p-3 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-500 border border-transparent group-hover:scale-105 transition-transform duration-200 flex-shrink-0">
                <Fingerprint className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider truncate">Change Password</h4>
                <p className="text-[10px] text-slate-400 dark:text-neutral-400 mt-0.5 truncate">Update your account login credentials</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-1 transition-all duration-200 flex-shrink-0" />
          </button>

          <button
            onClick={onLogout}
            className="profile-inner-card w-full flex items-center justify-between p-4 rounded-xl border border-slate-200/60 dark:border-[#242424] hover:border-amber-500/50 dark:hover:border-amber-400/50 bg-slate-50/50 dark:bg-[#161616] hover:bg-slate-50 dark:hover:bg-[#1a1a1a] text-left transition-all duration-200 group shadow-sm"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform duration-200 flex-shrink-0">
                <LogOut className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider truncate">Account Logout</h4>
                <p className="text-[10px] text-slate-400 dark:text-neutral-400 mt-0.5 truncate">End current active session safely</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-amber-500 group-hover:translate-x-1 transition-all duration-200 flex-shrink-0" />
          </button>

          <button
            onClick={onDeleteAccount}
            className="w-full flex items-center justify-between p-4 rounded-xl border border-rose-500/15 dark:border-rose-500/25 hover:border-rose-500/50 dark:hover:border-rose-400/50 bg-rose-500/[0.03] dark:bg-rose-500/[0.06] hover:bg-rose-500/5 dark:hover:bg-rose-500/10 text-left transition-all duration-200 group shadow-sm"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform duration-200 flex-shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider truncate">Delete Account</h4>
                <p className="text-[10px] text-slate-400 dark:text-neutral-400 mt-0.5 truncate">Permanently delete profile & portfolio data</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-rose-500 group-hover:translate-x-1 transition-all duration-200 flex-shrink-0" />
          </button>
        </div>

        {/* Sessions Activity */}
        <div className="profile-inner-well p-5 bg-slate-50/50 dark:bg-[#0d0d0d] border border-slate-200/50 dark:border-[#242424] rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-slate-400 dark:text-neutral-400">
              <History className="profile-accent-text h-4 w-4 text-blue-600 dark:text-blue-500" />
              <span>Active Sessions</span>
            </div>
            <span className="profile-accent-chip px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-[9px] font-bold text-blue-600 dark:text-blue-400">
              {sessions.length || 1} Device{sessions.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-neutral-500 font-bold text-center py-4">No active sessions found.</p>
            ) : (
              sessions.map((s, idx) => {
                const isCurrent = s.id === currentSessionId || idx === 0; // fallback to first session if id not matched
                return (
                  <div key={s.id || idx} className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-[#242424] last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="profile-inner-card p-2.5 bg-white dark:bg-[#161616] border border-slate-200/70 dark:border-[#242424] rounded-xl shadow-sm">
                        {getSessionIcon(s.device)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{s.device} ({s.browser})</p>
                          {isCurrent && (
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                          IP: {s.ipAddress ? `${s.ipAddress.split('.').slice(0,2).join('.')}.*.*` : 'Unknown'} • Active: {new Date(s.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    {isCurrent ? (
                      <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md uppercase tracking-wider">Current</span>
                    ) : onRevokeSession ? (
                      <button 
                        onClick={() => onRevokeSession(s.id)}
                        className="text-[9px] font-black text-rose-500 hover:text-white bg-transparent hover:bg-rose-500 px-3 py-1 rounded-lg border border-rose-500/30 hover:border-rose-500 uppercase transition-all duration-300"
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
