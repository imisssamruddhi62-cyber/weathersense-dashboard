import { Badge, Card, SectionTitle } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { useWeather } from '@/context/WeatherContext';
import { useStatus } from '@/hooks/useStatus';
import { DB_PATHS, firebaseConfig } from '@/lib/firebase';
import { ALL_FIELDS, FIELD_META } from '@/lib/fields';
import { NA, formatDateTime, formatDuration } from '@/lib/format';
import { stateCaption } from '@/lib/present';

const SENSORS = [
  { name: 'DHT11', type: 'Digital temperature and relative-humidity sensor', fields: ['temperature_dht11_c', 'humidity_percent'] },
  { name: 'BMP280', type: 'Barometric pressure and temperature sensor (altitude is estimated from pressure)', fields: ['bmp280_detected', 'temperature_bmp280_c', 'pressure_hpa', 'estimated_altitude_m'] },
  { name: 'MQ135', type: 'Gas sensor, raw analog output plus comparator digital output (uncalibrated)', fields: ['mq135_analog_raw', 'mq135_digital'] },
  { name: 'Rain sensor', type: 'Raw analog output plus comparator digital output', fields: ['rain_analog_raw', 'rain_digital'] },
  { name: 'ESP32', type: 'Microcontroller (reports uptime only)', fields: ['uptime_ms'] },
] as const;

export default function Device() {
  const { latest, history } = useWeather();
  const { settings } = useSettings();
  const status = useStatus();
  const reading = latest.reading;

  const uptime = reading && reading.states.uptime_ms === 'ok' ? reading.values.uptime_ms : null;

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle title="ESP32 Weather Station" description="Only facts reported by the data itself are shown. No MAC address, IP, location or serial number is available from the current payload." />
        <Card>
          <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <Item label="Device name" value="ESP32 Weather Station" />
            <Item label="Platform" value="ESP32" />
            <Item label="Latest-data path" value={<code>{DB_PATHS.latest}</code>} />
            <Item label="History path" value={<code>{DB_PATHS.history}</code>} />
            <Item label="Firebase project" value={<code>{firebaseConfig.projectId}</code>} />
            <Item label="Application version" value={`WeatherSense IoT v${__APP_VERSION__}`} />
            <Item label="Uptime" value={uptime !== null ? formatDuration(uptime) : NA} />
            <Item
              label="Last successful record"
              value={status.lastRecordMs !== null ? formatDateTime(status.lastRecordMs, settings.timeFormat) : 'Unknown (no trustworthy timestamp)'}
            />
            <Item label="Data freshness" value={<Badge tone={status.freshness.tone}>{status.freshness.label}</Badge>} />
            <Item
              label="History records loaded"
              value={history.phase === 'ready' ? String(history.records.length) : history.phase === 'error' ? 'Error' : 'Loading…'}
            />
          </dl>
        </Card>
      </section>

      <section>
        <SectionTitle title="Sensors and current data availability" description="Availability of the latest record. It does not describe calibration or accuracy." />
        <Card className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <caption className="sr-only">Sensors and the availability of their fields in the latest record</caption>
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th scope="col" className="px-3 py-2.5 font-medium">Sensor</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Field</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Availability</th>
                </tr>
              </thead>
              <tbody>
                {SENSORS.map((s) =>
                  s.fields.map((f, i) => {
                    const key = f as (typeof ALL_FIELDS)[number];
                    const state = reading?.states[key];
                    return (
                      <tr key={f} className="border-b last:border-0 align-top">
                        {i === 0 && (
                          <th scope="rowgroup" rowSpan={s.fields.length} className="px-3 py-2 text-left font-medium">
                            {s.name}
                            <span className="mt-0.5 block max-w-xs text-xs font-normal text-muted-foreground">{s.type}</span>
                          </th>
                        )}
                        <td className="px-3 py-2"><code className="text-xs">{f}</code> <span className="text-muted-foreground">· {FIELD_META[key].short}</span></td>
                        <td className="px-3 py-2">
                          {!reading ? (
                            <Badge>No record</Badge>
                          ) : state === 'ok' ? (
                            <Badge tone="success">Available</Badge>
                          ) : (
                            <span className="inline-flex flex-wrap items-center gap-2">
                              <Badge tone={state === 'invalid' ? 'danger' : 'warning'}>Unavailable</Badge>
                              <span className="text-xs text-muted-foreground">{stateCaption(state!, reading.issues[key])}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle title="Configuration and troubleshooting" />
        <div className="space-y-2">
          <Help title="Nothing appears on the dashboard">
            <ul className="list-disc space-y-1 pl-5">
              <li>Open Firebase console → Realtime Database → Data and confirm a record exists at <code>weatherStation/latest</code>.</li>
              <li>The ESP32 must write the exact field names: <code>{ALL_FIELDS.join(', ')}</code>.</li>
              <li>The database URL must match your project (see the README, “Environment variables”).</li>
            </ul>
          </Help>
          <Help title="PERMISSION_DENIED or HTTP 401">
            <p>
              The security rules are blocking this app. Allow read access to <code>weatherStation</code> (public read-only or
              authenticated) and keep writes limited to the ESP32’s account. Never make the whole database public for both
              reading and writing. Rules are in <code>database.rules.json</code>.
            </p>
          </Help>
          <Help title="Freshness shows “Unknown”">
            <p>
              The record has no usable timestamp. Add <code>timestamp_ms</code> (Firebase server time) to every write. The
              dashboard never treats <code>uptime_ms</code> as the time of an update.
            </p>
          </Help>
          <Help title="Charts and Analytics are empty">
            <p>
              <code>weatherStation/latest</code> is overwritten each time, so it cannot form a history. Write timestamped
              records to <code>weatherStation/history</code> (see docs/esp32-firmware-notes.md).
            </p>
          </Help>
          <Help title="Uptime resets to zero after about 49.7 days">
            <p>
              If the firmware stores <code>millis()</code> in a 32-bit value it wraps around. Use a 64-bit counter such as{' '}
              <code>esp_timer_get_time() / 1000</code> if you need longer uptimes.
            </p>
          </Help>
        </div>
      </section>
    </div>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{value}</dd>
    </div>
  );
}

function Help({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer text-sm font-medium">{title}</summary>
      <div className="mt-3 space-y-2 text-sm text-muted-foreground">{children}</div>
    </details>
  );
}
