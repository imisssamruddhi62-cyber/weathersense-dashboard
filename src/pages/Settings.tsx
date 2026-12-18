import { RotateCcw } from 'lucide-react';
import { Button, Card, Field, Segmented, inputClass } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { RANGE_LABEL, type RainPolarity, type RangeKey, type TempUnit, type Theme, type TimeFormat } from '@/types/settings';

const STALE_PRESETS = [30, 60, 120, 300, 600, 900, 1800, 3600, 21_600];

function staleLabel(sec: number): string {
  if (sec < 60) return `${sec} seconds`;
  if (sec < 3600) return `${sec / 60} minute${sec === 60 ? '' : 's'}`;
  return `${sec / 3600} hour${sec === 3600 ? '' : 's'}`;
}

export default function Settings() {
  const { settings, update, reset } = useSettings();
  // Keep a custom stored value selectable.
  const presets = STALE_PRESETS.includes(settings.staleThresholdSec)
    ? STALE_PRESETS
    : [...STALE_PRESETS, settings.staleThresholdSec].sort((a, b) => a - b);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Card className="space-y-6">
        <Field label="Theme" hint="Dark navy is the default.">
          <div>
            <Segmented<Theme>
              label="Theme"
              value={settings.theme}
              onChange={(theme) => update({ theme })}
              options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]}
            />
          </div>
        </Field>

        <Field label="Temperature unit" hint="Display only. Stored values, history and CSV exports always stay in °C.">
          <div>
            <Segmented<TempUnit>
              label="Temperature unit"
              value={settings.tempUnit}
              onChange={(tempUnit) => update({ tempUnit })}
              options={[{ value: 'C', label: 'Celsius (°C)' }, { value: 'F', label: 'Fahrenheit (°F)' }]}
            />
          </div>
        </Field>

        <Field label="Time format" hint="Times are always shown in your local time zone.">
          <div>
            <Segmented<TimeFormat>
              label="Time format"
              value={settings.timeFormat}
              onChange={(timeFormat) => update({ timeFormat })}
              options={[{ value: '24h', label: '24-hour' }, { value: '12h', label: '12-hour' }]}
            />
          </div>
        </Field>

        <Field label="Default chart time range" htmlFor="s-range" hint="Ranges with fewer than two recorded readings are unavailable on the dashboard.">
          <select
            id="s-range"
            className={inputClass}
            value={settings.chartRange}
            onChange={(e) => update({ chartRange: e.target.value as RangeKey })}
          >
            {(Object.keys(RANGE_LABEL) as RangeKey[]).map((r) => (
              <option key={r} value={r}>{RANGE_LABEL[r]}</option>
            ))}
          </select>
        </Field>

        <Field
          label="Stale-data threshold"
          htmlFor="s-stale"
          hint="Data is shown as stale when the record’s own timestamp is older than this. Choose a value larger than your ESP32’s upload interval."
        >
          <select
            id="s-stale"
            className={inputClass}
            value={settings.staleThresholdSec}
            onChange={(e) => update({ staleThresholdSec: Number(e.target.value) })}
          >
            {presets.map((s) => (
              <option key={s} value={s}>{staleLabel(s)}</option>
            ))}
          </select>
        </Field>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Rain sensor digital polarity</legend>
          <p className="text-xs text-muted-foreground">
            Whether a HIGH or LOW digital output means rain depends on your sensor module. Test it by wetting the sensor, then
            choose the matching option. Until configured, the dashboard shows the raw 0/1 value and does not claim rain or dry.
          </p>
          <div className="space-y-2">
            {(
              [
                ['unconfigured', 'Not configured', 'Show the raw digital state only'],
                ['high', 'HIGH (1) means rain', 'Digital output 1 = rain detected, 0 = no rain'],
                ['low', 'LOW (0) means rain', 'Digital output 0 = rain detected, 1 = no rain'],
              ] as Array<[RainPolarity, string, string]>
            ).map(([value, label, help]) => (
              <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input
                  type="radio"
                  name="rain-polarity"
                  value={value}
                  checked={settings.rainPolarity === value}
                  onChange={() => update({ rainPolarity: value })}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-muted-foreground">{help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Preferences are saved only in this browser (localStorage). No passwords, keys or credentials are ever stored.
        </p>
        <Button onClick={reset}>
          <RotateCcw aria-hidden className="h-4 w-4" />
          Reset to defaults
        </Button>
      </div>
    </div>
  );
}
