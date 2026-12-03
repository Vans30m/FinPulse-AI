import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { profileService } from '../profile/services/profileService';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode, syncToBackend?: boolean) => void;
  syncThemeFromProfile: (serverTheme?: string | null, forceOnLogin?: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyThemeToDOM(themeMode: ThemeMode) {
  const root = window.document.documentElement;
  if (themeMode === 'system') {
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (systemPrefersDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  } else if (themeMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('theme');
    return isValidThemeMode(saved) ? saved : 'light';
  });

  // Prevents an in-flight getProfile() response from reverting a manual toggle.
  const hasManualChangeRef = useRef(false);

  const setTheme = useCallback((nextTheme: ThemeMode, syncToBackend = true) => {
    if (syncToBackend) {
      hasManualChangeRef.current = true;
    }

    setThemeState(nextTheme);
    localStorage.setItem('theme', nextTheme);
    applyThemeToDOM(nextTheme);

    if (syncToBackend) {
      const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token');
      if (token) {
        profileService.updatePreferences({ preferences: { theme: nextTheme } as any }).catch(() => {});
      }
    }
  }, []);

  const syncThemeFromProfile = useCallback((serverTheme?: string | null, forceOnLogin = false) => {
    if (!forceOnLogin && hasManualChangeRef.current) {
      return;
    }

    if (isValidThemeMode(serverTheme)) {
      setThemeState(serverTheme);
      localStorage.setItem('theme', serverTheme);
      applyThemeToDOM(serverTheme);
    } else if (forceOnLogin) {
      setThemeState('light');
      localStorage.setItem('theme', 'light');
      applyThemeToDOM('light');
    }
  }, []);

  useEffect(() => {
    applyThemeToDOM(theme);

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyThemeToDOM('system');
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, syncThemeFromProfile }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}