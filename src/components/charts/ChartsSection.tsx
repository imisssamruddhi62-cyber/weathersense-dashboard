import { useMemo } from 'react';
import { LineChart as LineChartIcon } from 'lucide-react';
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart';
import { ErrorPanel } from '@/components/dashboard/ErrorPanel';
import { HistoryEmptyState } from '@/components/dashboard/HistoryEmptyState';
import { EmptyState, Segmented, SectionTitle, Skeleton } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { useWeather } from '@/context/WeatherContext';
import { useNow } from '@/hooks/useNow';
import { buildChartData, countSince } from '@/lib/chartData';
import { toDisplayTemp, tempUnitLabel } from '@/lib/format';
import { RANGE_KEYS, RANGE_LABEL, RANGE_MS, type RangeKey } from '@/types/settings';

/**
 * Charts built ONLY from timestamped records at weatherStation/history.
 * The shared history listener is started by the Dashboard page (useHistoryConsumer).
 */
export default function ChartsSection() {
  const { history } = useWeather();
  const { settings, update } = useSettings();
  const now = useNow(30_000);

  const range = settings.chartRange;
  const from = now - RANGE_MS[range];
  const unit = settings.tempUnit;

  // A range is selectable only when it holds at least two real records.
  const counts = useMemo(
    () =>
      Object.fromEntries(RANGE_KEYS.map((r) => [r, countSince(history.records, now - RANGE_MS[r])])) as Record<RangeKey, number>,
    [history.records, now],
  );
  const disabled = useMemo(() => new Set(RANGE_KEYS.filter((r) => counts[r] < 2)), [counts]);

  const convert = useMemo(() => ({
    temperature_dht11_c: (v: number) => toDisplayTemp(v, unit),
    temperature_bmp280_c: (v: number) => toDisplayTemp(v, unit),
  }), [unit]);

  const data = useMemo(() => {
    const rec = history.records;
    return {
      temp: buildChartData(rec, ['temperature_dht11_c', 'temperature_bmp280_c'], from, now, convert),
      hum: buildChartData(rec, ['humidity_percent'], from, now),
      pres: buildChartData(rec, ['pressure_hpa'], from, now),
      mq: buildChartData(rec, ['mq135_analog_raw'], from, now),
      rain: buildChartData(rec, ['rain_analog_raw'], from, now),
    };
  }, [history.records, from, now, convert]);

  const dark = settings.theme === 'dark';
  const c = {
    dht: dark ? '#fbbf24' : '#b45309',
    bmp: dark ? '#22d3ee' : '#0e7490',
    hum: dark ? '#60a5fa' : '#1d4ed8',
    pres: dark ? '#2dd4bf' : '#0f766e',
    mq: dark ? '#c4b5fd' : '#6d28d9',
    rain: dark ? '#7dd3fc' : '#0369a1',
  };

  let body;
  if (history.phase === 'idle' || history.phase === 'loading') {
    body = (
      <div className="grid gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading charts">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-72" />
        ))}
      </div>
    );
  } else if (history.phase === 'error' && history.error) {
    body = <ErrorPanel error={history.error} compact />;
  } else if (history.records.length === 0) {
    body = <HistoryEmptyState invalidCount={history.invalidCount} />;
  } else if (counts[range] < 2) {
    body = (
      <EmptyState icon={LineChartIcon} title={`Not enough records in the last ${RANGE_LABEL[range]}`} tone="warning">
        <p>
          {counts[range]} record{counts[range] === 1 ? '' : 's'} found in this window; a line chart needs at least two. Pick a
          longer range, or check that the ESP32 is still writing to <code>weatherStation/history</code>.
        </p>
      </EmptyState>
    );
  } else {
    body = (
      <div className="grid gap-4 lg:grid-cols-2">
        <TimeSeriesChart
          title="Temperature: DHT11 vs BMP280"
          description="Two separate sensors; a small difference is normal."
          unit={tempUnitLabel(unit)}
          series={[
            { key: 'temperature_dht11_c', label: 'DHT11', color: c.dht },
            { key: 'temperature_bmp280_c', label: 'BMP280', color: c.bmp, dashed: true },
          ]}
          data={data.temp}
          from={from}
          to={now}
        />
        <TimeSeriesChart title="Relative humidity (DHT11)" unit="%" series={[{ key: 'humidity_percent', label: 'Humidity', color: c.hum }]} data={data.hum} from={from} to={now} />
        <TimeSeriesChart title="Atmospheric pressure (BMP280)" unit="hPa" series={[{ key: 'pressure_hpa', label: 'Pressure', color: c.pres }]} data={data.pres} from={from} to={now} />
        <TimeSeriesChart
          title="MQ135 raw ADC"
          description="Raw, uncalibrated sensor output; not AQI or ppm."
          unit="ADC counts"
          decimals={0}
          series={[{ key: 'mq135_analog_raw', label: 'MQ135 raw', color: c.mq }]}
          data={data.mq}
          from={from}
          to={now}
        />
        <TimeSeriesChart
          title="Rain sensor raw ADC"
          description="Raw analog output of the rain sensor."
          unit="ADC counts"
          decimals={0}
          series={[{ key: 'rain_analog_raw', label: 'Rain raw', color: c.rain }]}
          data={data.rain}
          from={from}
          to={now}
        />
      </div>
    );
  }

  return (
    <section aria-label="Charts" className="space-y-3">
      <SectionTitle
        title="Charts"
        description={`Recorded history from weatherStation/history, last ${RANGE_LABEL[range]}. Gaps in the line mean no measurement was recorded.`}
        action={
          <Segmented<RangeKey>
            label="Chart time range"
            value={range}
            onChange={(v) => update({ chartRange: v })}
            disabledValues={disabled}
            options={RANGE_KEYS.map((r) => ({
              value: r,
              label: r === '15m' ? '15 min' : r === '1h' ? '1 h' : r === '6h' ? '6 h' : '24 h',
              title: disabled.has(r) ? 'Needs at least 2 recorded readings in this window' : `${counts[r]} records`,
            }))}
          />
        }
      />
      {body}
    </section>
  );
}
