import type { HistoryRecord, NumericFieldKey } from '@/types/weather';

/** One chart row: x position `t` (epoch ms) plus one value (or null) per series key. */
export type ChartPoint = { t: number } & Record<string, number | null>;

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Build chart rows from real history records inside [from, to].
 *  - Missing/invalid values become null (a gap), never 0.
 *  - When two consecutive records are much further apart than usual, an all-null row is inserted so the
 *    line is NOT drawn across a period without measurements.
 */
export function buildChartData(
  records: HistoryRecord[],
  fields: NumericFieldKey[],
  from: number,
  to: number,
  transform?: Partial<Record<NumericFieldKey, (v: number) => number>>,
): ChartPoint[] {
  const inRange = records.filter((r) => r.timestampMs >= from && r.timestampMs <= to);
  if (!inRange.length) return [];

  const intervals: number[] = [];
  for (let i = 1; i < inRange.length; i += 1) intervals.push(inRange[i].timestampMs - inRange[i - 1].timestampMs);
  const gapThreshold = Math.max(median(intervals) * 3, 10_000);

  const rows: ChartPoint[] = [];
  inRange.forEach((rec, i) => {
    if (i > 0) {
      const prev = inRange[i - 1].timestampMs;
      if (rec.timestampMs - prev > gapThreshold) {
        const gap: ChartPoint = { t: prev + (rec.timestampMs - prev) / 2 };
        for (const f of fields) gap[f] = null;
        rows.push(gap);
      }
    }
    const row: ChartPoint = { t: rec.timestampMs };
    for (const f of fields) {
      const v = rec.reading.states[f] === 'ok' ? rec.reading.values[f] : null;
      row[f] = v === null ? null : transform?.[f] ? transform[f]!(v) : v;
    }
    rows.push(row);
  });
  return rows;
}

/** Number of real records with a valid timestamp at or after `from`. */
export function countSince(records: HistoryRecord[], from: number): number {
  let n = 0;
  for (let i = records.length - 1; i >= 0 && records[i].timestampMs >= from; i -= 1) n += 1;
  return n;
}
