import { useEffect, useState } from 'react';
import type { TranslatorSettings } from '../types/manga.types.ts';

const STORAGE_KEY = 'mangaflow_translator_settings_v1';

const DEFAULT_SETTINGS: TranslatorSettings = {
  apiKey: '',
  model: 'gemini-3.5-flash-lite',
  sourceLanguage: 'auto',
  fontStyle: 'manga-hand',
  fontScale: 1,
  includeSfx: false,
  contextHint: '',
  webpOnly: true,
  readingLayout: 'paged',
  nhentaiApiKey: '',
  nhentaiApiBase: '',
  blacklistedTags: [],
};

export function useTranslatorSettings() {
  const [settings, setSettings] = useState<TranslatorSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(saved) as Partial<TranslatorSettings>) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [hasServerApiKey, setHasServerApiKey] = useState(false);
  const [hasServerNhentaiKey, setHasServerNhentaiKey] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data: { hasServerApiKey?: boolean; hasNhentaiApiKey?: boolean }) => {
        setHasServerApiKey(Boolean(data.hasServerApiKey));
        setHasServerNhentaiKey(Boolean(data.hasNhentaiApiKey));
      })
      .catch(() => {});
  }, []);

  const updateSettings = (patch: Partial<TranslatorSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const hasActiveApiKey = Boolean(settings.apiKey.trim()) || hasServerApiKey;

  return {
    settings,
    updateSettings,
    hasServerApiKey,
    hasServerNhentaiKey,
    hasActiveApiKey,
  };
}
