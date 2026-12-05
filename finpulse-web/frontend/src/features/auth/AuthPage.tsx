import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import Logo from '../../assets/Logo.png';

export default function AuthPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Simulate authentication and route back to dashboard
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 dark:bg-[#0A0A0A] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden">
      
      {/* Background Grid Layer */}
      <div className="absolute inset-0 pointer-events-none z-0 bg-grid opacity-60 dark:opacity-40" />

      {/* Top Navigation Bar (Minimal) */}
      <div className="absolute top-0 w-full p-6 z-20 flex justify-between items-center">
        <Link 
          to="/" 
          className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      {/* Centered Auth Card */}
      <div className="relative z-10 w-full max-w-md mx-auto px-4 sm:px-0 animate-in fade-in zoom-in-95 duration-300">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-7">
          <div className="flex items-center gap-2 mb-3">
            <img src={Logo} alt="FinPulse" className="h-9 w-9 shrink-0 object-contain" />
            <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
              FinPulse<span className="text-blue-600 dark:text-blue-500 font-extrabold">.ai</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400">
            {isSignUp ? 'Create your account to access your workspace.' : 'Sign in to access your workspace.'}
          </p>
        </div>

        {/* Auth Form Card */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] p-7 sm:p-8 shadow-sm dark:shadow-none">
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Email Input */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-neutral-500" />
                <input
                  type="email"
                  required
                  className="w-full rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-blue-600 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-[#141414] focus:outline-none transition-colors"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Password
                </label>
                {!isSignUp && (
                  <a href="#" className="text-xs font-medium text-blue-600 dark:text-blue-500 hover:underline">
                    Forgot password?
                  </a>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-neutral-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  className="w-full rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] pl-10 pr-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-blue-600 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-[#141414] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-neutral-500 dark:hover:text-neutral-200 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition-colors mt-2"
            >
              {isSignUp ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          {/* Social Logins Divider */}
          <div className="mt-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#242424]" />
            <span className="text-[11px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-wider">
              Or continue with
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#242424]" />
          </div>

          {/* OAuth Placeholder Button */}
          <button className="mt-5 w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#171717] py-2.5 text-sm font-semibold text-slate-700 dark:text-neutral-200 transition-colors hover:bg-slate-50 dark:hover:bg-[#1C1C1C]">
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Google
          </button>
        </div>

        {/* Toggle Sign Up / Login */}
        <div className="mt-6 text-center text-sm text-slate-500 dark:text-neutral-400">
          {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button 
            onClick={() => setIsSignUp(!isSignUp)}
            className="font-semibold text-blue-600 dark:text-blue-500 hover:underline"
          >
            {isSignUp ? 'Sign In' : 'Create one'}
          </button>
        </div>

        {/* Security Trust Badge */}
        <div className="mt-10 flex items-center justify-center gap-2 text-xs text-slate-400 dark:text-neutral-500">
          <ShieldCheck className="h-4 w-4 text-slate-400 dark:text-neutral-500" />
          <span>PIN &amp; session encryption enabled</span>
        </div>

      </div>
    </div>
  );
}