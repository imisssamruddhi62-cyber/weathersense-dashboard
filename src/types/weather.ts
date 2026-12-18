/**
 * Types for the ESP32 weather station payload.
 *
 * The field names below match the keys the ESP32 writes to Firebase.
 * Normalised readings keep the same names so that table columns, CSV headers and
 * charts all refer to one vocabulary.
 */

export const NUMERIC_FIELD_KEYS = [
  'temperature_dht11_c',
  'humidity_percent',
  'temperature_bmp280_c',
  'pressure_hpa',
  'estimated_altitude_m',
  'mq135_analog_raw',
  'rain_analog_raw',
  'uptime_ms',
] as const;
export type NumericFieldKey = (typeof NUMERIC_FIELD_KEYS)[number];

export const DIGITAL_FIELD_KEYS = ['mq135_digital', 'rain_digital'] as const;
export type DigitalFieldKey = (typeof DIGITAL_FIELD_KEYS)[number];

export type BooleanFieldKey = 'bmp280_detected';

export type FieldKey = NumericFieldKey | DigitalFieldKey | BooleanFieldKey;

/** Fields produced by the BMP280 sensor. */
export const BMP280_FIELD_KEYS: readonly NumericFieldKey[] = [
  'temperature_bmp280_c',
  'pressure_hpa',
  'estimated_altitude_m',
];

/**
 * Why a field has (or has no) value:
 *  - ok            a valid value was received (0 is valid)
 *  - missing       the key is absent from the record
 *  - null          the key is present but explicitly null
 *  - invalid       a value was received but it is not usable (wrong type, NaN, outside plausible range)
 *  - not_detected  firmware reported bmp280_detected = false, so BMP280 values are not trusted
 */
export type FieldState = 'ok' | 'missing' | 'null' | 'invalid' | 'not_detected';

export type DigitalValue = 0 | 1;

export type ReadingValues = { [K in NumericFieldKey]: number | null } & {
  [K in DigitalFieldKey]: DigitalValue | null;
} & { bmp280_detected: boolean | null };

export type TimestampInfo =
  | { kind: 'valid'; ms: number; source: string }
  | { kind: 'missing' }
  | { kind: 'invalid'; reason: string };

export interface NormalizedReading {
  values: ReadingValues;
  states: Record<FieldKey, FieldState>;
  /** Human-readable reason for fields in the "invalid" state. */
  issues: Partial<Record<FieldKey, string>>;
  timestamp: TimestampInfo;
}

export interface HistoryRecord {
  /** Firebase key of the record. */
  id: string;
  /** Epoch milliseconds, always from an unambiguous timestamp source. */
  timestampMs: number;
  reading: NormalizedReading;
}

export type LatestParse =
  | { kind: 'empty' }
  | { kind: 'malformed'; reason: string }
  | { kind: 'ok'; reading: NormalizedReading };

export interface HistoryParse {
  /** Valid records sorted oldest to newest. */
  records: HistoryRecord[];
  /** Number of entries received from Firebase (valid or not). */
  totalCount: number;
  /** Entries skipped because they were malformed or had no trustworthy timestamp. */
  invalidCount: number;
}
