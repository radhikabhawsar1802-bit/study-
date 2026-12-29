import { useCallback, useEffect, useState } from 'react';

export type AppTheme = 'sunset' | 'midnight' | 'ocean';

const STORAGE_KEY = 'studysphere_theme';
const THEME_ORDER: AppTheme[] = ['sunset', 'midnight', 'ocean'];

export const APP_THEMES: Array<{
  id: AppTheme;
  label: string;
  subtitle: string;
  swatch: string;
}> = [
  { id: 'sunset', label: 'YPT Orange', subtitle: 'Classic warm study timer', swatch: '#F05A28' },
  { id: 'midnight', label: 'Night Dark', subtitle: 'Easy on eyes at night', swatch: '#141923' },
  { id: 'ocean', label: 'Calm Blue', subtitle: 'Soft blue focus theme', swatch: '#2563EB' },
];

function readInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'sunset';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as AppTheme | null;
    if (saved && THEME_ORDER.includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'sunset';
}

export function useTheme() {
  const [theme, setThemeState] = useState<AppTheme>(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'midnight' ? '#141923' : theme === 'ocean' ? '#2563EB' : '#F05A28'
      );
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    });
  }, []);

  return { theme, setTheme, cycleTheme };
}
