import { useState, useEffect } from "react";
import { 
  TrendingUp, 
  Coins, 
  BarChart, 
  Layers, 
  Bell, 
  Cpu,
  DollarSign,
  Activity,
  Bookmark,
  Shield,
  Palette,
  FileDown,
  Link,
  Laptop,
  CheckCircle,
  AlertTriangle,
  X,
  User as UserIcon,
  Briefcase,
  Globe,
  Clock,
  Unlock,
  LogOut,
  FileText,
  FileSpreadsheet,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound
} from "lucide-react";
import { useAppData } from "../context/AppDataContext";
import { useTheme, type ThemeMode } from "../context/ThemeContext";
import { profileService, type UserProfileData, type SessionData, type WatchlistSummaryData } from "../profile/services/profileService";
import ProfileHeaderCard from "../components/profile/ProfileHeaderCard";
import StatisticCard from "../components/profile/StatisticCard";
import ToggleRow from "../components/profile/ToggleRow";
import SecurityCard from "../components/profile/SecurityCard";
import toast from "react-hot-toast";
import API_BASE_URL from "../config/api";
import PageLoader from "../components/ui/PageLoader";

const MODAL_COUNTRIES_MAPPING = [
  { name: 'India', flag: '🇮🇳', timezone: 'Asia/Kolkata', currency: 'INR (₹)' },
  { name: 'United States', flag: '🇺🇸', timezone: 'America/New_York', currency: 'USD ($)' },
  { name: 'United Kingdom', flag: '🇬🇧', timezone: 'Europe/London', currency: 'GBP (£)' },
  { name: 'Germany', flag: '🇩🇪', timezone: 'Europe/Berlin', currency: 'EUR (€)' },
  { name: 'Japan', flag: '🇯🇵', timezone: 'Asia/Tokyo', currency: 'JPY (¥)' },
  { name: 'Hong Kong', flag: '🇭🇰', timezone: 'Asia/Hong_Kong', currency: 'HKD ($)' },
  { name: 'Taiwan', flag: '🇹🇼', timezone: 'Asia/Taipei', currency: 'TWD (NT$)' },
  { name: 'South Korea', flag: '🇰🇷', timezone: 'Asia/Seoul', currency: 'KRW (₩)' }
];

export default function Profile() {
  const { user, setUser } = useAppData();
  const { theme, setTheme } = useTheme();

  const handleCountryChange = (selectedCountry: string) => {
    const mapping = MODAL_COUNTRIES_MAPPING.find(c => c.name === selectedCountry);
    if (mapping) {
      setEditForm(prev => ({
        ...prev,
        country: selectedCountry,
        timezone: mapping.timezone,
        currency: mapping.currency
      }));
    } else {
      setEditForm(prev => ({
        ...prev,
        country: selectedCountry
      }));
    }
  };

  // Profile data from backend
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [profileStats, setProfileStats] = useState<any>(null);
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [watchlistSummary, setWatchlistSummary] = useState<WatchlistSummaryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Appearance & Privacy settings (derived from profileData.preferences)
  const [compactMode, setCompactMode] = useState(false);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tableDensity, setTableDensity] = useState("comfortable");

  const [publicProfile, setPublicProfile] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(false);

  // Preference details
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(["india", "us", "crypto"]);
  const [aiPrefs, setAiPrefs] = useState({
    aiMarketSummary: true,
    buySellSuggestions: true,
    newsSummary: true,
    techAnalysis: false,
    portfolioInsights: true,
    dailyAiBrief: true
  });
  const [notifPrefs, setNotifPrefs] = useState({
    priceAlerts: true,
    newsAlerts: true,
    portfolioAlerts: false,
    aiAlerts: true,
    marketOpen: false,
    marketClose: false,
    breakingNews: true
  });

  // Modal Control States
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [logoutScope, setLogoutScope] = useState<'current' | 'all'>('current');
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Edit Profile Form State
  const [editForm, setEditForm] = useState({
    name: "",
    username: "",
    phone: "",
    bio: "",
    occupation: "",
    country: "",
    timezone: "",
    currency: "",
    avatar: ""
  });

  // Change Password Form State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Investment Profile Form State
  const [investmentForm, setInvestmentForm] = useState({
    riskProfile: "Moderate",
    investmentGoal: "Growth",
    investmentHorizon: "Medium-term (1-5 years)",
    experienceLevel: "Intermediate",
    preferredExchange: "NASDAQ",
    baseCurrency: "USD",
    taxCountry: "United States"
  });

  // Connected Accounts State
  const [connectedAccounts, setConnectedAccounts] = useState({
    google: true,
    github: false,
    apple: false,
    microsoft: false
  });



  // Load profile and related stats on mount
  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const data = await profileService.getProfile();
      setProfileData(data);
      
      // Sync global user context with database details
      setUser({
        name: data.name || user.name,
        email: data.email || user.email,
        avatar: data.avatar,
        currency: data.currency || user.currency
      });
      
      // Seed forms
      setEditForm({
        name: data.name || "",
        username: data.username || "",
        phone: data.phone || "",
        bio: data.bio || "",
        occupation: data.occupation || "",
        country: data.country || "India",
        timezone: data.timezone || "Asia/Kolkata",
        currency: data.currency || "INR (₹)",
        avatar: data.avatar || ""
      });

      setInvestmentForm({
        riskProfile: data.riskProfile || "Moderate",
        investmentGoal: data.investmentGoal || "Growth",
        investmentHorizon: data.investmentHorizon || "Medium-term (1-5 years)",
        experienceLevel: data.experienceLevel || "Intermediate",
        preferredExchange: data.preferredExchange || "NASDAQ",
        baseCurrency: data.baseCurrency || "USD",
        taxCountry: data.taxCountry || "United States"
      });

      if (data.connectedAccounts) {
        setConnectedAccounts(data.connectedAccounts);
      }

      if (data.preferences) {
        const prefs = data.preferences as any;
        if (prefs.compactMode !== undefined) setCompactMode(prefs.compactMode);
        if (prefs.animationsEnabled !== undefined) setAnimationsEnabled(prefs.animationsEnabled);
        if (prefs.sidebarCollapsed !== undefined) {
          setSidebarCollapsed(prefs.sidebarCollapsed);
          localStorage.setItem('sidebar_collapsed', String(prefs.sidebarCollapsed));
        }
        if (prefs.tableDensity) setTableDensity(prefs.tableDensity);
        
        if (prefs.publicProfile !== undefined) setPublicProfile(prefs.publicProfile);
        if (prefs.analyticsConsent !== undefined) setAnalyticsConsent(prefs.analyticsConsent);
        if (prefs.marketingEmails !== undefined) setMarketingEmails(prefs.marketingEmails);

        if (prefs.selectedMarkets) setSelectedMarkets(prefs.selectedMarkets);
        if (prefs.aiPrefs) setAiPrefs(prefs.aiPrefs);
      }

      if (data.notificationSettings) {
        setNotifPrefs(data.notificationSettings as any);
      }

      // Fetch sessions, watchlist summary, and profile stats in parallel
      const [fetchedSessions, fetchedWatchlist, fetchedStats] = await Promise.all([
        profileService.getSessions().catch(() => []),
        profileService.getWatchlistSummary().catch(() => null),
        fetch(`${API_BASE_URL}/api/auth/profile-stats/${data.id}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token') || ''}`
          }
        }).then(r => r.json()).catch(() => null)
      ]);

      setSessions(fetchedSessions);
      setWatchlistSummary(fetchedWatchlist);
      setProfileStats(fetchedStats);
      
      if (fetchedSessions.length > 0) {
        setCurrentSessionId(fetchedSessions[0].id); // First session is usually active
      }
    } catch (err: any) {
      console.error(err);
      // Don't auto-logout — just show the error. Token validation is handled by the PIN flow.
      toast.error(err.message || "Failed to load profile details");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setEditForm((prev) => ({ ...prev, avatar: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  // Update App Theme in DB
  const handleUpdatePreferences = async (newPrefs: any) => {
    try {
      const mergedPrefs = {
        ...(profileData?.preferences || {}),
        ...newPrefs
      };
      await profileService.updatePreferences({ preferences: mergedPrefs as any });
      if (profileData) {
        setProfileData({ ...profileData, preferences: mergedPrefs as any });
      }
    } catch (err) {
      console.error("Failed to update preferences:", err);
      toast.error("Failed to save settings");
    }
  };

  // Toggle handlers for Preferences / Notification Settings
  const handleToggleAi = async (key: keyof typeof aiPrefs) => {
    const updated = { ...aiPrefs, [key]: !aiPrefs[key] };
    setAiPrefs(updated);
    try {
      await handleUpdatePreferences({ aiPrefs: updated });
      toast.success("AI preferences updated!");
    } catch (err) {
      setAiPrefs(aiPrefs);
    }
  };

  const handleToggleNotif = async (key: keyof typeof notifPrefs) => {
    const updated = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(updated);
    try {
      await profileService.updatePreferences({ notificationSettings: updated });
      toast.success("Notifications updated!");
    } catch (err) {
      setNotifPrefs(notifPrefs);
    }
  };

  const handleToggleMarket = async (id: string) => {
    const updated = selectedMarkets.includes(id) 
      ? selectedMarkets.filter((m) => m !== id) 
      : [...selectedMarkets, id];
    setSelectedMarkets(updated);
    await handleUpdatePreferences({ selectedMarkets: updated });
  };

  // Edit Profile Submission
  const handleEditProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      toast.error("Display Name is required");
      return;
    }

    const payload = {
      ...editForm,
      username: editForm.username.trim() || user.email.split('@')[0] || "user"
    };

    try {
      setIsSaving(true);
      const res = await profileService.updateProfile(payload);
      toast.success(res.message || "Profile updated successfully!");
      setUser({
        ...user,
        name: editForm.name,
        avatar: editForm.avatar,
        currency: editForm.currency
      });
      setIsEditProfileOpen(false);
      loadProfile();
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  // Save Investment Profile
  const handleSaveInvestmentProfile = async () => {
    try {
      await profileService.updateProfile(investmentForm);
      toast.success("Investment profile updated successfully!");
      loadProfile();
    } catch (err: any) {
      toast.error(err.message || "Failed to save investment profile");
    }
  };

  // Change Password Submission
  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordForm.currentPassword) {
      toast.error("Current password is required");
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    try {
      setIsUpdatingPassword(true);
      await profileService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      toast.success("Password changed successfully!");
      setIsChangePasswordOpen(false);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to change password");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Session Management
  const handleRevokeSession = async (id: string) => {
    try {
      await profileService.revokeSession(id);
      toast.success("Session revoked successfully");
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      toast.error(err.message || "Failed to revoke session");
    }
  };

  const handleCombinedLogout = async () => {
    try {
      setIsLoggingOut(true);
      if (logoutScope === 'all') {
        try {
          await profileService.revokeAllOtherSessions();
        } catch (err: any) {
          console.error("Failed to sign out other devices", err);
        }
      }
      handleConfirmLogout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Account Operations
  const handleConfirmLogout = () => {
    localStorage.clear();
    toast.success("Logged out successfully");
    window.location.href = "/";
  };

  const handleDeleteAccount = async () => {
    try {
      setIsDeletingAccount(true);
      await profileService.deleteAccount();
      localStorage.clear();
      toast.success("Account deleted permanently");
      window.location.href = "/";
    } catch (err: any) {
      toast.error(err.message || "Failed to delete account");
    } finally {
      setIsDeletingAccount(false);
    }
  };

  // Social Account Linking Toggle
  const handleToggleAccountLink = async (provider: 'google' | 'github' | 'apple' | 'microsoft') => {
    const updated = {
      ...connectedAccounts,
      [provider]: !connectedAccounts[provider]
    };
    setConnectedAccounts(updated);
    try {
      await profileService.updateProfile({ connectedAccounts: updated });
      toast.success(`${provider.charAt(0).toUpperCase() + provider.slice(1)} account status updated`);
    } catch (err) {
      setConnectedAccounts(connectedAccounts);
    }
  };

  // Data Export Actions
  const handleExportData = async (format: 'pdf' | 'docx') => {
    const toastId = toast.loading(`Downloading ${format.toUpperCase()} export...`);
    try {
      const blob = await profileService.exportData(format);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `finpulse_data_export.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success(`Data exported to ${format.toUpperCase()} successfully!`, { id: toastId });
    } catch (err) {
      console.error("Export failed:", err);
      toast.error("Failed to export data", { id: toastId });
    }
  };

  const getCurrencySymbol = (currencyString?: string) => {
    if (!currencyString) return '₹';
    if (currencyString.includes('₹') || currencyString.toUpperCase().includes('INR')) return '₹';
    if (currencyString.includes('$') || currencyString.toUpperCase().includes('USD')) return '$';
    if (currencyString.includes('€') || currencyString.toUpperCase().includes('EUR')) return '€';
    if (currencyString.includes('£') || currencyString.toUpperCase().includes('GBP')) return '£';
    if (currencyString.includes('¥') || currencyString.toUpperCase().includes('JPY')) return '¥';
    if (currencyString.includes('₩') || currencyString.toUpperCase().includes('KRW')) return '₩';
    return '₹';
  };
  const cSymbol = getCurrencySymbol(user.currency || profileData?.currency);

  // Stats Grid Definition (Updated: removed static Favorite Market & Favorite Sector cards)
  const stats = [
    { 
      title: "Portfolio Value", 
      value: profileStats && typeof profileStats.portfolioValue === 'number' ? `${cSymbol}${profileStats.portfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${cSymbol}0.00`, 
      change: undefined, 
      isPositive: true, 
      icon: <DollarSign className="h-5 w-5" /> 
    },
    { 
      title: "Today's Profit/Loss", 
      value: profileStats && typeof profileStats.todayProfitLoss === 'number' ? `${profileStats.todayProfitLoss >= 0 ? '+' : ''}${cSymbol}${profileStats.todayProfitLoss.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${cSymbol}0.00`, 
      change: profileStats && profileStats.holdingsCount > 0 && typeof profileStats.todayProfitLossPercent === 'number' ? `${profileStats.todayProfitLossPercent >= 0 ? '+' : ''}${profileStats.todayProfitLossPercent.toFixed(2)}%` : undefined, 
      isPositive: profileStats ? profileStats.todayProfitLoss >= 0 : true, 
      icon: <TrendingUp className="h-5 w-5" /> 
    },
    { 
      title: "Total Return", 
      value: profileStats && typeof profileStats.totalReturn === 'number' ? `${profileStats.totalReturn >= 0 ? '+' : ''}${cSymbol}${profileStats.totalReturn.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${cSymbol}0.00`, 
      change: profileStats && profileStats.holdingsCount > 0 && typeof profileStats.totalReturnPercent === 'number' ? `${profileStats.totalReturnPercent >= 0 ? '+' : ''}${profileStats.totalReturnPercent.toFixed(2)}%` : undefined, 
      isPositive: profileStats ? profileStats.totalReturn >= 0 : true, 
      icon: <Activity className="h-5 w-5" /> 
    },
    { title: "Total Holdings", value: profileStats && typeof profileStats.holdingsCount === 'number' ? `${profileStats.holdingsCount} Positions` : "0 Positions", icon: <Layers className="h-5 w-5" /> }
  ];

  if (isLoading) {
    return (
      <PageLoader 
        title="Loading Profile" 
        message="Syncing user profile hub, portfolio stats, and account settings..." 
      />
    );
  }

  return (
    <div className={`mx-auto max-w-7xl space-y-8 p-4 md:p-8 text-slate-900 dark:text-slate-100 transition-colors ${compactMode ? 'text-xs' : 'text-sm'}`}>
      
      {/* SECTION 1 - User Header Profile Info */}
      <ProfileHeaderCard
        name={profileData?.name || user.name}
        email={profileData?.email || user.email}
        avatar={profileData?.avatar}
        memberSince={profileData?.createdAt ? new Date(profileData.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : undefined}
        plan={(profileData as any)?.role === 'ADMIN' ? 'Admin Tier' : 'Premium Plus'}
        country={profileData?.country || "India"}
        currency={profileData?.currency || "INR (₹)"}
        market={profileData?.timezone || "Asia/Kolkata"}
        onEditProfile={() => setIsEditProfileOpen(true)}
        onChangePassword={() => setIsChangePasswordOpen(true)}
      />

      {/* SECTION 2 - Investment Statistics Grid */}
      <div className="profile-summary-section space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider"><span className="h-1.5 w-6 rounded-full bg-blue-600 dark:bg-cyan-400" />Investment Summary Dashboard</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((stat, idx) => (
            <StatisticCard
              key={idx}
              title={stat.title}
              value={stat.value}
              change={stat.change}
              isPositive={stat.isPositive}
              icon={stat.icon}
              delayIndex={idx}
            />
          ))}
        </div>
      </div>

      {/* 2-Column Desktop Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        
        {/* Left Hand Column */}
        <div className="space-y-8">
          
          {/* Watchlist Summary Section */}
          <div className="profile-section-card profile-watchlist-section rounded-lg border border-slate-200/60 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 shadow-lg space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="h-5 w-5 text-blue-600 dark:text-cyan-400" /> Watchlist Summary
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Real-time asset breakdowns currently saved to your watchlists.</p>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
              <div className="p-2 sm:p-3 bg-slate-50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">Total Lists</span>
                <p className="text-sm sm:text-lg font-black text-blue-600 dark:text-cyan-400 mt-1">{watchlistSummary?.totalWatchlists || 0}</p>
              </div>
              <div className="p-2 sm:p-3 bg-slate-50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">Total Assets</span>
                <p className="text-sm sm:text-lg font-black text-blue-600 dark:text-cyan-400 mt-1">{watchlistSummary?.totalAssets || 0}</p>
              </div>
              <div className="p-2 sm:p-3 bg-slate-50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">Stocks / ETFs</span>
                <p className="text-sm sm:text-lg font-black text-blue-600 dark:text-cyan-400 mt-1">{(watchlistSummary?.stocks || 0) + (watchlistSummary?.etfs || 0)}</p>
              </div>
            </div>
          </div>

          {/* Security Controls */}
          <SecurityCard
            onChangePassword={() => setIsChangePasswordOpen(true)}
            onLogout={() => setIsLogoutOpen(true)}
            onDeleteAccount={() => setIsDeleteAccountOpen(true)}
            onRevokeSession={handleRevokeSession}
            sessions={sessions}
            currentSessionId={currentSessionId}
          />
        </div>

        {/* Right Hand Column */}
        <div className="space-y-8">
          
          {/* Appearance Customizer Section */}
          <div className="profile-section-card profile-appearance-section rounded-lg border border-slate-200/60 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 shadow-lg space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Palette className="h-5 w-5 text-blue-600 dark:text-cyan-400" /> UI Appearance settings
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Configure layout densities, color options and rendering styles.</p>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">Theme mode</span>
                <div className="grid grid-cols-3 gap-2">
                  {(["light", "dark", "system"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        setTheme(t);
                        if (profileData) {
                          setProfileData({
                            ...profileData,
                            preferences: { ...(profileData.preferences || {}), theme: t } as any
                          });
                        }
                      }}
                      className={`py-2 rounded-xl text-xs font-black uppercase border capitalize transition-all ${
                        theme === t
                          ? "profile-theme-active bg-blue-600 dark:bg-cyan-500 border-blue-600 dark:border-cyan-500 text-white dark:text-[#07110a] shadow-md shadow-blue-500/25"
                          : "border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <ToggleRow 
                  title="Collapse Sidebar by Default" 
                  description="Collapses navigation controls to clean up workspace." 
                  value={sidebarCollapsed} 
                  onChange={() => {
                    const nextVal = !sidebarCollapsed;
                    setSidebarCollapsed(nextVal);
                    localStorage.setItem('sidebar_collapsed', String(nextVal));
                    handleUpdatePreferences({ sidebarCollapsed: nextVal });
                  }} 
                />
              </div>
            </div>
          </div>


          {/* Data Export Options Section */}
          <div className="profile-section-card profile-export-section rounded-lg border border-slate-200/60 dark:border-[#242424] bg-white dark:bg-[#111111] p-6 shadow-lg space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <FileDown className="h-5 w-5 text-indigo-500" /> Personal Data Export Hub
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Download a full breakdown archive of alerts, portfolios, and transaction records.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* PDF Card */}
              <button
                onClick={() => handleExportData('pdf')}
                className="group flex flex-col justify-between p-5 rounded-2xl border border-slate-200 dark:border-white/5 hover:border-indigo-500/30 dark:hover:border-indigo-500/20 bg-slate-50/50 dark:bg-white/[0.01] hover:bg-gradient-to-br hover:from-indigo-500/[0.03] hover:to-transparent text-left transition-all duration-300 hover:shadow-md hover:shadow-indigo-500/[0.02] cursor-pointer"
              >
                <div className="space-y-3.5 w-full">
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-md bg-blue-500/10 text-blue-600 dark:bg-cyan-500/10 dark:text-cyan-400">
                      <FileText className="h-5 w-5" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-cyan-400 bg-blue-500/10 dark:bg-cyan-500/10 px-2.5 py-0.5 rounded-full">
                      PDF
                    </span>
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                      PDF Format
                    </h4>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                      A clean, readable export of your portfolio, alerts, and watchlist activity for sharing and archiving.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-black text-indigo-500 dark:text-indigo-400 mt-4 pt-3 border-t border-slate-250/20 dark:border-white/5 w-full group-hover:text-indigo-600 dark:group-hover:text-cyan-400 transition-colors">
                  <span>Download PDF</span>
                  <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>

              {/* DOCX Card */}
              <button
                onClick={() => handleExportData('docx')}
                className="group flex flex-col justify-between p-5 rounded-2xl border border-slate-200 dark:border-white/5 hover:border-emerald-500/30 dark:hover:border-emerald-500/20 bg-slate-50/50 dark:bg-white/[0.01] hover:bg-gradient-to-br hover:from-emerald-500/[0.03] hover:to-transparent text-left transition-all duration-300 hover:shadow-md hover:shadow-emerald-500/[0.02] cursor-pointer"
              >
                <div className="space-y-3.5 w-full">
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500 dark:text-emerald-400">
                      <FileSpreadsheet className="h-5 w-5" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                      DOCX
                    </span>
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                      DOCX File
                    </h4>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                      A Word-compatible document containing only your portfolio and watchlist data for review and sharing.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-black text-emerald-500 dark:text-emerald-400 mt-4 pt-3 border-t border-slate-250/20 dark:border-white/5 w-full group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  <span>Download DOCX</span>
                  <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            </div>
          </div>


        </div>

      </div>

      {/* ========================================================
          MODAL INTERFACES (REPLACES BROWSER PROMPTS/ALERTS/CONFIRMS)
          ======================================================== */}
      
      {/* 1. Edit Profile Modal */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-night-900 border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-slate-800">
              <h4 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <UserIcon className="h-5 w-5 text-indigo-500" /> Edit Profile Details
              </h4>
              <button 
                onClick={() => setIsEditProfileOpen(false)}
                className="text-slate-450 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form 
              onSubmit={handleEditProfileSubmit} 
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleEditProfileSubmit(e);
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">Profile Picture / Avatar</label>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-black text-sm overflow-hidden shrink-0">
                    {editForm.avatar ? (
                      <img src={editForm.avatar} alt="Preview" className="h-full w-full object-cover" />
                    ) : (
                      (() => {
                        if (!editForm.name) return 'US';
                        const parts = editForm.name.trim().split(/\s+/);
                        if (parts.length > 1) {
                          return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
                        }
                        return parts[0][0].toUpperCase();
                      })()
                    )}
                  </div>
                  <input 
                    type="file" 
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-indigo-500/10 file:text-indigo-500 hover:file:bg-indigo-500/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">Display Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.02] rounded-xl text-xs font-bold text-slate-700 dark:text-slate-250 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">Country</label>
                  <select
                    value={editForm.country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-night-800 rounded-xl text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    {MODAL_COUNTRIES_MAPPING.map(c => (
                      <option key={c.name} value={c.name} className="bg-white dark:bg-night-900 text-slate-800 dark:text-white">
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">Preferred Currency (Auto-Mapped)</label>
                  <select
                    value={editForm.currency}
                    onChange={(e) => setEditForm({ ...editForm, currency: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-night-800 rounded-xl text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="INR (₹)" className="bg-white dark:bg-night-900 text-slate-800 dark:text-white">INR (₹)</option>
                    <option value="USD ($)" className="bg-white dark:bg-night-900 text-slate-800 dark:text-white">USD ($)</option>
                    <option value="EUR (€)" className="bg-white dark:bg-night-900 text-slate-800 dark:text-white">EUR (€)</option>
                    <option value="GBP (£)" className="bg-white dark:bg-night-900 text-slate-800 dark:text-white">GBP (£)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsEditProfileOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-750 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all shadow-sm disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2.5 rounded-xl bg-indigo-650 hover:bg-indigo-600 text-white text-xs font-black uppercase transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving ? (
                    <>
                      <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Change Password Modal */}
      {isChangePasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="flex justify-between items-center px-6 py-5 border-b border-slate-150 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-500/10 dark:bg-cyan-400/10 text-indigo-600 dark:text-cyan-400">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-slate-900 dark:text-white">
                    Change Account Password
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ensure your account is using a strong password
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setIsChangePasswordOpen(false);
                  setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                }}
                disabled={isUpdatingPassword}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleChangePasswordSubmit} className="p-6 space-y-4">
              {/* Current Password Field */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    required
                    disabled={isUpdatingPassword}
                    placeholder="Enter current password"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 dark:border-white/10 bg-slate-50/70 dark:bg-[#1a1a1a] rounded-xl text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:focus:ring-cyan-400/30 focus:border-indigo-500 dark:focus:border-cyan-400 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                  >
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* New Password Field */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    required
                    minLength={6}
                    disabled={isUpdatingPassword}
                    placeholder="At least 6 characters"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 dark:border-white/10 bg-slate-50/70 dark:bg-[#1a1a1a] rounded-xl text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:focus:ring-cyan-400/30 focus:border-indigo-500 dark:focus:border-cyan-400 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password Field */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    minLength={6}
                    disabled={isUpdatingPassword}
                    placeholder="Re-enter new password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 dark:border-white/10 bg-slate-50/70 dark:bg-[#1a1a1a] rounded-xl text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:focus:ring-cyan-400/30 focus:border-indigo-500 dark:focus:border-cyan-400 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-150 dark:border-white/10">
                <button
                  type="button"
                  disabled={isUpdatingPassword}
                  onClick={() => {
                    setIsChangePasswordOpen(false);
                    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                  }}
                  className="profile-modal-btn-secondary px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="profile-modal-btn-primary px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isUpdatingPassword ? (
                    <>
                      <div className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Confirm Logout Modal (Unified Choice) */}
      {isLogoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
            {/* Modal Header */}
            <div className="flex justify-between items-center px-6 py-5 border-b border-slate-150 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 dark:bg-amber-400/10 text-amber-600 dark:text-amber-400">
                  <LogOut className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-slate-900 dark:text-white">
                    Sign Out of FinPulse
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Choose your logout preference below
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsLogoutOpen(false)}
                disabled={isLoggingOut}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Selection Options */}
              <div className="space-y-2.5 text-left">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setLogoutScope('current')}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    logoutScope === 'current'
                      ? 'border-blue-600 bg-blue-50/70 dark:border-cyan-400 dark:bg-cyan-950/20 text-blue-900 dark:text-cyan-300 font-extrabold shadow-sm'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.01] hover:bg-slate-100/70 dark:hover:bg-white/[0.03] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    logoutScope === 'current' 
                      ? 'border-blue-600 dark:border-cyan-400' 
                      : 'border-slate-400 dark:border-slate-600'
                  }`}>
                    {logoutScope === 'current' && <div className="w-2 h-2 rounded-full bg-blue-600 dark:bg-cyan-400" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-black block uppercase tracking-wide">This Device Only</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-snug">
                      Sign out of this browser session only. Other devices remain logged in.
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setLogoutScope('all')}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    logoutScope === 'all'
                      ? 'border-rose-500 bg-rose-50/70 dark:border-rose-400 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300 font-extrabold shadow-sm'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.01] hover:bg-slate-100/70 dark:hover:bg-white/[0.03] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    logoutScope === 'all' 
                      ? 'border-rose-500 dark:border-rose-400' 
                      : 'border-slate-400 dark:border-slate-600'
                  }`}>
                    {logoutScope === 'all' && <div className="w-2 h-2 rounded-full bg-rose-500 dark:bg-rose-400" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-black block uppercase tracking-wide">All Active Devices</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-snug">
                      Sign out from this and all other connected browsers and mobile devices.
                    </span>
                  </div>
                </button>
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-150 dark:border-white/10">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setIsLogoutOpen(false)}
                  className="profile-modal-btn-secondary flex-1 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={handleCombinedLogout}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                    logoutScope === 'all'
                      ? 'profile-modal-btn-danger'
                      : 'profile-modal-btn-primary'
                  }`}
                >
                  {isLoggingOut ? (
                    <>
                      <div className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Signing Out...</span>
                    </>
                  ) : (
                    <span>Confirm Sign Out</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Delete Account Permanently Modal */}
      {isDeleteAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 text-center space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">Delete Profile permanently</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                WARNING: This soft-deletes your user profile, watchlist settings, and portfolio details. This cannot be undone.
              </p>
            </div>
            <div className="flex gap-3 pt-2 border-t border-slate-150 dark:border-white/10">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setIsDeleteAccountOpen(false)}
                className="profile-modal-btn-secondary flex-1 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={handleDeleteAccount}
                className="profile-modal-btn-danger flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isDeletingAccount ? (
                  <>
                    <div className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Account</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}