import { ALL_FIELDS } from '@/lib/fields';
import type { HistoryRecord } from '@/types/weather';

function escapeCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * CSV of real records only. Values are raw (temperatures stay in °C regardless of the display unit);
 * fields without a valid value are left empty rather than filled with zeros.
 */
export function recordsToCsv(records: HistoryRecord[]): string {
  const header = ['timestamp_iso_utc', 'timestamp_ms', ...ALL_FIELDS];
  const lines = [header.join(',')];
  for (const r of records) {
    const cells = [new Date(r.timestampMs).toISOString(), String(r.timestampMs)];
    for (const key of ALL_FIELDS) {
      const v = r.reading.states[key] === 'ok' ? r.reading.values[key] : null;
      cells.push(v === null ? '' : String(v));
    }
    lines.push(cells.map(escapeCell).join(','));
  }
  return lines.join('\r\n');
}

export function downloadTextFile(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
