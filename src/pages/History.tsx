import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search } from 'lucide-react';
import { ErrorPanel } from '@/components/dashboard/ErrorPanel';
import { HistoryEmptyState } from '@/components/dashboard/HistoryEmptyState';
import { Button, Card, EmptyState, Field, Skeleton, inputClass } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { useHistoryConsumer, useWeather } from '@/context/WeatherContext';
import { downloadTextFile, recordsToCsv } from '@/lib/csv';
import { FIELD_META, isTemperatureField } from '@/lib/fields';
import { NA, formatDateTime, formatDuration, localTimeZoneName, tempUnitLabel } from '@/lib/format';
import { presentDigital, presentNumeric } from '@/lib/present';
import { cn } from '@/lib/utils';
import type { TempUnit } from '@/types/settings';
import type { DigitalFieldKey, FieldKey, HistoryRecord, NumericFieldKey } from '@/types/weather';

type ColKey = 'timestamp' | FieldKey;

const COLUMNS: ColKey[] = [
  'timestamp',
  'temperature_dht11_c',
  'humidity_percent',
  'temperature_bmp280_c',
  'pressure_hpa',
  'estimated_altitude_m',
  'mq135_analog_raw',
  'mq135_digital',
  'rain_analog_raw',
  'rain_digital',
  'bmp280_detected',
  'uptime_ms',
];
const DEFAULT_COLUMNS: ColKey[] = COLUMNS.filter((c) => c !== 'bmp280_detected' && c !== 'uptime_ms');
const FILTERABLE: FieldKey[] = COLUMNS.filter((c): c is FieldKey => c !== 'timestamp');

function columnLabel(key: ColKey, tempUnit: TempUnit): string {
  if (key === 'timestamp') return `Time (${localTimeZoneName()})`;
  const meta = FIELD_META[key];
  if (isTemperatureField(key)) return `${meta.short} (${tempUnitLabel(tempUnit)})`;
  if (key === 'uptime_ms') return 'Uptime (d h m s)';
  if (meta.kind === 'digital') return `${meta.short} (0/1)`;
  if (meta.kind === 'boolean') return meta.short;
  return meta.unit ? `${meta.short} (${meta.unit})` : meta.short;
}

function sortValue(rec: HistoryRecord, key: ColKey): number | null {
  if (key === 'timestamp') return rec.timestampMs;
  if (rec.reading.states[key] !== 'ok') return null;
  const v = rec.reading.values[key];
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

export default function History() {
  useHistoryConsumer();
  const { history } = useWeather();
  const { settings } = useSettings();
  const tempUnit = settings.tempUnit;
  const fmt = settings.timeFormat;

  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortKey, setSortKey] = useState<ColKey>('timestamp');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(0);
  const [visible, setVisible] = useState<ColKey[]>(DEFAULT_COLUMNS);
  const [required, setRequired] = useState<FieldKey[]>([]);

  const cellText = (rec: HistoryRecord, key: ColKey): string => {
    if (key === 'timestamp') return formatDateTime(rec.timestampMs, fmt);
    if (key === 'bmp280_detected') {
      const v = rec.reading.values.bmp280_detected;
      return v === null ? NA : v ? 'true' : 'false';
    }
    if (key === 'mq135_digital' || key === 'rain_digital') return presentDigital(rec.reading, key as DigitalFieldKey).text ?? NA;
    if (key === 'uptime_ms') {
      const v = rec.reading.states.uptime_ms === 'ok' ? rec.reading.values.uptime_ms : null;
      return v === null ? NA : formatDuration(v);
    }
    return presentNumeric(rec.reading, key as NumericFieldKey, tempUnit).text ?? NA;
  };

  const filtered = useMemo(() => {
    const fromMs = from ? new Date(from).getTime() : NaN;
    const toMs = to ? new Date(to).getTime() : NaN;
    const q = query.trim().toLowerCase();

    const rows = history.records.filter((rec) => {
      if (!Number.isNaN(fromMs) && rec.timestampMs < fromMs) return false;
      if (!Number.isNaN(toMs) && rec.timestampMs > toMs) return false;
      if (required.some((k) => rec.reading.states[k] !== 'ok')) return false;
      if (q) {
        const hay = COLUMNS.map((c) => cellText(rec, c)).join(' ').toLowerCase() + ' ' + new Date(rec.timestampMs).toISOString().toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // missing values always last
      if (bv === null) return -1;
      return (av - bv) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.records, from, to, required, query, sortKey, sortDir, tempUnit, fmt]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const cols = COLUMNS.filter((c) => visible.includes(c));

  const toggle = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const onSort = (key: ColKey) => {
    if (key === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'timestamp' ? 'desc' : 'asc');
    }
    setPage(0);
  };

  const exportCsv = () => {
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
    // Export the filtered selection (all pages), oldest first.
    const ordered = [...filtered].sort((a, b) => a.timestampMs - b.timestampMs);
    downloadTextFile(`weathersense-history-${stamp}.csv`, recordsToCsv(ordered));
  };

  if (history.phase === 'idle' || history.phase === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading history">
        <Skeleton className="h-28" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (history.phase === 'error' && history.error) return <ErrorPanel error={history.error} />;
  if (history.records.length === 0) return <HistoryEmptyState invalidCount={history.invalidCount} />;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search" htmlFor="h-search">
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                id="h-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Time or value…"
                className={cn(inputClass, 'pl-9')}
              />
            </div>
          </Field>
          <Field label="From (local time)" htmlFor="h-from">
            <input id="h-from" type="datetime-local" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} className={inputClass} />
          </Field>
          <Field label="To (local time)" htmlFor="h-to">
            <input id="h-to" type="datetime-local" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} className={inputClass} />
          </Field>
          <Field label="Rows per page" htmlFor="h-size">
            <select id="h-size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} className={inputClass}>
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-medium">Columns ({cols.length} shown)</summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {COLUMNS.filter((c) => c !== 'timestamp').map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={visible.includes(c)} onChange={() => setVisible((v) => toggle(v, c))} />
                  {FIELD_META[c as FieldKey].short}
                </label>
              ))}
            </div>
          </details>
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Only records with valid values for… {required.length > 0 && `(${required.length})`}
            </summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {FILTERABLE.map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={required.includes(c)} onChange={() => { setRequired((r) => toggle(r, c)); setPage(0); }} />
                  {FIELD_META[c].short}
                </label>
              ))}
            </div>
          </details>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground" aria-live="polite">
            {filtered.length} of {history.records.length} loaded record{history.records.length === 1 ? '' : 's'}
            {history.invalidCount > 0 && ` · ${history.invalidCount} skipped (no trustworthy timestamp or malformed)`}
          </p>
          <Button variant="primary" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download aria-hidden className="h-4 w-4" />
            Export CSV ({filtered.length})
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          CSV contains the filtered records only, with raw values (temperatures in °C) and empty cells where no valid value exists.
        </p>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={Search} title="No records match these filters">
          <p>Clear the search, date range or required-field filters to see records again.</p>
        </EmptyState>
      ) : (
        <Card className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <caption className="sr-only">Recorded sensor readings from weatherStation/history</caption>
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  {cols.map((c) => {
                    const active = sortKey === c;
                    return (
                      <th
                        key={c}
                        scope="col"
                        aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="whitespace-nowrap px-3 py-2.5 font-medium"
                      >
                        <button type="button" onClick={() => onSort(c)} className="inline-flex items-center gap-1 rounded hover:text-primary">
                          {columnLabel(c, tempUnit)}
                          {active ? (
                            sortDir === 'asc' ? <ArrowUp aria-hidden className="h-3.5 w-3.5" /> : <ArrowDown aria-hidden className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpDown aria-hidden className="h-3.5 w-3.5 opacity-40" />
                          )}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((rec) => (
                  <tr key={rec.id} className="border-b last:border-0 hover:bg-muted/30">
                    {cols.map((c) => {
                      const text = cellText(rec, c);
                      return (
                        <td key={c} className={cn('whitespace-nowrap px-3 py-2 tabular-nums', text === NA && 'text-muted-foreground')}>
                          {text}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2.5 text-sm">
            <span className="text-muted-foreground">
              Page {safePage + 1} of {pageCount}
            </span>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0}>
                Previous
              </Button>
              <Button size="sm" onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))} disabled={safePage >= pageCount - 1}>
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
