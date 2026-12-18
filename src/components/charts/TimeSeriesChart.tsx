import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { formatClock, formatDateTime, formatNumber } from '@/lib/format';
import type { ChartPoint } from '@/lib/chartData';
import type { TimeFormat } from '@/types/settings';

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

interface TooltipEntry {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string | null;
  color?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
  unit,
  decimals,
  timeFormat,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipEntry>;
  label?: number | string;
  unit: string;
  decimals: number;
  timeFormat: TimeFormat;
}) {
  if (!active || !payload?.length || typeof label !== 'number') return null;
  // Rows inserted to break the line over a gap carry no values and are not real readings.
  const entries = payload.filter((p) => typeof p.value === 'number');
  if (!entries.length) return null;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-card">
      <p className="mb-1 font-medium tabular-nums">{formatDateTime(label, timeFormat)}</p>
      {entries.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 tabular-nums">
          <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}:</span>
          <span className="font-medium">
            {formatNumber(p.value as number, decimals)} {unit}
          </span>
        </p>
      ))}
    </div>
  );
}

interface Props {
  title: string;
  description?: string;
  unit: string;
  decimals?: number;
  series: SeriesDef[];
  data: ChartPoint[];
  from: number;
  to: number;
}

/** Time-based line chart. Gaps (null values) are left open, never bridged. */
export function TimeSeriesChart({ title, description, unit, decimals = 1, series, data, from, to }: Props) {
  const { settings } = useSettings();
  const dark = settings.theme === 'dark';
  const axis = dark ? '#9aa8bd' : '#475569';
  const grid = dark ? '#243046' : '#d6dee9';

  const realPoints = data.filter((d) => series.some((s) => typeof d[s.key] === 'number')).length;
  const spanLong = to - from > 24 * 3_600_000;

  return (
    <Card className="min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-semibold">
          {title} <span className="font-normal text-muted-foreground">({unit})</span>
        </h3>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <div
        role="img"
        aria-label={`${title} line chart from ${realPoints} recorded readings`}
        className="h-64 w-full min-w-0"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={grid} strokeDasharray="3 3" />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={[from, to]}
              allowDataOverflow
              tick={{ fill: axis, fontSize: 11 }}
              stroke={grid}
              tickFormatter={(v: number) =>
                spanLong ? formatDateTime(v, settings.timeFormat, false) : formatClock(v, settings.timeFormat)
              }
            />
            <YAxis
              width={64}
              domain={['auto', 'auto']}
              tick={{ fill: axis, fontSize: 11 }}
              stroke={grid}
              tickFormatter={(v: number) => formatNumber(v, decimals)}
              label={{ value: unit, angle: -90, position: 'insideLeft', fill: axis, fontSize: 11, offset: 12 }}
            />
            <Tooltip
              content={<ChartTooltip unit={unit} decimals={decimals} timeFormat={settings.timeFormat} />}
              cursor={{ stroke: axis, strokeDasharray: '3 3' }}
            />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: axis }} />}
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '6 4' : undefined}
                dot={realPoints <= 60 ? { r: 2.5, fill: s.color } : false}
                activeDot={{ r: 4 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
