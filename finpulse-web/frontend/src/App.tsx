// src/App.tsx

import React, { Suspense, lazy, useState, useEffect } from 'react';
import Header from './components/layout/header';
import Footer from './components/layout/footer';
import LoginModal from './features/auth/LoginModal';
import { Toaster } from 'react-hot-toast';
import { Routes, Route, Navigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import AssetChartModal from "./components/charts/AssetChartModal";
import { useChart } from "./context/ChartContext";
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from './context/ThemeContext';
import { profileService, clearProfileSessionCache } from './profile/services/profileService';

const Watchlist = lazy(() => import('./features/dashboard/components/Watchlist'));
const PortfolioDashboard = lazy(() => import('./features/portfolio/components/PortfolioDashboard'));
const PerformanceComparison = lazy(() => import('./features/dashboard/components/PerformanceComparison'));
const AssetDetails = lazy(() => import('./pages/AssetDetails'));
const News = lazy(() => import('./pages/News'));
const Profile = lazy(() => import('./pages/Profile'));
const Preferences = lazy(() => import('./profile/pages/Preferences'));
const StockScreener = lazy(() => import('./pages/StockScreener'));
const Pulse = lazy(() => import('./pages/Pulse'));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage'));

// Footer Pages
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const SystemStatus = lazy(() => import('./pages/SystemStatus'));
const ApiDocumentation = lazy(() => import('./pages/ApiDocumentation'));
const CookiePolicy = lazy(() => import('./pages/CookiePolicy'));
const RiskDisclosure = lazy(() => import('./pages/RiskDisclosure'));

// DRY Protected Route Wrapper
function ProtectedRoute({ isLoggedIn, children }: { isLoggedIn: boolean; children: React.ReactNode }) {
  if (!isLoggedIn) {
    return <Navigate to="/pulse" replace />;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const queryClient = useQueryClient();
  const { syncThemeFromProfile } = useTheme();
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!localStorage.getItem('finpulse_token'));

  // Scroll to top on navigation/page change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Sync saved theme preference from database profile once on load for logged-in users
  useEffect(() => {
    const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token');
    if (token) {
      profileService.getProfile()
        .then(data => {
          syncThemeFromProfile(data?.preferences?.theme);
        })
        .catch(() => {
          // Stale token handled on re-auth
        });
    }
  }, [syncThemeFromProfile]);

  // Force PIN verification on reload/load if logged in (only when token seems valid)
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(() => {
    const token = localStorage.getItem('finpulse_token');
    const pinVerified = sessionStorage.getItem('finpulse_pin_verified');
    return Boolean(token && pinVerified !== 'true');
  });

  // Listen for force-login events dispatched by any page when their API call returns 401
  useEffect(() => {
    const handleForceLogin = () => {
      localStorage.removeItem('finpulse_token');
      localStorage.removeItem('finpulse-token');
      sessionStorage.removeItem('finpulse_pin_verified');
      clearProfileSessionCache();
      setIsLoggedIn(false);
      setIsLoginModalOpen(true);
    };
    window.addEventListener('finpulse:force-login', handleForceLogin);
    return () => window.removeEventListener('finpulse:force-login', handleForceLogin);
  }, []);

  const {
    chartOpen,
    selectedAsset,
    closeChart,
  } = useChart();

  // Navigation items
  const navItems = [
    { id: 'pulse', label: 'Pulse' },
    { id: 'screener', label: 'Screener' },
    { id: 'portfolio', label: 'Portfolio' },
    { id: 'performance', label: 'Performance' },
    { id: 'watchlist', label: 'Watchlist' },
    { id: 'comparison', label: 'Compare' },
    { id: "news", label: "News" },
  ];

  return (
    <>
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={() => {
          setIsLoggedIn(true);
          sessionStorage.setItem('finpulse_pin_verified', 'true');
          setIsLoginModalOpen(false);
          clearProfileSessionCache();
          queryClient.invalidateQueries({ queryKey: ['watchlists'] });
          queryClient.invalidateQueries({ queryKey: ['portfolio-holdings'] });
          profileService.getProfile()
            .then(data => {
              syncThemeFromProfile(data?.preferences?.theme, true);
            })
            .catch(() => {
              syncThemeFromProfile(null, true);
            });
        }}
        onLogout={() => {
          setIsLoggedIn(false);
          setIsLoginModalOpen(false);
          clearProfileSessionCache();
          queryClient.setQueryData(['watchlists'], []);
          queryClient.removeQueries({ queryKey: ['watchlist-ai-rankings'] });
        }}
      />

      <div className="min-h-screen flex flex-col bg-[#f4f7fb] dark:bg-[#080808] text-slate-900 dark:text-[#f5f5f5] transition-colors duration-300 overflow-x-clip">

      <div className="fixed inset-0 pointer-events-none z-0 bg-grid opacity-60 dark:opacity-40 transition-opacity" />

      {/* Header */}
      <Header
        navItems={navItems}
        isLoggedIn={isLoggedIn}
        onLoginClick={() => setIsLoginModalOpen(true)}
      />

      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 4000,
          className: 'bg-white dark:bg-[#111111] dark:text-white border border-slate-200 dark:border-[#242424] shadow-xl rounded-xl text-sm font-bold',
          success: {
            iconTheme: {
              primary: '#10b981', // Emerald green
              secondary: '#ffffff',
            },
          },
          error: {
            iconTheme: {
              primary: '#f43f5e', // Rose red
              secondary: '#ffffff',
            },
          },
        }}
      />

      <main
        className={`relative z-10 mx-auto w-full flex-1 transition-all duration-500 ${location.pathname.startsWith('/screener')
          ? 'max-w-none px-4 sm:px-8 py-6'
          : 'max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8'
          }`}
      >
        <AssetChartModal
          open={chartOpen}
          onClose={closeChart}
          asset={
            selectedAsset || {
              symbol: "",
              yahooSymbol: "",
              name: "",
              exchange: "",
              type: "",
            }
          }
        />

        <AnimatePresence mode="wait">
          <Suspense
            fallback={
              <div className="flex items-center justify-center min-h-[50vh] text-xs font-mono text-slate-400 dark:text-slate-500 animate-pulse">
                Loading view...
              </div>
            }
          >
            <Routes location={location} key={location.pathname}>

            <Route path="/" element={<Navigate to="/pulse" replace />} />
            <Route path="/pulse" element={<Pulse />} />
            <Route path="/comparison" element={<ComparisonPage />} />

            <Route
              path="/watchlist"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <Watchlist />
                </ProtectedRoute>
              }
            />

            <Route
              path="/screener"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="w-full"
                >
                  <StockScreener />
                </motion.div>
              }
            />

            <Route
              path="/portfolio"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <PortfolioDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/performance"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <PerformanceComparison />
                </ProtectedRoute>
              }
            />

            <Route
              path="/asset/:symbol"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="w-full"
                >
                  <AssetDetails />
                </motion.div>
              }
            />

            <Route
              path="/news"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <News />
                </motion.div>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <Profile />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile/edit"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <Profile />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile/security"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <Profile />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile/preferences"
              element={
                <ProtectedRoute isLoggedIn={isLoggedIn}>
                  <Preferences />
                </ProtectedRoute>
              }
            />

            {/* Footer Routes */}
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/status" element={<SystemStatus />} />
            <Route path="/api-docs" element={<ApiDocumentation />} />
            <Route path="/cookies" element={<CookiePolicy />} />
            <Route path="/risk-disclosure" element={<RiskDisclosure />} />
            <Route path="*" element={<Navigate to="/pulse" replace />} />
          </Routes>
          </Suspense>
        </AnimatePresence>
      </main>

      <Footer />
      </div>
    </>
  );
}
