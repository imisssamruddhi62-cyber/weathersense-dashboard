import { DatabaseZap } from 'lucide-react';
import { EmptyState } from '@/components/ui/primitives';

/** Shown whenever weatherStation/history has no usable records. Never substitutes sample data. */
export function HistoryEmptyState({ invalidCount = 0 }: { invalidCount?: number }) {
  return (
    <EmptyState icon={DatabaseZap} title="No historical records yet">
      <p>
        Only the latest reading is available. <code>weatherStation/latest</code> is overwritten on every update, so charts,
        the History table and Analytics need separate, timestamped records at <code>weatherStation/history</code>.
      </p>
      <p>
        Update the ESP32 firmware to push one record per interval (for example every 30–60 s) that contains the sensor fields
        plus a timestamp:
      </p>
      <pre className="mx-auto max-w-full overflow-x-auto rounded-lg bg-muted p-3 text-left text-xs">{`weatherStation/history/<pushKey> = {
  "timestamp_ms": { ".sv": "timestamp" },   // Firebase server time, epoch milliseconds
  "temperature_dht11_c": <number>,
  "humidity_percent": <number>,
  ... the other sensor fields ...
}`}</pre>
      <p>See the README (“Enable history”) and docs/esp32-firmware-notes.md for details.</p>
      {invalidCount > 0 && (
        <p className="text-warning">
          {invalidCount} entr{invalidCount === 1 ? 'y was' : 'ies were'} found at weatherStation/history but skipped because
          they have no trustworthy timestamp or are malformed.
        </p>
      )}
    </EmptyState>
  );
}
