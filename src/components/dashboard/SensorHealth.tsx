import { Badge, Card, SectionTitle } from '@/components/ui/primitives';
import { useStatus } from '@/hooks/useStatus';
import type { StatusInfo } from '@/lib/status';
import type { Tone } from '@/lib/status';
import type { FieldKey, NormalizedReading } from '@/types/weather';

type Health = 'Available' | 'Partial' | 'Unavailable' | 'Unknown' | 'Stale';
const TONE: Record<Health, Tone> = {
  Available: 'success',
  Partial: 'warning',
  Unavailable: 'danger',
  Unknown: 'neutral',
  Stale: 'warning',
};

interface Item {
  name: string;
  health: Health;
  detail: string;
}

function availability(reading: NormalizedReading, keys: FieldKey[]): { health: Health; ok: number } {
  const ok = keys.filter((k) => reading.states[k] === 'ok').length;
  if (ok === keys.length) return { health: 'Available', ok };
  if (ok === 0) return { health: 'Unavailable', ok };
  return { health: 'Partial', ok };
}

function build(reading: NormalizedReading, status: StatusInfo): Item[] {
  const stale = status.freshness.state === 'stale';
  const fin = (h: Health): Health => (stale && (h === 'Available' || h === 'Partial') ? 'Stale' : h);

  const dht = availability(reading, ['temperature_dht11_c', 'humidity_percent']);
  const mq = availability(reading, ['mq135_analog_raw', 'mq135_digital']);
  const rain = availability(reading, ['rain_analog_raw', 'rain_digital']);

  let bmp: Item;
  if (reading.values.bmp280_detected === false) {
    bmp = { name: 'BMP280', health: 'Unavailable', detail: 'Firmware reports the sensor was not detected (bmp280_detected = false).' };
  } else {
    const a = availability(reading, ['temperature_bmp280_c', 'pressure_hpa', 'estimated_altitude_m']);
    const flag =
      reading.values.bmp280_detected === true
        ? 'Firmware reports the sensor detected.'
        : 'bmp280_detected flag not reported, so health is judged from the data fields only.';
    bmp = { name: 'BMP280', health: fin(a.health), detail: `${a.ok} of 3 fields have valid values. ${flag}` };
  }

  const esp: Item =
    status.freshness.state === 'fresh'
      ? { name: 'ESP32', health: 'Available', detail: status.freshness.detail }
      : status.freshness.state === 'stale'
        ? { name: 'ESP32', health: 'Stale', detail: status.freshness.detail }
        : { name: 'ESP32', health: 'Unknown', detail: status.freshness.detail };

  return [
    { name: 'DHT11', health: fin(dht.health), detail: `${dht.ok} of 2 fields have valid values (temperature, humidity).` },
    bmp,
    { name: 'MQ135', health: fin(mq.health), detail: `${mq.ok} of 2 fields have valid values (analog, digital).` },
    { name: 'Rain sensor', health: fin(rain.health), detail: `${rain.ok} of 2 fields have valid values (analog, digital).` },
    esp,
  ];
}

export function SensorHealth({ reading }: { reading: NormalizedReading }) {
  const status = useStatus();
  const items = build(reading, status);
  return (
    <section aria-label="Sensor health">
      <SectionTitle
        title="Sensor health"
        description="Data availability only. It says nothing about calibration or accuracy."
      />
      <Card>
        <ul className="divide-y">
          {items.map((i) => (
            <li key={i.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm font-medium">{i.name}</p>
                <p className="text-xs text-muted-foreground">{i.detail}</p>
              </div>
              <Badge tone={TONE[i.health]}>{i.health}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
