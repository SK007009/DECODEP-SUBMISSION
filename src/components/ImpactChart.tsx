import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { chartData, type HourSnapshot } from '../engine'
import { useMemo } from 'react'

export default function ImpactChart({ hours, hour, onHour }: { hours: HourSnapshot[]; hour: number; onHour: (hour: number) => void }) {
  const data = useMemo(() => chartData(hours), [hours])
  return <section className="panel impact-panel">
    <div className="panel-heading"><div><div className="section-kicker">NETWORK ANALYSIS</div><h2>Cascade impact</h2></div></div>
    <p className="panel-description">Facility states and affected shelter residents across the simulation.</p>
    <div className="impact-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="#b5c1c1" strokeDasharray="3 4" />
          <XAxis dataKey="hour" tick={{ fill: '#38545a', fontSize: 11 }} tickFormatter={h => h + 'h'} />
          <YAxis yAxisId="nodes" allowDecimals={false} width={32} tick={{ fill: '#38545a', fontSize: 11 }} />
          <YAxis yAxisId="population" orientation="right" width={52} tick={{ fill: '#38545a', fontSize: 10 }} tickFormatter={n => n / 1000 + 'k'} />
          <Tooltip contentStyle={{ background: '#f5f8f7', border: '1px solid #c0cdcd', borderRadius: 8 }} labelFormatter={h => 'Hour ' + h} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Area yAxisId="nodes" dataKey="operational" name="Operational" stackId="states" stroke="#59d4b1" fill="#24836e" />
          <Area yAxisId="nodes" dataKey="backup" name="On backup" stackId="states" stroke="#f2bd5d" fill="#a87528" />
          <Area yAxisId="nodes" dataKey="degraded" name="Degraded" stackId="states" stroke="#fa9659" fill="#a75228" />
          <Area yAxisId="nodes" dataKey="failed" name="Failed" stackId="states" stroke="#f2747c" fill="#a33f50" />
          <Line yAxisId="population" dataKey="impactedPopulation" name="Affected residents" stroke="#624ba0" strokeWidth={2.5} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <div className="chart-hours"><span>Selected hour</span><strong>{hour}h · {data[hour].impactedPopulation.toLocaleString('en-US')} affected</strong>
      <button className="secondary-action" onClick={() => onHour(Math.min(24, hour + 1))} disabled={hour === 24}>Next hour</button>
    </div>
  </section>
}
