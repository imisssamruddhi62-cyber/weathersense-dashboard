import { Card, SectionTitle } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { useWeather } from '@/context/WeatherContext';
import { useStatus } from '@/hooks/useStatus';
import { ALL_FIELDS, FIELD_META } from '@/lib/fields';
import { formatDateTime } from '@/lib/format';
import { stateCaption } from '@/lib/present';

export function ReadingsSummary() {
  const { latest, history } = useWeather();
  const { settings } = useSettings();
  const status = useStatus();
  const reading = latest.reading;

  const available = reading ? ALL_FIELDS.filter((k) => reading.states[k] === 'ok') : [];
  const unavailable = reading ? ALL_FIELDS.filter((k) => reading.states[k] !== 'ok') : [];

  let historyText = 'Not loaded';
  if (history.phase === 'loading' || history.phase === 'idle') historyText = 'Loading…';
  else if (history.phase === 'error') historyText = 'Unavailable (error)';
  else historyText = `${history.records.length} valid record${history.records.length === 1 ? '' : 's'}${
    history.invalidCount ? ` (${history.invalidCount} skipped)` : ''
  }`;

  return (
    <section aria-label="Current readings summary">
      <SectionTitle title="Current readings summary" />
      <Card className="space-y-4">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Available readings ({available.length})</dt>
            <dd className="mt-0.5">
              {available.length ? available.map((k) => FIELD_META[k].short).join(', ') : 'None'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Missing or unavailable fields ({unavailable.length})</dt>
            <dd className="mt-0.5">
              {reading && unavailable.length
                ? unavailable
                    .map((k) => `${FIELD_META[k].short} (${stateCaption(reading.states[k], reading.issues[k]).toLowerCase()})`)
                    .join(', ')
                : reading
                  ? 'None'
                  : 'No record'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last record update</dt>
            <dd className="mt-0.5 tabular-nums">
              {status.lastRecordMs !== null
                ? formatDateTime(status.lastRecordMs, settings.timeFormat)
                : 'Unknown (no trustworthy timestamp)'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Firebase listener</dt>
            <dd className="mt-0.5">{status.listener.label}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Historical records</dt>
            <dd className="mt-0.5">{historyText}</dd>
          </div>
        </dl>
        <p className="border-t pt-3 text-xs text-muted-foreground">
          WeatherSense IoT shows measurements reported by your own station. It does not produce an overall weather
          condition, AQI or forecast, and it is not an official weather service.
        </p>
      </Card>
    </section>
  );
}
