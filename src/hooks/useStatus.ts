import { useMemo } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { useWeather } from '@/context/WeatherContext';
import { deriveStatus, type StatusInfo } from '@/lib/status';
import { useNow } from '@/hooks/useNow';

/** Combined Firebase-listener and ESP32-freshness status, recalculated every second. */
export function useStatus(): StatusInfo {
  const { latest, networkConnected } = useWeather();
  const { settings } = useSettings();
  const now = useNow(1000);
  return useMemo(
    () => deriveStatus({ latest, networkConnected, now, staleThresholdSec: settings.staleThresholdSec }),
    [latest, networkConnected, now, settings.staleThresholdSec],
  );
}
