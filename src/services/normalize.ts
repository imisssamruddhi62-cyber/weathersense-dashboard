/**
 * Data adapter: validates and normalises raw Firebase records.
 *
 * Rules:
 *  - A missing key stays "missing", an explicit null stays "null", neither becomes 0.
 *  - 0 is a valid measurement.
 *  - Values are never coerced (the string "23.5" is invalid, not 23.5).
 *  - Digital pins accept only 0, 1, true or false.
 *  - Timestamps are accepted only when their unit is explicit (see parseTimestamp).
 */
import { isRecord } from '@/lib/utils';
import {
  BMP280_FIELD_KEYS,
  DIGITAL_FIELD_KEYS,
  NUMERIC_FIELD_KEYS,
  type DigitalValue,
  type FieldKey,
  type FieldState,
  type HistoryParse,
  type HistoryRecord,
  type LatestParse,
  type NormalizedReading,
  type NumericFieldKey,
  type ReadingValues,
  type TimestampInfo,
} from '@/types/weather';

/** Broad sanity limits. They reject garbage (e.g. -999, NaN markers), not unusual weather. */
const PLAUSIBLE_RANGE: Record<NumericFieldKey, readonly [number, number]> = {
  temperature_dht11_c: [-40, 80],
  humidity_percent: [0, 100],
  temperature_bmp280_c: [-40, 85],
  pressure_hpa: [300, 1100],
  estimated_altitude_m: [-1000, 10_000],
  mq135_analog_raw: [0, 4095], // ESP32 ADC is 12-bit
  rain_analog_raw: [0, 4095],
  uptime_ms: [0, Number.MAX_SAFE_INTEGER],
};

/** Records before this date cannot be real (an unset ESP32 clock reports 1970). */
const MIN_PLAUSIBLE_TIMESTAMP_MS = Date.UTC(2020, 0, 1);
const FUTURE_TOLERANCE_MS = 10 * 60_000;

interface FieldResult<T> {
  value: T | null;
  state: FieldState;
  issue?: string;
}

function readNumeric(key: NumericFieldKey, raw: unknown): FieldResult<number> {
  if (raw === undefined) return { value: null, state: 'missing' };
  if (raw === null) return { value: null, state: 'null' };
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return { value: null, state: 'invalid', issue: 'Expected a finite number' };
  }
  const [min, max] = PLAUSIBLE_RANGE[key];
  if (raw < min || raw > max) {
    return { value: null, state: 'invalid', issue: `Outside plausible range (${min} to ${max})` };
  }
  return { value: raw, state: 'ok' };
}

function readDigital(raw: unknown): FieldResult<DigitalValue> {
  if (raw === undefined) return { value: null, state: 'missing' };
  if (raw === null) return { value: null, state: 'null' };
  if (raw === 0 || raw === false) return { value: 0, state: 'ok' };
  if (raw === 1 || raw === true) return { value: 1, state: 'ok' };
  return { value: null, state: 'invalid', issue: 'Expected 0, 1, true or false' };
}

function readBoolean(raw: unknown): FieldResult<boolean> {
  if (raw === undefined) return { value: null, state: 'missing' };
  if (raw === null) return { value: null, state: 'null' };
  if (typeof raw === 'boolean') return { value: raw, state: 'ok' };
  return { value: null, state: 'invalid', issue: 'Expected true or false' };
}

const HAS_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/i;
const ISO_LIKE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

function checkTimestampRange(ms: number, source: string, now: number): TimestampInfo {
  if (!Number.isFinite(ms)) return { kind: 'invalid', reason: `${source} is not a finite number` };
  if (ms < MIN_PLAUSIBLE_TIMESTAMP_MS) {
    return { kind: 'invalid', reason: `${source} is before 2020 (device clock probably not set)` };
  }
  if (ms > now + FUTURE_TOLERANCE_MS) {
    return { kind: 'invalid', reason: `${source} is in the future` };
  }
  return { kind: 'valid', ms, source };
}

/**
 * Supported timestamp fields (the unit is stated by the field name, nothing is guessed):
 *   timestamp_ms   number, epoch milliseconds   (recommended: use Firebase server timestamp)
 *   timestamp_s    number, epoch seconds
 *   timestamp_iso  string, ISO 8601 with a time zone (e.g. 2026-10-29T07:41:00Z)
 *   timestamp      string only, ISO 8601 with a time zone. A bare number is ambiguous and rejected.
 */
export function parseTimestamp(rec: Record<string, unknown>, now = Date.now()): TimestampInfo {
  const iso = (value: unknown, source: string): TimestampInfo => {
    if (typeof value !== 'string' || !ISO_LIKE.test(value)) {
      return { kind: 'invalid', reason: `${source} must be an ISO 8601 string` };
    }
    if (!HAS_TIMEZONE.test(value)) {
      return { kind: 'invalid', reason: `${source} has no time zone (add Z or an offset)` };
    }
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? { kind: 'invalid', reason: `${source} is not a valid date` } : checkTimestampRange(ms, source, now);
  };

  if (rec.timestamp_ms !== undefined && rec.timestamp_ms !== null) {
    return typeof rec.timestamp_ms === 'number'
      ? checkTimestampRange(rec.timestamp_ms, 'timestamp_ms', now)
      : { kind: 'invalid', reason: 'timestamp_ms must be a number' };
  }
  if (rec.timestamp_s !== undefined && rec.timestamp_s !== null) {
    return typeof rec.timestamp_s === 'number'
      ? checkTimestampRange(rec.timestamp_s * 1000, 'timestamp_s', now)
      : { kind: 'invalid', reason: 'timestamp_s must be a number' };
  }
  if (rec.timestamp_iso !== undefined && rec.timestamp_iso !== null) return iso(rec.timestamp_iso, 'timestamp_iso');
  if (rec.timestamp !== undefined && rec.timestamp !== null) {
    if (typeof rec.timestamp === 'string') return iso(rec.timestamp, 'timestamp');
    return {
      kind: 'invalid',
      reason: 'A numeric "timestamp" is ambiguous (seconds or milliseconds). Use timestamp_ms or timestamp_s.',
    };
  }
  return { kind: 'missing' };
}

/** Normalise one raw record. Unknown extra keys are ignored. */
export function normalizeReading(rec: Record<string, unknown>, now = Date.now()): NormalizedReading {
  const values: Record<string, unknown> = {};
  const states: Record<string, FieldState> = {};
  const issues: Partial<Record<FieldKey, string>> = {};

  const store = (key: FieldKey, r: FieldResult<unknown>) => {
    values[key] = r.value;
    states[key] = r.state;
    if (r.issue) issues[key] = r.issue;
  };

  for (const key of NUMERIC_FIELD_KEYS) store(key, readNumeric(key, rec[key]));
  for (const key of DIGITAL_FIELD_KEYS) store(key, readDigital(rec[key]));
  store('bmp280_detected', readBoolean(rec.bmp280_detected));

  // The firmware says the BMP280 is not present: its values are not trusted.
  if (values.bmp280_detected === false) {
    for (const key of BMP280_FIELD_KEYS) {
      values[key] = null;
      states[key] = 'not_detected';
      delete issues[key];
    }
  }

  return {
    values: values as ReadingValues,
    states: states as Record<FieldKey, FieldState>,
    issues,
    timestamp: parseTimestamp(rec, now),
  };
}

const KNOWN_KEYS: readonly string[] = [...NUMERIC_FIELD_KEYS, ...DIGITAL_FIELD_KEYS, 'bmp280_detected'];

/** Parse the snapshot value of weatherStation/latest. */
export function parseLatest(val: unknown): LatestParse {
  if (val === null || val === undefined) return { kind: 'empty' };
  if (!isRecord(val)) return { kind: 'malformed', reason: 'The record is not an object.' };
  if (Object.keys(val).length === 0) return { kind: 'empty' };
  if (!KNOWN_KEYS.some((k) => k in val)) {
    return { kind: 'malformed', reason: 'The record contains none of the expected sensor fields.' };
  }
  return { kind: 'ok', reading: normalizeReading(val) };
}

/**
 * Parse the snapshot value of weatherStation/history.
 *
 * Supported layouts:
 *   1. Push-key records:    history/<pushKey> = { timestamp_ms: ..., ...sensor fields }
 *   2. Timestamp-keyed:     history/<epoch> = { ...sensor fields }
 *      where the key is all digits: 13 digits = epoch milliseconds, 10 digits = epoch seconds.
 *      Any other key length is rejected rather than guessed.
 * A timestamp field inside the record always wins over the key.
 */
export function parseHistory(val: unknown, now = Date.now()): HistoryParse {
  if (val === null || val === undefined) return { records: [], totalCount: 0, invalidCount: 0 };
  if (!isRecord(val)) return { records: [], totalCount: 1, invalidCount: 1 };

  const records: HistoryRecord[] = [];
  let invalid = 0;
  const entries = Object.entries(val);

  for (const [id, raw] of entries) {
    if (!isRecord(raw)) {
      invalid += 1;
      continue;
    }
    const reading = normalizeReading(raw, now);
    let ts = reading.timestamp;

    if (ts.kind === 'missing') {
      if (/^\d{13}$/.test(id)) ts = checkTimestampRange(Number(id), 'record key (ms)', now);
      else if (/^\d{10}$/.test(id)) ts = checkTimestampRange(Number(id) * 1000, 'record key (s)', now);
    }
    if (ts.kind !== 'valid') {
      invalid += 1;
      continue;
    }
    records.push({ id, timestampMs: ts.ms, reading: { ...reading, timestamp: ts } });
  }

  records.sort((a, b) => a.timestampMs - b.timestampMs);
  return { records, totalCount: entries.length, invalidCount: invalid };
}
