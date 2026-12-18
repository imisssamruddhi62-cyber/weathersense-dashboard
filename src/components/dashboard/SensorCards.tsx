import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CloudRain, Droplets, Gauge, Mountain, Thermometer, Timer, Wind, type LucideIcon } from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { formatDuration, formatNumber } from '@/lib/format';
import { interpretRain, presentDigital, presentNumeric, stateCaption, type Presented } from '@/lib/present';
import type { NormalizedReading } from '@/types/weather';

function MetricShell({
  title,
  sensor,
  icon: Icon,
  badge,
  children,
}: {
  title: string;
  sensor: string;
  icon: LucideIcon;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon aria-hidden className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-medium">{title}</h3>
            <p className="text-xs text-muted-foreground">{sensor}</p>
          </div>
        </div>
        {badge}
      </div>
      {children}
    </Card>
  );
}

/** Big value, or "N/A" with the reason when no usable value exists. */
function Value({ p, size = 'lg' }: { p: Presented; size?: 'lg' | 'md' }) {
  const big = size === 'lg' ? 'text-3xl' : 'text-xl';
  if (p.text === null) {
    return (
      <div>
        <p className={`${big} font-semibold text-muted-foreground`}>N/A</p>
        <p className="text-xs text-muted-foreground">{stateCaption(p.state, p.issue)}</p>
      </div>
    );
  }
  return (
    <p className={`${big} font-semibold tabular-nums`}>
      {p.text}
      {p.unit && <span className="ml-1 text-base font-normal text-muted-foreground">{p.unit}</span>}
    </p>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t pt-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium tabular-nums">{children}</span>
    </div>
  );
}

export function SensorCards({ reading }: { reading: NormalizedReading }) {
  const { settings } = useSettings();
  const unit = settings.tempUnit;
  const num = (k: Parameters<typeof presentNumeric>[1]) => presentNumeric(reading, k, unit);

  const humidity = num('humidity_percent');
  const humidityValue = reading.states.humidity_percent === 'ok' ? reading.values.humidity_percent : null;
  const uptimeMs = reading.states.uptime_ms === 'ok' ? reading.values.uptime_ms : null;

  const mqDigital = presentDigital(reading, 'mq135_digital');
  const rainDigital = presentDigital(reading, 'rain_digital');
  const rain = interpretRain(reading.states.rain_digital === 'ok' ? reading.values.rain_digital : null, settings.rainPolarity);

  return (
    <section aria-label="Sensor readings" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricShell title="Air temperature" sensor="DHT11" icon={Thermometer}>
        <Value p={num('temperature_dht11_c')} />
      </MetricShell>

      <MetricShell title="Relative humidity" sensor="DHT11" icon={Droplets}>
        <Value p={humidity} />
        {humidityValue !== null && (
          <div
            role="meter"
            aria-label="Relative humidity"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={humidityValue}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${humidityValue}%` }} />
          </div>
        )}
      </MetricShell>

      <MetricShell title="Temperature" sensor="BMP280" icon={Thermometer}>
        <Value p={num('temperature_bmp280_c')} />
        <p className="text-xs text-muted-foreground">Separate sensor from the DHT11 temperature.</p>
      </MetricShell>

      <MetricShell title="Atmospheric pressure" sensor="BMP280" icon={Gauge}>
        <Value p={num('pressure_hpa')} />
      </MetricShell>

      <MetricShell title="Estimated altitude" sensor="BMP280" icon={Mountain} badge={<Badge tone="info">Estimate</Badge>}>
        <Value p={num('estimated_altitude_m')} />
        <p className="text-xs text-muted-foreground">Calculated from pressure, not a measured height.</p>
      </MetricShell>

      <MetricShell title="Air quality sensor" sensor="MQ135" icon={Wind} badge={<Badge>Raw data</Badge>}>
        <Value p={num('mq135_analog_raw')} />
        <Row label="Digital output">
          {mqDigital.text ?? <span className="text-muted-foreground">N/A</span>}
        </Row>
        <p className="text-xs text-muted-foreground">
          Raw, uncalibrated ADC output. It is not an AQI or ppm value and does not show whether air is safe.
        </p>
      </MetricShell>

      <MetricShell title="Rain sensor" sensor="Analog + digital" icon={CloudRain} badge={<Badge>Raw data</Badge>}>
        <Value p={num('rain_analog_raw')} />
        <Row label="Digital output">
          {rainDigital.text ?? <span className="text-muted-foreground">N/A</span>}
        </Row>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={rain.tone}>{rain.label}</Badge>
          {settings.rainPolarity === 'unconfigured' && (
            <Link to="/settings" className="text-primary underline underline-offset-2">
              Set digital polarity
            </Link>
          )}
        </div>
      </MetricShell>

      <MetricShell title="ESP32 uptime" sensor="Device" icon={Timer}>
        {uptimeMs !== null ? (
          <div>
            <p className="text-3xl font-semibold tabular-nums">{formatDuration(uptimeMs)}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{formatNumber(uptimeMs, 0)} ms</p>
          </div>
        ) : (
          <Value p={num('uptime_ms')} />
        )}
        <p className="text-xs text-muted-foreground">Time since the ESP32 started; not the time of the last update.</p>
      </MetricShell>
    </section>
  );
}
