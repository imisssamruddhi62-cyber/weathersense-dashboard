import { FIELD_META, isTemperatureField } from '@/lib/fields';
import { formatNumber, tempUnitLabel, toDisplayTemp } from '@/lib/format';
import type { RainPolarity, TempUnit } from '@/types/settings';
import type { DigitalFieldKey, FieldKey, FieldState, NormalizedReading, NumericFieldKey } from '@/types/weather';

export interface Presented {
  /** Formatted value, or null when there is no usable value (render "N/A"). */
  text: string | null;
  unit: string;
  state: FieldState;
  issue?: string;
}

/** Format a numeric field for display, converting temperature to the chosen unit (display only). */
export function presentNumeric(reading: NormalizedReading, key: NumericFieldKey, tempUnit: TempUnit): Presented {
  const meta = FIELD_META[key];
  const state = reading.states[key];
  const raw = reading.values[key];
  const issue = reading.issues[key];
  if (state !== 'ok' || raw === null) return { text: null, unit: meta.unit, state, issue };
  if (isTemperatureField(key)) {
    return { text: formatNumber(toDisplayTemp(raw, tempUnit), meta.decimals), unit: tempUnitLabel(tempUnit), state };
  }
  return { text: formatNumber(raw, meta.decimals), unit: meta.unit, state };
}

export function presentDigital(reading: NormalizedReading, key: DigitalFieldKey): Presented {
  const state = reading.states[key];
  const v = reading.values[key];
  if (state !== 'ok' || v === null) return { text: null, unit: '', state, issue: reading.issues[key] };
  return { text: v === 1 ? '1 (HIGH)' : '0 (LOW)', unit: '', state };
}

/** Short explanation of why a value is shown as N/A. */
export function stateCaption(state: FieldState, issue?: string): string {
  switch (state) {
    case 'missing':
      return 'Field not reported';
    case 'null':
      return 'Reported as null';
    case 'invalid':
      return issue ? `Invalid value: ${issue}` : 'Invalid value';
    case 'not_detected':
      return 'Firmware reports sensor not detected';
    default:
      return '';
  }
}

/** Interpret the rain sensor's digital pin using the user's configured polarity. */
export function interpretRain(
  digital: 0 | 1 | null,
  polarity: RainPolarity,
): { label: string; tone: 'success' | 'info' | 'neutral' | 'warning' } {
  if (digital === null) return { label: 'Digital state unavailable', tone: 'neutral' };
  if (polarity === 'unconfigured') return { label: 'Interpretation not configured', tone: 'warning' };
  const raining = polarity === 'high' ? digital === 1 : digital === 0;
  return raining ? { label: 'Rain detected', tone: 'info' } : { label: 'No rain detected', tone: 'success' };
}

/** Does this field currently hold a usable value? */
export function hasValue(reading: NormalizedReading, key: FieldKey): boolean {
  return reading.states[key] === 'ok';
}
