import { useState } from 'react'
import { Activity, AlertTriangle, ArrowDownRight, ArrowRight, BatteryCharging, Link2, RotateCcw, Timer, Users, Zap } from 'lucide-react'
import { availableProviders, makeLink, utilities, type CityData, type HourSnapshot, type Mitigation, type NodeSnapshot, type Outage, type Status, type Utility } from '../engine'
import type { AppAction } from '../appState'

export const statusLabels: Record<Status, string> = {
  operational: 'Operational', backup: 'On backup', degraded: 'Degraded', failed: 'Failed',
}
export type InspectorTab = 'details' | 'causes' | 'mitigation'

function CauseChain({ city, snapshot, nodeId, onSelect }: {
  city: CityData; snapshot: HourSnapshot; nodeId: string; onSelect: (id: string) => void
}) {
  const [chosen, setChosen] = useState('')
  const causes = snapshot.nodes.find(n => n.nodeId === nodeId)?.causeNodeIds ?? []
  if (!causes.length) return null
  const id = causes.includes(chosen) ? chosen : causes[0]
  const cause = snapshot.nodes.find(n => n.nodeId === id)!
  return <div className="cause-trace">
    <label>Upstream cause ({causes.length})
      <select aria-label="Upstream cause" value={id} onChange={e => setChosen(e.target.value)}>
        {causes.map(item => <option key={item} value={item}>{city.nodes.find(n => n.id === item)?.name}</option>)}
      </select>
    </label>
    <button className="secondary-action" onClick={() => onSelect(id)}><ArrowDownRight size={14} /> Trace {statusLabels[cause.status]} <ArrowRight size={13} /></button>
  </div>
}

export function Inspector({ city, snapshot, baseline, selectedId, outages, mitigations, dispatch, tab, onTab }: {
  city: CityData; snapshot: HourSnapshot; baseline: HourSnapshot; selectedId: string
  outages: Outage[]; mitigations: Mitigation[]; dispatch: (action: AppAction) => void
  tab: InspectorTab; onTab: (tab: InspectorTab) => void
}) {
  const [utility, setUtility] = useState<Utility>('power')
  const [provider, setProvider] = useState('')
  const [removeId, setRemoveId] = useState('')
  const node = city.nodes.find(n => n.id === selectedId)!
  const state: NodeSnapshot = snapshot.nodes.find(n => n.nodeId === selectedId)!
  const direct = outages.some(o => o.nodeId === selectedId)
  const boosted = mitigations.some(m => m.kind === 'backup' && m.nodeId === selectedId)
  const providers = availableProviders(city, selectedId, utility).filter(n =>
    !mitigations.some(m => m.kind === 'link' && m.edge.source === n.id && m.edge.target === selectedId && m.edge.type === utility))
  const chosen = providers.some(p => p.id === provider) ? provider : providers[0]?.id ?? ''
  const activeLinks = mitigations.filter((m): m is Extract<Mitigation, { kind: 'link' }> => m.kind === 'link' && m.edge.target === selectedId)
  const reservedIds = [...city.edges.map(e => e.id), ...mitigations.flatMap(m => m.kind === 'link' ? [m.edge.id] : [])]
  const saved = baseline.nodes.filter(n => n.status === 'failed' && snapshot.nodes.find(a => a.nodeId === n.nodeId)?.status !== 'failed').length
  const protectedPop = Math.max(0, baseline.impactedPopulation - snapshot.impactedPopulation)
  const select = (id: string) => dispatch({ type: 'select', id })
  return <aside className="panel inspector">
    <div className="inspector-heading"><div className="section-kicker">FACILITY DETAILS</div><h2>Node inspector</h2></div>
    <div className="inspector-body">
      <div className="node-heading"><span className="node-id">{node.id}</span><span className={'status-pill pill-' + state.status}><i />{statusLabels[state.status]}</span></div>
      <h3>{node.name}</h3><p className="node-meta">{node.sector} <span>·</span> {node.zone} zone</p>
      <div className="inspector-tabs" aria-label="Inspector sections">
        {([['details', 'Details'], ['causes', 'Causes'], ['mitigation', 'What-if']] as const).map(([id, label]) =>
          <button key={id} className={tab === id ? 'active' : ''} data-guide={id === 'causes' ? 'causes' : id === 'mitigation' ? 'whatif' : undefined} aria-pressed={tab === id} onClick={() => onTab(id)}>{label}</button>)}
      </div>
      {tab === 'details' && <>
      <div className="detail-grid">
        <div><span><Users size={15} /> {node.sector === 'shelter' ? 'Residents housed' : 'Direct connections'}</span><strong>{node.sector === 'shelter' ? node.populationServed.toLocaleString('en-US') : city.edges.filter(e => e.source === node.id || e.target === node.id).length}</strong></div>
        <div><span><Activity size={15} /> Service capacity</span><strong>{Math.round(state.capacity / node.baseCapacity * 100)}%</strong></div>
        <div><span><Timer size={15} /> Backup remaining</span><strong>{state.status === 'backup' ? state.backupRemaining + 'h' : '—'}</strong></div>
      </div>
      </>}
      {tab === 'causes' && <div className="cause-section"><div className="field-label">Cause chain</div>
        <p>{state.reason}</p>
        {state.wave > 0 && <span className="wave-label">Cascade wave {state.wave}</span>}
        <CauseChain city={city} snapshot={snapshot} nodeId={selectedId} onSelect={select} />
      </div>}
      {tab === 'details' && <div className="inspector-actions"><div className="field-label">Inject outage</div>
        <div className="action-pair">
          <button className="fail-action" onClick={() => dispatch({ type: 'outage', id: node.id, status: 'failed' })}><Zap size={15} /> Fail</button>
          <button className="secondary-action" onClick={() => dispatch({ type: 'outage', id: node.id, status: 'degraded' })}><AlertTriangle size={15} /> Degrade</button>
        </div>
        <button className="restore-action" disabled={!direct} onClick={() => dispatch({ type: 'restore', id: node.id })}><RotateCcw size={15} /> Restore direct outage</button>
      </div>}
      {tab === 'mitigation' && <div className="what-if">
        <div className="backup-mitigation"><div className="field-label">What-if mitigation</div>
        <button className={'backup-toggle ' + (boosted ? 'enabled' : '')} data-guide="backup" aria-pressed={boosted}
          onClick={() => dispatch({ type: 'mitigate', mitigation: { kind: 'backup', nodeId: node.id } })}>
          <BatteryCharging size={17} /><span>Deploy Backup (+12h)</span><b>{boosted ? 'On' : 'Off'}</b>
        </button>
        <div className="comparison">
          <div><small>Before · affected</small><strong>{baseline.impactedPopulation.toLocaleString('en-US')}</strong></div>
          <ArrowRight size={15} />
          <div><small>After · affected</small><strong>{snapshot.impactedPopulation.toLocaleString('en-US')}</strong></div>
        </div>
        <p className="delta">+{saved} nodes saved · {protectedPop.toLocaleString('en-US')} residents protected</p>
        </div><div className="link-mitigation">
          <div className="field-label"><Link2 size={13} /> Redundant supply</div>
          <select aria-label="Redundant utility" value={utility} onChange={e => { setUtility(e.target.value as Utility); setProvider('') }}>
            {utilities.map(u => <option key={u} value={u}>{u}</option>)}
          </select>
          <select aria-label="Redundant provider" value={chosen} onChange={e => setProvider(e.target.value)}>
            {!providers.length && <option value="">No available provider</option>}
            {providers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button className="secondary-action" disabled={!chosen} onClick={() => dispatch({ type: 'mitigate', mitigation: { kind: 'link', edge: makeLink(chosen, selectedId, utility, 'hard', reservedIds) } })}>Add redundant link</button>
          {activeLinks.length > 0 && <div className="remove-link-row">
            <select aria-label="Active redundant link" value={activeLinks.some(m => m.edge.id === removeId) ? removeId : activeLinks[0].edge.id}
              onChange={e => setRemoveId(e.target.value)}>
              {activeLinks.map(m => <option key={m.edge.id} value={m.edge.id}>{city.nodes.find(n => n.id === m.edge.source)?.name} ({m.edge.type})</option>)}
            </select>
            <button className="secondary-action" onClick={() => dispatch({ type: 'mitigate', mitigation: activeLinks.find(m => m.edge.id === removeId) ?? activeLinks[0] })}>Remove</button>
          </div>}

        </div>
      </div>}
    </div>
  </aside>
}
