import type { DigitalFieldKey, HistoryRecord, NumericFieldKey } from '@/types/weather';

export interface NumericStats {
  total: number;
  count: number;
  missing: number;
  invalid: number;
  notDetected: number;
  min: number | null;
  max: number | null;
  avg: number | null;
  first: number | null;
  last: number | null;
  /** last - first */
  change: number | null;
  /** Least-squares slope per hour; needs at least 3 points. */
  slopePerHour: number | null;
}

/** Least-squares slope per hour. Returns null with fewer than 3 points or no time spread. */
export function slopePerHour(points: Array<{ t: number; v: number }>): number | null {
  if (points.length < 3) return null;
  const t0 = points[0].t;
  const xs = points.map((p) => (p.t - t0) / 3_600_000);
  const n = points.length;
  const xm = xs.reduce((a, b) => a + b, 0) / n;
  const ym = points.reduce((a, p) => a + p.v, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i] - xm) * (points[i].v - ym);
    den += (xs[i] - xm) ** 2;
  }
  return den === 0 ? null : num / den;
}

/** Statistics from valid readings only. `records` must be sorted oldest to newest. */
export function numericStats(records: HistoryRecord[], key: NumericFieldKey): NumericStats {
  const pts: Array<{ t: number; v: number }> = [];
  let missing = 0;
  let invalid = 0;
  let notDetected = 0;

  for (const r of records) {
    const state = r.reading.states[key];
    const v = r.reading.values[key];
    if (state === 'ok' && v !== null) pts.push({ t: r.timestampMs, v });
    else if (state === 'invalid') invalid += 1;
    else if (state === 'not_detected') notDetected += 1;
    else missing += 1; // missing or null
  }

  if (!pts.length) {
    return {
      total: records.length, count: 0, missing, invalid, notDetected,
      min: null, max: null, avg: null, first: null, last: null, change: null, slopePerHour: null,
    };
  }
  const vals = pts.map((p) => p.v);
  const first = vals[0];
  const last = vals[vals.length - 1];
  return {
    total: records.length,
    count: pts.length,
    missing,
    invalid,
    notDetected,
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: vals.reduce((a, b) => a + b, 0) / vals.length,
    first,
    last,
    change: last - first,
    slopePerHour: slopePerHour(pts),
  };
}

export interface DigitalStats {
  total: number;
  low: number;
  high: number;
  unavailable: number;
}

export function digitalStats(records: HistoryRecord[], key: DigitalFieldKey): DigitalStats {
  let low = 0;
  let high = 0;
  for (const r of records) {
    const v = r.reading.values[key];
    if (r.reading.states[key] === 'ok') {
      if (v === 0) low += 1;
      else if (v === 1) high += 1;
    }
  }
  return { total: records.length, low, high, unavailable: records.length - low - high };
}

export interface TempDifferenceStats {
  pairs: number;
  /** DHT11 - BMP280, in °C */
  mean: number | null;
  min: number | null;
  max: number | null;
}

/** Difference between the two temperature sensors where both have a valid value in the same record. */
export function temperatureDifference(records: HistoryRecord[]): TempDifferenceStats {
  const diffs: number[] = [];
  for (const r of records) {
    const a = r.reading.values.temperature_dht11_c;
    const b = r.reading.values.temperature_bmp280_c;
    if (r.reading.states.temperature_dht11_c === 'ok' && r.reading.states.temperature_bmp280_c === 'ok' && a !== null && b !== null) {
      diffs.push(a - b);
    }
  }
  if (!diffs.length) return { pairs: 0, mean: null, min: null, max: null };
  return {
    pairs: diffs.length,
    mean: diffs.reduce((x, y) => x + y, 0) / diffs.length,
    min: Math.min(...diffs),
    max: Math.max(...diffs),
  };
}

/** Number of times uptime_ms went down between consecutive records (device restarted or counter wrapped). */
export function uptimeResets(records: HistoryRecord[]): number {
  let resets = 0;
  let prev: number | null = null;
  for (const r of records) {
    const v = r.reading.states.uptime_ms === 'ok' ? r.reading.values.uptime_ms : null;
    if (v === null) continue;
    if (prev !== null && v < prev) resets += 1;
    prev = v;
  }
  return resets;
}
