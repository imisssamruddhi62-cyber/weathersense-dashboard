import { useMemo, useState } from 'react';
import { ErrorPanel } from '@/components/dashboard/ErrorPanel';
import { HistoryEmptyState } from '@/components/dashboard/HistoryEmptyState';
import { Card, EmptyState, SectionTitle, Segmented, Skeleton } from '@/components/ui/primitives';
import { BarChart } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useHistoryConsumer, useWeather } from '@/context/WeatherContext';
import { useNow } from '@/hooks/useNow';
import { FIELD_META, isTemperatureField } from '@/lib/fields';
import { NA, formatDateTime, formatNumber, tempUnitLabel, toDisplayTemp, toDisplayTempDelta } from '@/lib/format';
import { digitalStats, numericStats, temperatureDifference, uptimeResets } from '@/lib/stats';
import { RANGE_MS, type RangeKey } from '@/types/settings';
import type { NumericFieldKey } from '@/types/weather';

type Window = RangeKey | 'all';

const STAT_FIELDS: NumericFieldKey[] = [
  'temperature_dht11_c',
  'humidity_percent',
  'temperature_bmp280_c',
  'pressure_hpa',
  'estimated_altitude_m',
  'mq135_analog_raw',
  'rain_analog_raw',
];

export default function Analytics() {
  useHistoryConsumer();
  const { history } = useWeather();
  const { settings } = useSettings();
  const now = useNow(30_000);
  const [win, setWin] = useState<Window>(settings.chartRange);
  const unit = settings.tempUnit;

  const records = useMemo(
    () => (win === 'all' ? history.records : history.records.filter((r) => r.timestampMs >= now - RANGE_MS[win])),
    [history.records, win, now],
  );

  const stats = useMemo(() => STAT_FIELDS.map((k) => ({ key: k, s: numericStats(records, k) })), [records]);
  const digital = useMemo(
    () => (['mq135_digital', 'rain_digital'] as const).map((k) => ({ key: k, s: digitalStats(records, k) })),
    [records],
  );
  const diff = useMemo(() => temperatureDifference(records), [records]);
  const resets = useMemo(() => uptimeResets(records), [records]);

  if (history.phase === 'idle' || history.phase === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading analytics">
        <Skeleton className="h-20" />
        <Skeleton className="h-80" />
      </div>
    );
  }
  if (history.phase === 'error' && history.error) return <ErrorPanel error={history.error} />;
  if (history.records.length === 0) return <HistoryEmptyState invalidCount={history.invalidCount} />;

  const abs = (k: NumericFieldKey, v: number | null) =>
    v === null ? NA : formatNumber(isTemperatureField(k) ? toDisplayTemp(v, unit) : v, FIELD_META[k].decimals);
  const delta = (k: NumericFieldKey, v: number | null, extraDecimals = 0) =>
    v === null
      ? NA
      : formatNumber(isTemperatureField(k) ? toDisplayTempDelta(v, unit) : v, FIELD_META[k].decimals + extraDecimals);
  const signed = (text: string) => (text !== NA && !text.startsWith('-') && !text.startsWith('−') && Number.parseFloat(text) > 0 ? `+${text}` : text);
  const unitOf = (k: NumericFieldKey) => (isTemperatureField(k) ? tempUnitLabel(unit) : FIELD_META[k].unit);

  const first = records[0]?.timestampMs;
  const last = records[records.length - 1]?.timestampMs;
  const spanH = first !== undefined && last !== undefined ? (last - first) / 3_600_000 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            Statistics are calculated only from valid recorded readings in the selected window. Nothing is estimated or
            filled in.
          </p>
        </div>
        <Segmented<Window>
          label="Analytics window"
          value={win}
          onChange={setWin}
          options={[
            { value: '15m', label: '15 min' },
            { value: '1h', label: '1 h' },
            { value: '6h', label: '6 h' },
            { value: '24h', label: '24 h' },
            { value: 'all', label: 'All loaded' },
          ]}
        />
      </div>

      {records.length === 0 ? (
        <EmptyState icon={BarChart} title="No records in this window" tone="warning">
          <p>Pick a longer window, or check that the ESP32 is still writing to <code>weatherStation/history</code>.</p>
        </EmptyState>
      ) : (
        <>
          <Card>
            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Records in window</dt>
                <dd className="text-2xl font-semibold tabular-nums">{records.length}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">First record</dt>
                <dd className="tabular-nums">{first !== undefined ? formatDateTime(first, settings.timeFormat) : NA}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Last record</dt>
                <dd className="tabular-nums">{last !== undefined ? formatDateTime(last, settings.timeFormat) : NA}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Skipped entries (all loaded data)</dt>
                <dd className="tabular-nums">{history.invalidCount}</dd>
              </div>
            </dl>
          </Card>

          <section>
            <SectionTitle
              title="Numeric sensors"
              description="Min, max and average of valid readings, plus change and linear trend across the window. Trend needs at least 3 readings."
            />
            <Card className="p-0 sm:p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <caption className="sr-only">Statistics per sensor field</caption>
                  <thead>
                    <tr className="border-b bg-muted/50 text-left">
                      {['Field', 'Valid', 'Min', 'Max', 'Average', 'Change (first → last)', 'Trend per hour', 'Missing', 'Invalid', 'Availability'].map((h) => (
                        <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.map(({ key, s }) => {
                      const u = unitOf(key);
                      const pct = s.total ? Math.round((s.count / s.total) * 100) : 0;
                      return (
                        <tr key={key} className="border-b last:border-0">
                          <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium">
                            {FIELD_META[key].label} <span className="font-normal text-muted-foreground">({u})</span>
                          </th>
                          <td className="px-3 py-2 tabular-nums">{s.count}</td>
                          <td className="px-3 py-2 tabular-nums">{abs(key, s.min)}</td>
                          <td className="px-3 py-2 tabular-nums">{abs(key, s.max)}</td>
                          <td className="px-3 py-2 tabular-nums">{abs(key, s.avg)}</td>
                          <td className="px-3 py-2 tabular-nums">{signed(delta(key, s.change))}</td>
                          <td className="px-3 py-2 tabular-nums">{signed(delta(key, s.slopePerHour, 1))}</td>
                          <td className="px-3 py-2 tabular-nums">{s.missing + s.notDetected}</td>
                          <td className="px-3 py-2 tabular-nums">{s.invalid}</td>
                          <td className="px-3 py-2 tabular-nums">{pct}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
            <p className="mt-2 text-xs text-muted-foreground">
              MQ135 and rain values are raw ADC counts: statistics describe the sensor signal, not air quality or rainfall.
              “Missing” includes fields that were absent, null, or from a BMP280 the firmware reported as not detected.
            </p>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div>
              <SectionTitle title="DHT11 vs BMP280 temperature" />
              <Card className="space-y-2 text-sm">
                {diff.pairs === 0 ? (
                  <p className="text-muted-foreground">No records contain a valid reading from both temperature sensors.</p>
                ) : (
                  <dl className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-muted-foreground">Average difference (DHT11 − BMP280)</dt>
                      <dd className="text-xl font-semibold tabular-nums">
                        {signed(formatNumber(toDisplayTempDelta(diff.mean ?? 0, unit), 2))} {tempUnitLabel(unit)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Range of difference</dt>
                      <dd className="tabular-nums">
                        {formatNumber(toDisplayTempDelta(diff.min ?? 0, unit), 2)} to {formatNumber(toDisplayTempDelta(diff.max ?? 0, unit), 2)} {tempUnitLabel(unit)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Records compared</dt>
                      <dd className="tabular-nums">{diff.pairs}</dd>
                    </div>
                  </dl>
                )}
                <p className="text-xs text-muted-foreground">
                  This compares two different sensors with different accuracy and placement. A difference is not necessarily a
                  sensor fault.
                </p>
              </Card>
            </div>

            <div>
              <SectionTitle title="Digital outputs and device" />
              <Card className="space-y-3 text-sm">
                {digital.map(({ key, s }) => (
                  <div key={key} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{FIELD_META[key].label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      0 (LOW): {s.low} · 1 (HIGH): {s.high} · unavailable: {s.unavailable}
                    </span>
                  </div>
                ))}
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-t pt-3">
                  <span className="font-medium">Uptime decreased between records</span>
                  <span className="tabular-nums text-muted-foreground">{resets} time{resets === 1 ? '' : 's'}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Counts how often <code>uptime_ms</code> went down, which usually means the ESP32 restarted. Window covers{' '}
                  {formatNumber(spanH, 1)} h of recorded data.
                </p>
              </Card>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
