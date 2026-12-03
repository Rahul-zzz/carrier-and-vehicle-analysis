import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const trunc = (s: string, n = 24) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** Horizontal single-series bar chart with value labels. */
export function HBar({ data, color, cellColors, valueName = 'Vehicles', onSelect }: { data: { name: string; value: number }[]; color: string; cellColors?: string[]; valueName?: string; onSelect?: (item: { name: string; value: number }) => void }) {
  const h = Math.max(160, data.length * 28 + 40);
  return (
    <div role="img" aria-label="Bar chart">
      <ResponsiveContainer width="100%" height={h}>
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 32, top: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} tickFormatter={(v: string) => trunc(v)} interval={0} />
          <Tooltip />
          <Bar dataKey="value" name={valueName} fill={color} isAnimationActive={false} cursor={onSelect ? { cursor: 'pointer' } : undefined} onClick={(entry: any) => onSelect?.(entry?.payload ?? entry)}>
            {cellColors && data.map((_, i) => <Cell key={i} fill={cellColors[i]} />)}
            <LabelList dataKey="value" position="right" style={{ fontSize: 12, fill: '#334155' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface Series {
  key: string;
  color: string;
}

/** Stacked (or grouped) bar chart. Horizontal when `horizontal` is set. */
export function MultiBar({ data, series, stacked = true, horizontal = false, height, onSelect, showValues = false }: { data: Record<string, string | number>[]; series: Series[]; stacked?: boolean; horizontal?: boolean; height?: number; onSelect?: (item: Record<string, string | number>, seriesKey: string) => void; showValues?: boolean }) {
  const h = height ?? (horizontal ? Math.max(200, data.length * 30 + 70) : 300);
  return (
    <div role="img" aria-label="Bar chart">
      <ResponsiveContainer width="100%" height={h}>
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: 4, right: 16, top: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} tickFormatter={(v: string) => trunc(v, 22)} interval={0} />
            </>
          ) : (
            <>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} />
            </>
          )}
          <Tooltip />
          <Legend />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              fill={s.color}
              stackId={stacked ? 'a' : undefined}
              isAnimationActive={false}
              cursor={onSelect ? { cursor: 'pointer' } : undefined}
              onClick={(entry: any) => onSelect?.(entry?.payload ?? entry, s.key)}
            >
              {showValues && (
                <LabelList
                  dataKey={s.key}
                  position="center"
                  content={(props: any) => {
                    const { x, y, width, height, value } = props;

                    // Do not render labels for zero or missing values.
                    if (value === null || value === undefined || Number(value) === 0) {
                      return null;
                    }

                    // Recharts may not provide usable coordinates for hidden/zero-sized bars.
                    if (
                      !Number.isFinite(Number(x)) ||
                      !Number.isFinite(Number(y)) ||
                      !Number.isFinite(Number(width)) ||
                      !Number.isFinite(Number(height)) ||
                      Number(width) <= 0 ||
                      Number(height) <= 0
                    ) {
                      return null;
                    }

                    return (
                      <text
                        x={Number(x) + Number(width) / 2}
                        y={Number(y) + Number(height) / 2}
                        fill="#ffffff"
                        fontSize={12}
                        fontWeight={600}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        {value}
                      </text>
                    );
                  }}
                />
              )}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical single-series column chart; each bar can have its own colour. */
export function VBar({ data, colors, valueName = 'Vehicles', onSelect }: { data: { name: string; value: number }[]; colors: string[]; valueName?: string; onSelect?: (item: { name: string; value: number }) => void }) {
  return (
    <div role="img" aria-label="Column chart">
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ left: 0, right: 16, top: 20, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="value" name={valueName} isAnimationActive={false} cursor={onSelect ? { cursor: 'pointer' } : undefined} onClick={(entry: any) => onSelect?.(entry?.payload ?? entry)}>
            {data.map((_, i) => <Cell key={i} fill={colors[i]} />)}
            <LabelList dataKey="value" position="top" style={{ fontSize: 12, fill: '#334155' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
