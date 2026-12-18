import { lazy, Suspense } from 'react';
import { Radio } from 'lucide-react';
import { SensorCards } from '@/components/dashboard/SensorCards';
import { SensorHealth } from '@/components/dashboard/SensorHealth';
import { ReadingsSummary } from '@/components/dashboard/ReadingsSummary';
import { StatusPanel } from '@/components/dashboard/StatusPanel';
import { Card, EmptyState, Skeleton } from '@/components/ui/primitives';
import { useHistoryConsumer, useWeather } from '@/context/WeatherContext';

// Recharts is large; load it after the first paint.
const ChartsSection = lazy(() => import('@/components/charts/ChartsSection'));

function CardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading sensor readings">
      {Array.from({ length: 8 }, (_, i) => (
        <Card key={i} className="space-y-3">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </Card>
      ))}
    </div>
  );
}

export default function Dashboard() {
  useHistoryConsumer();
  const { latest } = useWeather();

  let content;
  if (latest.phase === 'connecting') {
    content = <CardsSkeleton />;
  } else if (latest.phase === 'error') {
    content = null; // StatusPanel already shows the error and troubleshooting steps.
  } else if (!latest.reading) {
    content = (
      <EmptyState icon={Radio} title="Waiting for data" tone="warning">
        {latest.malformedReason ? (
          <p>
            A record exists at <code>weatherStation/latest</code> but it cannot be used: {latest.malformedReason}
          </p>
        ) : (
          <p>
            Firebase is reachable, but there is no record at <code>weatherStation/latest</code> yet.
          </p>
        )}
        <p>
          Check that the ESP32 is powered, connected to Wi-Fi and writing to exactly that path with the expected field names
          (see the Device page).
        </p>
      </EmptyState>
    );
  } else {
    content = (
      <>
        <SensorCards reading={latest.reading} />
        <SensorHealth reading={latest.reading} />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <StatusPanel />
      {content}
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <ChartsSection />
      </Suspense>
      <ReadingsSummary />
    </div>
  );
}
