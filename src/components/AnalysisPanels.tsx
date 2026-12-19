import type { CityData, CriticalityResult } from '../engine'

export function CriticalTable({ city, ranking, selectedId, highlighted, onSelect }: {
  city: CityData; ranking: CriticalityResult[]; selectedId: string; highlighted: boolean; onSelect: (id: string) => void
}) {
  return <section className="panel critical-panel">
    <div className="panel-heading"><div><div className="section-kicker">SINGLE POINTS OF FAILURE</div><h2>Critical nodes</h2></div>
      <span className="view-tag">Hour 12 sweep</span></div>
    <p className="panel-description">Select a row to highlight its simulated blast radius. Select again to clear.</p>
    <div className="table-scroll"><table className="critical-table">
      <thead><tr><th>Rank</th><th>Facility</th><th>Failures</th><th>Residents affected</th><th>Fan-out</th><th>Score</th></tr></thead>
      <tbody>{ranking.map((r, index) => <tr key={r.nodeId} className={highlighted && selectedId === r.nodeId ? 'row-active' : ''}
        onClick={() => onSelect(r.nodeId)}>
        <td>{String(index + 1).padStart(2, '0')}</td>
        <td><button aria-pressed={highlighted && selectedId === r.nodeId} onClick={e => { e.stopPropagation(); onSelect(r.nodeId) }}>
          {city.nodes.find(n => n.id === r.nodeId)?.name}</button></td>
        <td>{r.downstreamCount}</td><td>{r.downstreamPopulation.toLocaleString('en-US')}</td><td>{r.fanOut}</td><td><strong>{r.score.toFixed(1)}</strong></td>
      </tr>)}</tbody>
    </table></div>
    <p className="table-note">Score = downstream failures + residents in failed shelters / 1,000 + direct fan-out.</p>
  </section>
}
