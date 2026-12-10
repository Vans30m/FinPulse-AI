import { useState, useEffect, useRef } from 'react';
import { X, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import { useAppData } from '../../context/AppDataContext';
import API_BASE_URL, { apiFetch, ApiRequestError } from "../../config/api";
import Logo from '../../assets/Logo.png';

const LABEL_CLASS = 'block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400 mb-1.5';
const INPUT_CLASS = 'w-full rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-blue-600 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-[#141414] focus:outline-none transition-colors';
const PRIMARY_BTN_CLASS = 'w-full rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2';
const ICON_BOX_CLASS = 'mb-5 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#171717] text-blue-600 dark:text-blue-500';
const ERROR_BOX_CLASS = 'mt-4 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 text-center';

function SpinnerLabel({ label }: { label: string }) {
  return (
    <>
      <svg className="animate-spin h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      {label}
    </>
  );
}

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: () => void;
  onLogout?: () => void;
}

type AuthStep = 'email' | 'otp-verification' | 'reset-pin' | 'set-pin' | 'enter-pin' | 'profile-setup' | 'forgot-password' | 'reset-password';

export default function LoginModal({ isOpen, onClose, onLoginSuccess, onLogout }: LoginModalProps) {
  const { setUser } = useAppData();
  const [step, setStep] = useState<AuthStep>('email');

  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPin, setNewPin] = useState('');
  const [bio, setBio] = useState('');
  const [profileUserId, setProfileUserId] = useState('');
  const [resetPasswordOtp, setResetPasswordOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinSubmitLockRef = useRef(false);

  const loginWithGoogle = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setGoogleLoading(true);
      try {
        const userInfoResponse = await apiFetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
        });
        const userInfo = await userInfoResponse.json();
        if (userInfo.email) {
          setEmail(userInfo.email);

          const backendRes = await apiFetch(`${API_BASE_URL}/api/auth/google-login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: tokenResponse.access_token }),
          });

          if (backendRes.ok) {
            const data = await backendRes.json();
            localStorage.setItem('finpulse_token', data.token);
            localStorage.setItem('finpulse-user', JSON.stringify(data.user));
            setUser(data.user);

            if (data.isNewUser && data.user?.email) {
              fetch('https://api.emailjs.com/api/v1.0/email/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  service_id: import.meta.env.VITE_EMAILJS_SERVICE_ID,
                  template_id: import.meta.env.VITE_EMAILJS_WELCOME_TEMPLATE_ID,
                  user_id: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
                  template_params: {
                    to_email: data.user.email,
                    email: data.user.email,
                    user_email: data.user.email,
                    to_name: data.user.name || data.user.email.split('@')[0],
                    name: data.user.name || data.user.email.split('@')[0],
                  },
                }),
              }).catch(() => {});
            }

            if (data.hasPin) {
              sessionStorage.setItem('finpulse_pin_verified', 'true');
              onLoginSuccess();
            } else {
              setStep('set-pin');
            }
          } else {
            const errData = await backendRes.json();
            setError(errData.error || 'Google Login database error.');
          }
        } else {
          setError('Failed to retrieve user email from Google.');
        }
      } catch (err) {
        console.error("Google authentication failed:", err);
        setError(err instanceof ApiRequestError ? err.message : 'Google authentication failed.');
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: () => {
      setError('Google Login Failed. Please try again.');
      setGoogleLoading(false);
    },
  });

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      if (pinTimerRef.current) {
        clearTimeout(pinTimerRef.current);
        pinTimerRef.current = null;
      }
      pinSubmitLockRef.current = false;
      const token = localStorage.getItem('finpulse_token');
      const pinVerified = sessionStorage.getItem('finpulse_pin_verified');
      if (token && pinVerified !== 'true') {
        const storedUser = localStorage.getItem('finpulse-user');
        if (storedUser) {
          try {
            const userObj = JSON.parse(storedUser);
            setEmail(userObj.email || '');
          } catch (e) {
            console.error(e);
          }
        }
        setStep('enter-pin');
      } else {
        setStep('email');
        setEmail('');
      }
      setPin('');
      setError('');
      setIsRegisterMode(false);
      setName('');
      setPassword('');
      setOtpCode('');
      setResetOtp('');
      setNewPin('');
      setBio('');
      setProfileUserId('');
      setResetPasswordOtp('');
      setNewPassword('');
      setLoading(false);
      setIsSuccess(false);
      setGoogleLoading(false);
    }
  }, [isOpen]);

  const parseJsonResponse = async (res: Response) => {
    const text = await res.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiRequestError('Unexpected server response. Please try again.');
    }
  };

  const handleTraditionalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Email and password are required.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isRegisterMode ? 'register' : 'login';
      const res = await apiFetch(`${API_BASE_URL}/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        if (data.requiresVerification) {
          setStep('otp-verification');
          setOtpCode('');
        } else {
          localStorage.setItem('finpulse_token', data.token);
          localStorage.setItem('finpulse-user', JSON.stringify(data.user));
          setUser(data.user);
          onLoginSuccess();
        }
      } else {
        setError(data.error || 'Authentication failed.');
      }
    } catch (err) {
      console.error('Traditional auth failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (otpCode.length !== 6) {
      setError('Please enter a 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isRegisterMode ? 'verify-otp' : 'login-verify-otp';
      const res = await apiFetch(`${API_BASE_URL}/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password, code: otpCode })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        if (isRegisterMode) {
          localStorage.setItem('finpulse_token', data.token);
          localStorage.setItem('finpulse-user', JSON.stringify(data.user));
          setUser(data.user);
          setProfileUserId(data.user.id);
          if (data.user?.email) {
            fetch('https://api.emailjs.com/api/v1.0/email/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                service_id: import.meta.env.VITE_EMAILJS_SERVICE_ID,
                template_id: import.meta.env.VITE_EMAILJS_WELCOME_TEMPLATE_ID,
                user_id: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
                template_params: {
                  to_email: data.user.email,
                  email: data.user.email,
                  user_email: data.user.email,
                  to_name: data.user.name || data.user.email.split('@')[0],
                  name: data.user.name || data.user.email.split('@')[0],
                },
              }),
            }).catch(() => {});
          }
          setStep('profile-setup');
        } else {
          if (data.hasPin) {
            setStep('enter-pin');
          } else {
            setStep('set-pin');
          }
        }
      } else {
        setError(data.error || 'Verification failed.');
      }
    } catch (err) {
      console.error('OTP verification failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPinClick = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch(`${API_BASE_URL}/api/auth/forgot-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        setStep('reset-pin');
        setResetOtp('');
        setNewPin('');
      } else {
        setError(data.error || 'Failed to request PIN reset.');
      }
    } catch (err) {
      console.error('Forgot PIN request failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (resetOtp.length !== 6) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }
    if (newPin.length !== 6) {
      setError('Please enter your new 6-digit PIN.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(`${API_BASE_URL}/api/auth/reset-pin-with-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: resetOtp, newPin })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        localStorage.setItem('finpulse_token', data.token);
        localStorage.setItem('finpulse-user', JSON.stringify(data.user));
        setUser(data.user);
        sessionStorage.setItem('finpulse_pin_verified', 'true');
        onLoginSuccess();
      } else {
        setError(data.error || 'Reset PIN failed.');
      }
    } catch (err) {
      console.error('Reset PIN failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email) {
      setError('Email address is required.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(`${API_BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        setStep('reset-password');
        setResetPasswordOtp('');
        setNewPassword('');
      } else {
        setError(data.error || 'Failed to request password reset.');
      }
    } catch (err) {
      console.error('Forgot password request failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (resetPasswordOtp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (!newPassword) {
      setError('Please enter your new password.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(`${API_BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: resetPasswordOtp, newPassword })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        localStorage.setItem('finpulse_token', data.token);
        localStorage.setItem('finpulse-user', JSON.stringify(data.user));
        setUser(data.user);
        onLoginSuccess();
      } else {
        setError(data.error || 'Failed to reset password.');
      }
    } catch (err) {
      console.error('Reset password failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleProfileSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Display Name is required.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(`${API_BASE_URL}/api/auth/update-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: profileUserId, name, bio })
      });

      const data = await parseJsonResponse(res);
      if (res.ok) {
        localStorage.setItem('finpulse-user', JSON.stringify(data.user));
        setUser(data.user);
        onLoginSuccess();
      } else {
        setError(data.error || 'Failed to update profile.');
      }
    } catch (err) {
      console.error('Profile setup failed:', err);
      setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };




  // Focus the hidden PIN input when stepping into PIN modes
  useEffect(() => {
    if (step === 'set-pin' || step === 'enter-pin') {
      inputRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    return () => {
      if (pinTimerRef.current) {
        clearTimeout(pinTimerRef.current);
        pinTimerRef.current = null;
      }
      pinSubmitLockRef.current = false;
    };
  }, []);

  if (!isOpen) return null;

  const handlePinChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (loading || isSuccess || pinSubmitLockRef.current) return;
    // Only allow numbers
    const val = e.target.value.replace(/\D/g, '');
    if (val.length <= 6) {
      setPin(val);
      setError('');
    }

    if (pinTimerRef.current) {
      clearTimeout(pinTimerRef.current);
      pinTimerRef.current = null;
    }

    // Auto-submit when 6 digits are entered
    if (val.length === 6) {
      pinSubmitLockRef.current = true;
      // Delay slightly to let the 6th digit render on the screen
      pinTimerRef.current = setTimeout(async () => {
        setLoading(true);
        try {
          if (step === 'set-pin') {
            const res = await apiFetch(`${API_BASE_URL}/api/auth/set-pin`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, pin: val })
            });

            if (res.ok) {
              const data = await res.json();
              localStorage.setItem('finpulse_token', data.token);
              localStorage.setItem('finpulse-user', JSON.stringify(data.user));
              setUser(data.user);
              sessionStorage.setItem('finpulse_pin_verified', 'true');
              setIsSuccess(true);
              // Wait 800ms for verification success animation to show
              await new Promise(resolve => setTimeout(resolve, 800));
              setProfileUserId(data.user.id);
              setStep('profile-setup');
            } else {
              const errData = await res.json();
              setError(errData.error || 'Failed to save PIN.');
              setPin('');
            }
          } else if (step === 'enter-pin') {
            const res = await apiFetch(`${API_BASE_URL}/api/auth/verify-pin`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, pin: val })
            });

            if (res.ok) {
              const data = await res.json();
              // Backend says no PIN is set up — redirect to set-pin flow
              if (data.needsPinSetup) {
                setPin('');
                setStep('set-pin');
                return;
              }
              localStorage.setItem('finpulse_token', data.token);
              localStorage.setItem('finpulse-user', JSON.stringify(data.user));
              setUser(data.user);
              if (data.user?.preferences) {
                try {
                  const prefs = typeof data.user.preferences === 'string' ? JSON.parse(data.user.preferences) : data.user.preferences;
                  if (prefs?.theme) {
                    localStorage.setItem('theme', prefs.theme);
                    if (prefs.theme === 'dark') {
                      document.documentElement.classList.add('dark');
                    } else if (prefs.theme === 'light') {
                      document.documentElement.classList.remove('dark');
                    }
                  }
                } catch {}
              }
              sessionStorage.setItem('finpulse_pin_verified', 'true');
              setIsSuccess(true);
              // Wait 800ms for verification success animation to show
              await new Promise(resolve => setTimeout(resolve, 800));
              onLoginSuccess();
            } else {
              const errData = await res.json();
              if (errData.error === 'User or PIN not set up') {
                setError('PIN not set up. Redirecting to set up your PIN...');
                setPin('');
                setTimeout(() => {
                  setStep('set-pin');
                  setError('');
                }, 1500);
              } else {
                setError(errData.error || 'Incorrect PIN. Please try again.');
                setPin('');
              }
            }
          }
        } catch (err) {
          console.error("PIN authentication failed:", err);
          setError(err instanceof ApiRequestError ? err.message : 'Connection error. Please try again.');
          setPin('');
        } finally {
          setLoading(false);
          pinSubmitLockRef.current = false;
        }
      }, 250);
    }
  };



  const isForcePin = !!localStorage.getItem('finpulse_token') && sessionStorage.getItem('finpulse_pin_verified') !== 'true';

  return (
    <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-4 sm:p-6 pt-16 sm:pt-6">
      <div
        className="absolute inset-0 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={() => {
          if (!isForcePin) {
            onClose();
          }
        }}
      />

      <div className="relative z-10 flex w-full max-w-3xl overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#111111] shadow-xl dark:shadow-none animate-in fade-in zoom-in-95 duration-200">

        {/* LEFT PANE: Brand & Workspace Summary */}
        <div className="relative hidden md:flex md:w-[42%] flex-col justify-between bg-slate-50 dark:bg-[#0A0A0A] border-r border-slate-200 dark:border-[#242424] p-8 lg:p-9">
          <div>
            <div className="flex items-center gap-2 mb-6">
              <img src={Logo} alt="FinPulse" className="h-8 w-8 shrink-0 object-contain" />
              <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                FinPulse<span className="text-blue-600 dark:text-blue-500 font-extrabold">.ai</span>
              </span>
            </div>

            <h2 className="text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-white">
              Market &amp; Portfolio Workspace
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-neutral-400">
              Monitor global equities, manage holdings, and review benchmark analytics from one account.
            </p>
          </div>

          <div className="my-6 space-y-3 border-t border-slate-200 dark:border-[#242424] pt-6">
            <div className="border-l-2 border-blue-600 dark:border-blue-500 pl-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Equities &amp; Market Feeds</p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">NSE, BSE &amp; US market quotes</p>
            </div>
            <div className="border-l-2 border-slate-300 dark:border-[#2A2A2A] pl-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Portfolio &amp; Watchlists</p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Live P&amp;L tracking and paper trading</p>
            </div>
            <div className="border-l-2 border-slate-300 dark:border-[#2A2A2A] pl-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Performance Attribution</p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">Rolling CAGR and benchmark comparison</p>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-slate-200 dark:border-[#242424] pt-4 text-[11px] font-medium text-slate-500 dark:text-neutral-500">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 shrink-0" />
            <span>PIN-protected session access</span>
          </div>
        </div>

        {/* RIGHT PANE: Authentication Forms */}
        <div className="relative w-full p-6 sm:p-9 md:w-[58%] bg-white dark:bg-[#111111]">
          {!isForcePin && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-neutral-500 dark:hover:bg-[#171717] dark:hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="mx-auto flex h-full max-w-sm flex-col justify-center">

            {/* STEP 1: EMAIL & OAUTH */}
            {step === 'email' && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">
                <div className="mb-5 flex md:hidden items-center gap-2">
                  <img src={Logo} alt="FinPulse" className="h-7 w-7 shrink-0 object-contain" />
                  <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white">
                    FinPulse<span className="text-blue-600 dark:text-blue-500 font-extrabold">.ai</span>
                  </span>
                </div>
                <h2 className="mb-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isRegisterMode ? 'Create your account' : 'Sign in to FinPulse'}
                </h2>

                {/* Tab selector */}
                <div className="flex border-b border-slate-200 dark:border-[#242424] mb-5">
                  <button
                    type="button"
                    onClick={() => { setIsRegisterMode(false); setError(''); }}
                    className={`flex-1 pb-2.5 text-sm font-semibold border-b-2 transition-colors ${!isRegisterMode
                      ? 'border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-500'
                      : 'border-transparent text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white'
                      }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsRegisterMode(true); setError(''); }}
                    className={`flex-1 pb-2.5 text-sm font-semibold border-b-2 transition-colors ${isRegisterMode
                      ? 'border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-500'
                      : 'border-transparent text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white'
                      }`}
                  >
                    Sign Up
                  </button>
                </div>

                <form onSubmit={handleTraditionalSubmit} className="space-y-4 mb-5">
                  {isRegisterMode && (
                    <div>
                      <label className={LABEL_CLASS}>Name</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <div>
                    <label className={LABEL_CLASS}>Email address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Password</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className={INPUT_CLASS}
                    />
                  </div>

                  {!isRegisterMode && (
                    <div className="text-left -mt-1">
                      <button
                        type="button"
                        onClick={() => { setStep('forgot-password'); setError(''); }}
                        className="text-xs font-medium text-blue-600 dark:text-blue-500 hover:underline focus:outline-none"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {loading ? (
                      <SpinnerLabel label="Processing..." />
                    ) : (
                      isRegisterMode ? 'Create Account' : 'Sign In'
                    )}
                  </button>
                </form>

                <div className="relative flex items-center justify-center my-5">
                  <div className="absolute w-full border-t border-slate-200 dark:border-[#242424]" />
                  <span className="relative bg-white dark:bg-[#111111] px-3 text-[11px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-wider">
                    or
                  </span>
                </div>

                {/* Google Sign-in */}
                <button
                  type="button"
                  disabled={googleLoading || loading}
                  onClick={() => loginWithGoogle()}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#171717] py-2.5 text-sm font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-[#1C1C1C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  {googleLoading ? 'Connecting...' : 'Continue with Google'}
                </button>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}
              </div>
            )}

            {/* STEP 3: OTP VERIFICATION */}
            {step === 'otp-verification' && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">
                <button
                  type="button"
                  onClick={() => setStep('email')}
                  className="mb-5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
                >
                  ← Back
                </button>

                <div className={ICON_BOX_CLASS}>
                  <LockKeyhole className="h-5 w-5" />
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  Verify your email
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mb-7 leading-relaxed">
                  We've sent a 6-digit verification code to <span className="font-semibold text-slate-700 dark:text-neutral-200">{email}</span>. Enter it below to {isRegisterMode ? 'complete registration' : 'sign in'}.
                </p>

                <form onSubmit={handleOtpSubmit} className="space-y-4">
                  <div>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter code"
                      className={`${INPUT_CLASS} text-center font-mono font-bold text-lg ${otpCode ? 'tracking-[10px] pl-[18px]' : 'tracking-normal'}`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {loading ? <SpinnerLabel label="Verifying..." /> : 'Verify'}
                  </button>
                </form>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}
              </div>
            )}

            {/* STEP 3.5: FORGOT PASSWORD */}
            {step === 'forgot-password' && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">
                <button
                  type="button"
                  onClick={() => setStep('email')}
                  className="mb-5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
                >
                  ← Back to Login
                </button>

                <div className={ICON_BOX_CLASS}>
                  <LockKeyhole className="h-5 w-5" />
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  Forgot Password
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mb-6 leading-relaxed">
                  Enter your email address and we'll send a 6-digit code to reset your password.
                </p>

                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                  <div>
                    <label className={LABEL_CLASS}>Email address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {loading ? <SpinnerLabel label="Sending code..." /> : 'Send Verification Code'}
                  </button>
                </form>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}
              </div>
            )}

            {/* STEP 3.6: RESET PASSWORD */}
            {step === 'reset-password' && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">
                <button
                  type="button"
                  onClick={() => setStep('forgot-password')}
                  className="mb-5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
                >
                  ← Back
                </button>

                <div className={ICON_BOX_CLASS}>
                  <LockKeyhole className="h-5 w-5" />
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  Reset Password
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mb-6 leading-relaxed">
                  Enter the 6-digit OTP code sent to <span className="font-semibold text-slate-700 dark:text-neutral-200">{email}</span> and choose a new password.
                </p>

                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  <div>
                    <label className={LABEL_CLASS}>Verification Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      value={resetPasswordOtp}
                      onChange={(e) => setResetPasswordOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit OTP"
                      className={`${INPUT_CLASS} text-center font-mono font-bold text-base ${resetPasswordOtp ? 'tracking-[10px] pl-[18px]' : 'tracking-normal'}`}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>New Password</label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {loading ? <SpinnerLabel label="Resetting..." /> : 'Reset Password & Sign In'}
                  </button>
                </form>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}
              </div>
            )}

            {/* STEP 4: RESET PIN WITH OTP */}
            {step === 'reset-pin' && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">
                <button
                  type="button"
                  onClick={() => setStep('enter-pin')}
                  className="mb-5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
                >
                  ← Back
                </button>

                <div className={ICON_BOX_CLASS}>
                  <LockKeyhole className="h-5 w-5" />
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  Reset your PIN
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mb-6 leading-relaxed">
                  We've sent a 6-digit code to <span className="font-semibold text-slate-700 dark:text-neutral-200">{email}</span>. Enter the code and your new 6-digit PIN below.
                </p>

                <form onSubmit={handleResetPinSubmit} className="space-y-4">
                  <div>
                    <label className={LABEL_CLASS}>Email OTP Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit OTP"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>New 6-Digit PIN</label>
                    <input
                      type="password"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter new 6-digit PIN"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {loading ? <SpinnerLabel label="Resetting..." /> : 'Reset PIN & Log In'}
                  </button>
                </form>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}
              </div>
            )}

            {/* STEP 5: PROFILE SETUP */}
            {step === 'profile-setup' && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">
                <div className={ICON_BOX_CLASS}>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  Set up your profile
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mb-6 leading-relaxed">
                  Complete your account details to continue.
                </p>

                <form onSubmit={handleProfileSetupSubmit} className="space-y-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Display Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Bio <span className="text-slate-400 dark:text-neutral-500 font-normal normal-case">(Optional)</span>
                    </label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Brief note about your portfolio focus..."
                      rows={3}
                      className={`${INPUT_CLASS} resize-none`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {loading ? <SpinnerLabel label="Saving..." /> : 'Save & Finish Setup'}
                  </button>
                </form>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}
              </div>
            )}

            {/* STEP 2: PIN ENTRY / CREATION */}
            {(step === 'set-pin' || step === 'enter-pin') && (
              <div className="animate-in slide-in-from-right-4 fade-in duration-200">

                <button
                  type="button"
                  onClick={() => {
                    if (isForcePin) {
                      localStorage.removeItem('finpulse_token');
                      localStorage.removeItem('finpulse-user');
                      sessionStorage.removeItem('finpulse_pin_verified');
                      setUser({ name: 'User', email: 'user@example.com', currency: 'INR (₹)' });
                      if (onLogout) {
                        onLogout();
                      }
                      setStep('email');
                    } else {
                      setStep('email');
                    }
                  }}
                  className="mb-5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
                >
                  {isForcePin ? '← Sign Out' : '← Back'}
                </button>

                <div className={ICON_BOX_CLASS}>
                  <LockKeyhole className="h-5 w-5" />
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  {step === 'set-pin' ? 'Set up a 6-digit PIN' : 'Enter your PIN'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mb-7 leading-relaxed">
                  {step === 'set-pin'
                    ? 'Create a 6-digit PIN to quickly unlock your workspace.'
                    : <>Signed in as <span className="font-medium text-slate-700 dark:text-neutral-200">{email}</span>. Enter your PIN to continue.</>}
                </p>

                {/* Hidden input synced with 6-slot PIN indicator */}
                <div className="relative mb-6">
                  {isSuccess ? (
                    <div className="flex flex-col items-center justify-center py-2 space-y-2 animate-in zoom-in-95 duration-200">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                      <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        PIN Verified
                      </p>
                    </div>
                  ) : (
                    <>
                      <input
                        ref={inputRef}
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={pin}
                        disabled={loading}
                        onChange={handlePinChange}
                        aria-label={step === 'set-pin' ? 'Create 6-digit PIN' : 'Enter 6-digit PIN'}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-text z-20 disabled:cursor-not-allowed"
                      />

                      <div className="flex gap-2.5 sm:gap-3 justify-between pointer-events-none">
                        {[...Array(6)].map((_, i) => {
                          const isFocused = pin.length === i && !loading;
                          const isFilled = pin.length > i;
                          return (
                            <div
                              key={i}
                              className={`flex h-12 flex-1 items-center justify-center rounded-lg border font-mono transition-colors duration-150 ${
                                loading
                                  ? 'border-slate-200 dark:border-[#242424] bg-slate-100/60 dark:bg-[#171717] opacity-60'
                                  : isFocused
                                  ? 'border-blue-600 dark:border-blue-500 bg-white dark:bg-[#171717] ring-2 ring-blue-600/15 dark:ring-blue-500/20'
                                  : isFilled
                                  ? 'border-slate-300 dark:border-[#333333] bg-slate-100/70 dark:bg-[#171717]'
                                  : 'border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A]'
                              }`}
                            >
                              {isFilled ? (
                                <span className="h-2 w-2 rounded-full bg-slate-900 dark:bg-white" />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>

                      {loading && (
                        <div className="mt-4 flex items-center justify-center">
                          <svg className="animate-spin h-4 w-4 text-blue-600 dark:text-blue-500" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {error && <p className={ERROR_BOX_CLASS}>{error}</p>}

                {step === 'enter-pin' && (
                  <button
                    type="button"
                    onClick={handleForgotPinClick}
                    className="mt-4 w-full text-center text-xs font-semibold text-blue-600 dark:text-blue-500 hover:underline"
                  >
                    Forgot PIN?
                  </button>
                )}

              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}