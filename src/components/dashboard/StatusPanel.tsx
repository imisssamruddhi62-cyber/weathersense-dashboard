import { Link } from 'react-router-dom';
import { Clock, Database, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, Dot, Skeleton } from '@/components/ui/primitives';
import { ErrorPanel } from '@/components/dashboard/ErrorPanel';
import { useSettings } from '@/context/SettingsContext';
import { useWeather } from '@/context/WeatherContext';
import { useStatus } from '@/hooks/useStatus';
import { formatDateTime, localTimeZoneName } from '@/lib/format';

/** Dashboard header: branding, Firebase listener state and ESP32 freshness (two separate conditions). */
export function StatusPanel() {
  const { latest, reconnect } = useWeather();
  const { settings } = useSettings();
  const status = useStatus();

  return (
    <section aria-labelledby="status-heading" className="space-y-3">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">WeatherSense IoT</p>
            <h2 id="status-heading" className="text-xl font-semibold tracking-tight">
              Live station monitoring
            </h2>
            <p className="text-sm text-muted-foreground">
              Real-time readings from an ESP32 weather station via Firebase Realtime Database.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={reconnect}>
            <RefreshCw aria-hidden className="h-4 w-4" />
            Reconnect
          </Button>
        </div>

        {latest.phase === 'connecting' ? (
          <div className="grid gap-3 sm:grid-cols-3" aria-busy="true" aria-label="Loading connection status">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-muted/40 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Database aria-hidden className="h-3.5 w-3.5" /> Firebase listener
              </dt>
              <dd className="mt-1.5">
                <Badge tone={status.listener.tone}>
                  <Dot tone={status.listener.tone} />
                  {status.listener.label}
                </Badge>
              </dd>
            </div>
            <div className="rounded-xl border bg-muted/40 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock aria-hidden className="h-3.5 w-3.5" /> ESP32 data freshness
              </dt>
              <dd className="mt-1.5 space-y-1">
                <Badge tone={status.freshness.tone}>
                  <Dot tone={status.freshness.tone} />
                  {status.freshness.label}
                </Badge>
                <p className="text-xs text-muted-foreground">{status.freshness.detail}</p>
              </dd>
            </div>
            <div className="rounded-xl border bg-muted/40 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock aria-hidden className="h-3.5 w-3.5" /> Last successful record
              </dt>
              <dd className="mt-1.5 space-y-1 text-sm">
                {status.lastRecordMs !== null ? (
                  <>
                    <p className="font-medium tabular-nums">{formatDateTime(status.lastRecordMs, settings.timeFormat)}</p>
                    <p className="text-xs text-muted-foreground">Your local time ({localTimeZoneName()})</p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-muted-foreground">Unknown</p>
                    <p className="text-xs text-muted-foreground">
                      {latest.reading
                        ? 'The record has no usable timestamp. See Device page for how to add one.'
                        : 'No record received.'}
                      {status.receivedAt !== null && latest.reading && (
                        <>
                          {' '}
                          Browser received the latest snapshot at {formatDateTime(status.receivedAt, settings.timeFormat)}{' '}
                          (this is not the measurement time).
                        </>
                      )}
                    </p>
                  </>
                )}
              </dd>
            </div>
          </dl>
        )}
        <p className="text-xs text-muted-foreground">
          Firebase being reachable does not mean the ESP32 is online. Device freshness is judged only from the record’s own
          timestamp; <code>uptime_ms</code> is never used for this.{' '}
          <Link to="/settings" className="text-primary underline underline-offset-2">
            Change the stale threshold
          </Link>
          .
        </p>
      </Card>

      {latest.phase === 'error' && latest.error && <ErrorPanel error={latest.error} />}
    </section>
  );
}
