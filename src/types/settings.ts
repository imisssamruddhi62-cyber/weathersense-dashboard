export type Theme = 'dark' | 'light';
export type TempUnit = 'C' | 'F';
export type TimeFormat = '12h' | '24h';
export type RangeKey = '15m' | '1h' | '6h' | '24h';
/** How the rain sensor's digital output is interpreted. "unconfigured" never claims rain or dry. */
export type RainPolarity = 'unconfigured' | 'high' | 'low';

export interface Settings {
  theme: Theme;
  tempUnit: TempUnit;
  chartRange: RangeKey;
  /** Data older than this (by the record's own timestamp) is shown as stale. */
  staleThresholdSec: number;
  rainPolarity: RainPolarity;
  timeFormat: TimeFormat;
}

export const RANGE_KEYS: readonly RangeKey[] = ['15m', '1h', '6h', '24h'];
export const RANGE_MS: Record<RangeKey, number> = {
  '15m': 15 * 60_000,
  '1h': 60 * 60_000,
  '6h': 6 * 60 * 60_000,
  '24h': 24 * 60 * 60_000,
};
export const RANGE_LABEL: Record<RangeKey, string> = {
  '15m': '15 minutes',
  '1h': '1 hour',
  '6h': '6 hours',
  '24h': '24 hours',
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  tempUnit: 'C',
  chartRange: '1h',
  staleThresholdSec: 300,
  rainPolarity: 'unconfigured',
  timeFormat: '24h',
};
