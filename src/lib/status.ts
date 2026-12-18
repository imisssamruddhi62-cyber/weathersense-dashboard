import type { LatestState } from '@/context/WeatherContext';
import { formatAge } from '@/lib/format';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export type HeadlineState = 'connecting' | 'live' | 'live-unknown' | 'waiting' | 'stale' | 'offline' | 'error';

export type FreshnessState = 'fresh' | 'stale' | 'unknown' | 'none';

export interface StatusInfo {
  headline: HeadlineState;
  label: string;
  tone: Tone;
  /** Firebase listener / connection. Independent from device freshness. */
  listener: { label: string; tone: Tone };
  /** Whether the ESP32 is still sending data, judged ONLY from a trustworthy record timestamp. */
  freshness: { state: FreshnessState; label: string; tone: Tone; detail: string };
  /** Trustworthy record timestamp (epoch ms) or null. Never derived from uptime_ms. */
  lastRecordMs: number | null;
  ageMs: number | null;
  /** Browser time at which the latest snapshot arrived (different from lastRecordMs). */
  receivedAt: number | null;
}

interface Input {
  latest: LatestState;
  networkConnected: boolean | null;
  now: number;
  staleThresholdSec: number;
}

export function deriveStatus({ latest, networkConnected, now, staleThresholdSec }: Input): StatusInfo {
  const ts = latest.reading?.timestamp ?? null;
  const lastRecordMs = ts?.kind === 'valid' ? ts.ms : null;
  const ageMs = lastRecordMs === null ? null : Math.max(0, now - lastRecordMs);

  let freshness: StatusInfo['freshness'];
  if (!latest.reading) {
    freshness = { state: 'none', label: 'No record', tone: 'neutral', detail: 'No sensor record has been received yet.' };
  } else if (ageMs !== null) {
    const stale = ageMs > staleThresholdSec * 1000;
    freshness = stale
      ? {
          state: 'stale',
          label: 'Stale',
          tone: 'warning',
          detail: `Last record ${formatAge(ageMs)}, older than the ${staleThresholdSec} s threshold.`,
        }
      : { state: 'fresh', label: 'Fresh', tone: 'success', detail: `Last record ${formatAge(ageMs)}.` };
  } else {
    freshness = {
      state: 'unknown',
      label: 'Unknown',
      tone: 'info',
      detail:
        ts?.kind === 'invalid'
          ? `Freshness cannot be determined: ${ts.reason}.`
          : 'Freshness cannot be determined: the record has no trustworthy timestamp (uptime is not a timestamp).',
    };
  }

  let listener: StatusInfo['listener'];
  if (latest.phase === 'error') listener = { label: 'Error', tone: 'danger' };
  else if (latest.phase === 'connecting') listener = { label: 'Connecting…', tone: 'neutral' };
  else if (networkConnected === false) listener = { label: 'Offline, reconnecting', tone: 'warning' };
  else listener = { label: 'Listening', tone: 'success' };

  let headline: HeadlineState;
  if (latest.phase === 'error') headline = 'error';
  else if (latest.phase === 'connecting') headline = 'connecting';
  else if (networkConnected === false) headline = 'offline';
  else if (!latest.reading) headline = 'waiting';
  else if (freshness.state === 'stale') headline = 'stale';
  else if (freshness.state === 'fresh') headline = 'live';
  else headline = 'live-unknown';

  const text: Record<HeadlineState, { label: string; tone: Tone }> = {
    connecting: { label: 'Connecting…', tone: 'neutral' },
    live: { label: 'Connected', tone: 'success' },
    'live-unknown': { label: 'Listening · freshness unknown', tone: 'info' },
    waiting: { label: 'Waiting for data', tone: 'warning' },
    stale: { label: 'Stale data', tone: 'warning' },
    offline: { label: 'Offline · reconnecting', tone: 'warning' },
    error: { label: 'Connection error', tone: 'danger' },
  };

  return {
    headline,
    ...text[headline],
    listener,
    freshness,
    lastRecordMs,
    ageMs,
    receivedAt: latest.receivedAt,
  };
}
