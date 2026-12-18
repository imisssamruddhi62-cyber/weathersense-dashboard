import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button, Card } from '@/components/ui/primitives';
import { useWeather } from '@/context/WeatherContext';
import type { AppError } from '@/lib/errors';

/** Actionable Firebase error with troubleshooting steps and a Retry button. */
export function ErrorPanel({ error, compact = false }: { error: AppError; compact?: boolean }) {
  const { reconnect } = useWeather();
  return (
    <Card role="alert" className="border-danger/40 bg-danger/5">
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <h3 className="font-semibold text-danger">{error.title}</h3>
            <p className="text-sm text-muted-foreground">
              {error.detail} <span className="whitespace-nowrap">Code: {error.code}</span>
            </p>
          </div>
          {!compact && (
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {error.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          )}
          <Button size="sm" onClick={reconnect}>
            <RefreshCw aria-hidden className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    </Card>
  );
}
