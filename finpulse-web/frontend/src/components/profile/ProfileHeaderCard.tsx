import { Camera, Mail, Calendar, CreditCard, Globe, Coins, Edit2 } from "lucide-react";
import { motion } from "framer-motion";

interface ProfileHeaderCardProps {
  name: string;
  email: string;
  avatar?: string;
  memberSince?: string;
  plan?: string;
  country?: string;
  currency?: string;
  market?: string;
  onEditProfile?: () => void;
  onChangePassword?: () => void;
}

export default function ProfileHeaderCard({
  name,
  email,
  avatar,
  memberSince = "June 2024",
  plan = "Premium Plus",
  country = "India",
  currency = "INR (₹)",
  market = "NSE / BSE",
  onEditProfile,
  onChangePassword
}: ProfileHeaderCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="profile-header-card relative rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] shadow-sm overflow-hidden"
    >
      {/* Background Gradient Header banner */}
      <div className="profile-hero-banner h-20 sm:h-28 bg-gradient-to-r from-blue-600 via-blue-500 to-blue-400 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid opacity-25 pointer-events-none" />
      </div>

      <div className="px-4 pb-4 sm:px-6 sm:pb-6 relative z-10">
        {/* Avatar Area */}
        <div className="flex flex-col items-center justify-between -mt-11 sm:-mt-14 mb-4 sm:mb-5 gap-3 text-center">
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl bg-slate-100 dark:bg-[#171717] p-1 border-4 border-white dark:border-[#111111] shadow-md overflow-hidden flex items-center justify-center">
                {avatar ? (
                  <img src={avatar} alt={name} className="h-full w-full rounded-xl object-cover" />
                ) : (
                  <div className="h-full w-full rounded-xl bg-gradient-to-tr from-blue-600 to-blue-400 flex items-center justify-center text-white text-2xl sm:text-3xl font-black">
                    {(() => {
                      if (!name) return 'FP';
                      const parts = name.trim().split(/\s+/);
                      if (parts.length > 1) {
                        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
                      }
                      return parts[0][0].toUpperCase();
                    })()}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onEditProfile}
                aria-label="Edit profile picture"
                className="profile-inner-card profile-accent-text absolute -bottom-1 -right-1 h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-white dark:bg-[#1a1a1a] text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200 dark:border-[#2e2e2e] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <div className="min-w-0 max-w-full">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-tight flex items-center justify-center gap-2 tracking-tight">
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  onClick={onEditProfile}
                  className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors p-1 cursor-pointer shrink-0"
                  title="Edit Profile"
                  aria-label="Edit profile"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-neutral-400 flex items-center justify-center gap-1.5 mt-1 truncate">
                <Mail className="h-3 w-3 shrink-0" />
                <span className="truncate">{email}</span>
              </p>
            </div>
          </div>
        </div>

        {/* User Info Stats Grid */}
        <div className="profile-info-grid grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#242424]">
          <div className="space-y-0.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1">
              <Calendar className="h-3 w-3 shrink-0" />
              <span className="truncate">Member Since</span>
            </span>
            <p className="text-xs font-semibold text-slate-800 dark:text-neutral-200 truncate">{memberSince}</p>
          </div>
          <div className="space-y-0.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1">
              <CreditCard className="h-3 w-3 shrink-0" />
              <span className="truncate">Account Tier</span>
            </span>
            <p className="profile-accent-text text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">{plan}</p>
          </div>
          <div className="space-y-0.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1">
              <Globe className="h-3 w-3 shrink-0" />
              <span className="truncate">Location</span>
            </span>
            <p className="text-xs font-semibold text-slate-800 dark:text-neutral-200 truncate">{country}</p>
          </div>
          <div className="space-y-0.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1">
              <Coins className="h-3 w-3 shrink-0" />
              <span className="truncate">Currency / Market</span>
            </span>
            <p className="text-xs font-semibold text-slate-800 dark:text-neutral-200 truncate" title={`${currency} / ${market}`}>{currency} / {market}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
