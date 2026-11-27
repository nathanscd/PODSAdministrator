import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

const axisTick = { fill: 'var(--muted-foreground)', fontSize: 10, fontWeight: 500 };
const grid = <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />;

export const PDFBar = ({ data, dataKey = 'value', color = 'var(--chart-1)', height = 240, layout = 'horizontal' }: any) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={data} layout={layout} margin={{ left: layout === 'vertical' ? 8 : -12, right: 12, top: 8, bottom: 0 }}>
      {grid}
      {layout === 'vertical' ? <XAxis type="number" hide /> : <XAxis dataKey="name" tickLine={false} axisLine={false} tick={axisTick} interval={0} angle={data.length > 5 ? -18 : 0} height={data.length > 5 ? 44 : 24} textAnchor={data.length > 5 ? 'end' : 'middle'} />}
      {layout === 'vertical' ? <YAxis dataKey="name" type="category" width={110} tickLine={false} axisLine={false} tick={axisTick} /> : <YAxis tickLine={false} axisLine={false} tick={axisTick} width={32} />}
      <Bar dataKey={dataKey} fill={color} radius={layout === 'vertical' ? [0, 6, 6, 0] : [6, 6, 0, 0]} isAnimationActive={false} />
    </BarChart>
  </ResponsiveContainer>
);

export const PDFDonut = ({ data, colors, height = 220, inner = 55, outer = 80 }: any) => (
  <ResponsiveContainer width="100%" height={height}>
    <PieChart>
      <Pie data={data} dataKey="value" nameKey="name" innerRadius={inner} outerRadius={outer} stroke="var(--card)" strokeWidth={3} isAnimationActive={false}>
        {data.map((_: any, i: number) => <Cell key={i} fill={colors[i % colors.length]} />)}
      </Pie>
    </PieChart>
  </ResponsiveContainer>
);

export const PDFLine = ({ data, lines, height = 240 }: { data: any[]; lines: Array<{ key: string; color: string }>; height?: number }) => (
  <ResponsiveContainer width="100%" height={height}>
    <LineChart data={data} margin={{ left: -12, right: 12, top: 8 }}>
      {grid}
      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={axisTick} />
      <YAxis tickLine={false} axisLine={false} tick={axisTick} width={32} />
      {lines.map((l) => <Line key={l.key} type="monotone" dataKey={l.key} stroke={l.color} strokeWidth={2.5} dot={false} isAnimationActive={false} />)}
    </LineChart>
  </ResponsiveContainer>
);

export const PDFLegend = ({ items }: { items: Array<{ label: string; color: string; value?: string | number }> }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-2">
    {items.map((i) => (
      <div key={i.label} className="flex items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
        <span className="size-2 rounded-full" style={{ backgroundColor: i.color }} />
        <span>{i.label}</span>
        {i.value !== undefined ? <span className="font-semibold text-[var(--foreground)] tabular-nums">{i.value}</span> : null}
      </div>
    ))}
  </div>
);
