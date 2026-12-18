import type { FieldKey } from '@/types/weather';

export interface FieldMeta {
  key: FieldKey;
  /** Full label, used in tables and summaries. */
  label: string;
  /** Short label for table headers and charts. */
  short: string;
  /** Unit as stored in Firebase ("" for dimensionless/raw values). */
  unit: string;
  decimals: number;
  sensor: 'DHT11' | 'BMP280' | 'MQ135' | 'Rain sensor' | 'ESP32';
  kind: 'numeric' | 'digital' | 'boolean';
}

export const FIELD_META: Record<FieldKey, FieldMeta> = {
  temperature_dht11_c: { key: 'temperature_dht11_c', label: 'Air temperature (DHT11)', short: 'DHT11 temp', unit: '°C', decimals: 1, sensor: 'DHT11', kind: 'numeric' },
  humidity_percent: { key: 'humidity_percent', label: 'Relative humidity (DHT11)', short: 'Humidity', unit: '%', decimals: 1, sensor: 'DHT11', kind: 'numeric' },
  temperature_bmp280_c: { key: 'temperature_bmp280_c', label: 'Temperature (BMP280)', short: 'BMP280 temp', unit: '°C', decimals: 1, sensor: 'BMP280', kind: 'numeric' },
  pressure_hpa: { key: 'pressure_hpa', label: 'Atmospheric pressure (BMP280)', short: 'Pressure', unit: 'hPa', decimals: 1, sensor: 'BMP280', kind: 'numeric' },
  estimated_altitude_m: { key: 'estimated_altitude_m', label: 'Estimated altitude (BMP280)', short: 'Est. altitude', unit: 'm', decimals: 1, sensor: 'BMP280', kind: 'numeric' },
  mq135_analog_raw: { key: 'mq135_analog_raw', label: 'MQ135 analog (raw ADC)', short: 'MQ135 raw', unit: 'ADC', decimals: 0, sensor: 'MQ135', kind: 'numeric' },
  mq135_digital: { key: 'mq135_digital', label: 'MQ135 digital output', short: 'MQ135 digital', unit: '', decimals: 0, sensor: 'MQ135', kind: 'digital' },
  rain_analog_raw: { key: 'rain_analog_raw', label: 'Rain sensor analog (raw ADC)', short: 'Rain raw', unit: 'ADC', decimals: 0, sensor: 'Rain sensor', kind: 'numeric' },
  rain_digital: { key: 'rain_digital', label: 'Rain sensor digital output', short: 'Rain digital', unit: '', decimals: 0, sensor: 'Rain sensor', kind: 'digital' },
  bmp280_detected: { key: 'bmp280_detected', label: 'BMP280 detected (firmware flag)', short: 'BMP280 detected', unit: '', decimals: 0, sensor: 'BMP280', kind: 'boolean' },
  uptime_ms: { key: 'uptime_ms', label: 'ESP32 uptime', short: 'Uptime', unit: 'ms', decimals: 0, sensor: 'ESP32', kind: 'numeric' },
};

/** Every field, in the order used for CSV export and summaries. */
export const ALL_FIELDS: FieldKey[] = [
  'temperature_dht11_c',
  'humidity_percent',
  'bmp280_detected',
  'temperature_bmp280_c',
  'pressure_hpa',
  'estimated_altitude_m',
  'mq135_analog_raw',
  'mq135_digital',
  'rain_analog_raw',
  'rain_digital',
  'uptime_ms',
];

export const TEMPERATURE_FIELDS: ReadonlySet<FieldKey> = new Set<FieldKey>([
  'temperature_dht11_c',
  'temperature_bmp280_c',
]);

export function isTemperatureField(key: FieldKey): boolean {
  return TEMPERATURE_FIELDS.has(key);
}
