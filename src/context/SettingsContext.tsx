import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, RANGE_KEYS, type Settings } from '@/types/settings';
import { isRecord } from '@/lib/utils';

/** Only non-sensitive UI preferences are stored here. No credentials ever go to browser storage. */
const STORAGE_KEY = 'weathersense:settings:v1';

function sanitize(raw: unknown): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  if (!isRecord(raw)) return s;
  if (raw.theme === 'dark' || raw.theme === 'light') s.theme = raw.theme;
  if (raw.tempUnit === 'C' || raw.tempUnit === 'F') s.tempUnit = raw.tempUnit;
  if (typeof raw.chartRange === 'string' && (RANGE_KEYS as readonly string[]).includes(raw.chartRange)) {
    s.chartRange = raw.chartRange as Settings['chartRange'];
  }
  if (typeof raw.staleThresholdSec === 'number' && raw.staleThresholdSec >= 10 && raw.staleThresholdSec <= 86_400) {
    s.staleThresholdSec = Math.round(raw.staleThresholdSec);
  }
  if (raw.rainPolarity === 'unconfigured' || raw.rainPolarity === 'high' || raw.rainPolarity === 'low') {
    s.rainPolarity = raw.rainPolarity;
  }
  if (raw.timeFormat === '12h' || raw.timeFormat === '24h') s.timeFormat = raw.timeFormat;
  return s;
}

function load(): Settings {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return sanitize(text ? JSON.parse(text) : null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

interface SettingsContextValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);

  // Apply the theme and persist preferences.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* storage unavailable (private mode): settings simply last for this session */
    }
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => sanitize({ ...prev, ...patch }));
  }, []);
  const reset = useCallback(() => setSettings({ ...DEFAULT_SETTINGS }), []);

  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
