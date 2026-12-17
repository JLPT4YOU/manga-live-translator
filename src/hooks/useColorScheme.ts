import { useCallback, useEffect, useState } from 'react';

export type ColorSchemePreference = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';
const MEDIA_QUERY = '(prefers-color-scheme: dark)';

function readStoredPreference(): ColorSchemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage access errors (e.g. blocked site data)
  }
  return 'system';
}

function readSystemTheme(): ResolvedColorScheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia(MEDIA_QUERY).matches ? 'dark' : 'light';
}

function syncMetaColorScheme(pref: ColorSchemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) return;
  meta.content = pref === 'system' ? 'light dark' : pref;
}

/**
 * Manages light/dark/system color-scheme preference, syncing `<meta name="color-scheme">`,
 * `localStorage`, system `matchMedia` changes, and cross-tab `storage` events.
 */
export function useColorScheme() {
  const [preference, setPreferenceState] = useState<ColorSchemePreference>(readStoredPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedColorScheme>(readSystemTheme);

  const resolvedTheme: ResolvedColorScheme =
    preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    syncMetaColorScheme(preference);
  }, [preference]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setPreferenceState(
          e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system'
        );
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setPreference = useCallback((next: ColorSchemePreference) => {
    setPreferenceState(next);
    syncMetaColorScheme(next);
    try {
      if (next === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage access errors; theme still applies to current session
    }
  }, []);

  const toggleQuick = useCallback(() => {
    const target: ResolvedColorScheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    setPreference(target === systemTheme ? 'system' : target);
  }, [resolvedTheme, systemTheme, setPreference]);

  return {
    preference,
    systemTheme,
    resolvedTheme,
    setPreference,
    toggleQuick,
  };
}
