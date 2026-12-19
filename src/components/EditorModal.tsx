import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Download, Plus, Upload, X } from 'lucide-react'
import { addDependency, addFacility, freeCell, makeLink, parseCity, sectors, suggestLinks, zones,
  type CityData, type InfraNode, type Sector, type Utility, type Zone, utilities } from '../engine'

type Tab = 'node' | 'link' | 'json'
export function EditorModal({ city, onSave, onClose }: {
  city: CityData; onSave: (city: CityData, replace: boolean) => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [tab, setTab] = useState<Tab>('node')
  const [error, setError] = useState('')
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => { if (el?.open) el.close() }
  }, [])
  return <dialog ref={dialog} className="editor-dialog" onCancel={e => { e.preventDefault(); onClose() }} aria-labelledby="editor-title">
    <div className="editor-header"><div><div className="section-kicker">CITY DATA</div><h2 id="editor-title">Network editor</h2></div>
      <button className="icon-button" aria-label="Close editor" onClick={onClose}><X size={19} /></button></div>
    <div className="editor-tabs">{([['node','Add node'],['link','Manage links'],['json','Import / Export']] as const).map(([id, label]) =>
      <button key={id} className={tab === id ? 'active' : ''} aria-pressed={tab === id}
        onClick={() => { setTab(id); setError('') }}>{label}</button>)}</div>
    <div className="editor-content">
      {tab === 'node' && <NodeForm city={city} onSave={onSave} setError={setError} />}
      {tab === 'link' && <LinkForm city={city} onSave={onSave} setError={setError} />}
      {tab === 'json' && <JsonForm city={city} onSave={onSave} setError={setError} />}
      {error && <p className="editor-error" role="alert">{error}</p>}
      <p className="table-note">Saving city edits clears active what-if mitigations.</p>
    </div>
  </dialog>
}
type FormProps = { city: CityData; onSave: (city: CityData, replace: boolean) => void; setError: (s: string) => void }
function message(error: unknown) { return error instanceof Error ? error.message : 'Unable to save city data' }
function NodeForm({ city, onSave, setError }: FormProps) {
  const cells = Array.from({ length: 49 }, (_, i) => ({ gridX: i % 7, gridY: Math.floor(i / 7) }))
    .filter(c => !city.nodes.some(n => n.gridX === c.gridX && n.gridY === c.gridY))
  const [name, setName] = useState('')
  const [sector, setSector] = useState<Sector>('healthcare')
  const [zone, setZone] = useState<Zone>('North')
  const [cellIndex, setCellIndex] = useState(0)
  const [population, setPopulation] = useState(1000)
  const [backup, setBackup] = useState(4)
  const [capacity, setCapacity] = useState(100)
  const [excluded, setExcluded] = useState<string[]>([])
  let number = 1
  while (city.nodes.some(n => n.id === 'F' + number)) number++
  const cell = cells[cellIndex] ?? freeCell(city)
  if (!cell) return <p>All 49 grid cells are occupied.</p>
  const node: InfraNode = { id: 'F' + number, name: name.trim(), sector, zone, ...cell, populationServed: sector === 'shelter' ? population : 0, backupHours: backup, baseCapacity: capacity }
  const suggestions = suggestLinks(city, node)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    try { onSave(addFacility(city, node, suggestions.filter(l => !excluded.includes(l.id))), false) }
    catch (error) { setError(message(error)) }
  }
  return <form className="editor-form" onSubmit={submit}>
    <label>Facility name<input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. North Clinic" /></label>
    <div className="form-row">
      <label>Sector<select value={sector} onChange={e => { setSector(e.target.value as Sector); setExcluded([]) }}>{sectors.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Zone<select value={zone} onChange={e => { setZone(e.target.value as Zone); setExcluded([]) }}>{zones.map(z => <option key={z}>{z}</option>)}</select></label>
    </div>
    <label>Grid cell<select value={cellIndex} onChange={e => { setCellIndex(Number(e.target.value)); setExcluded([]) }}>
      {cells.map((c, i) => <option key={i} value={i}>({c.gridX}, {c.gridY})</option>)}</select></label>
    <div className="form-row">
      {sector === 'shelter' && <label>Shelter residents<input required type="number" min="0" step="1" value={population} onChange={e => setPopulation(Number(e.target.value))} /></label>}
      <label>Backup hours<input required type="number" min="0" step="1" value={backup} onChange={e => setBackup(Number(e.target.value))} /></label>
      <label>Capacity<input required type="number" min="0.01" step="any" value={capacity} onChange={e => setCapacity(Number(e.target.value))} /></label>
    </div>
    <fieldset><legend>Suggested dependencies</legend><p className="table-note">Same-zone providers first, then nearest available providers.</p>
      {suggestions.length ? suggestions.map(link => <label className="check-label" key={link.id}>
        <input type="checkbox" checked={!excluded.includes(link.id)} onChange={e => setExcluded(e.target.checked
          ? excluded.filter(id => id !== link.id) : [...excluded, link.id])} />
        {city.nodes.find(n => n.id === link.source)?.name} · {link.type}
      </label>) : <p className="table-note">No suggested dependencies for this sector.</p>}
    </fieldset>
    <button className="primary-button" type="submit"><Plus size={16} /> Add facility</button>
  </form>
}

function LinkForm({ city, onSave, setError }: FormProps) {
  const providers = city.nodes.filter(n => utilities.includes(n.sector as Utility))
  const [source, setSource] = useState(providers[0]?.id ?? '')
  const [target, setTarget] = useState('')
  const [impact, setImpact] = useState<'hard' | 'partial'>('hard')
  const [confirmDelete, setConfirmDelete] = useState('')
  const targets = city.nodes.filter(n => n.id !== source)
  const chosenTarget = targets.some(n => n.id === target) ? target : targets[0]?.id ?? ''
  const submit = (e: FormEvent) => {
    e.preventDefault()
    try {
      const type = city.nodes.find(n => n.id === source)!.sector as Utility
      onSave(addDependency(city, makeLink(source, chosenTarget, type, impact)), false)
    } catch (error) { setError(message(error)) }
  }
  return <div className="editor-form">
    <form className="editor-form" onSubmit={submit}>
      <label>Provider<select required value={source} onChange={e => setSource(e.target.value)}>
        <option value="" disabled>Select provider</option>{providers.map(n => <option key={n.id} value={n.id}>{n.name} · {n.sector}</option>)}</select></label>
      <label>Dependent facility<select required value={chosenTarget} onChange={e => setTarget(e.target.value)}>
        {!targets.length && <option value="">No target</option>}{targets.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
      <label>Impact<select value={impact} onChange={e => setImpact(e.target.value as 'hard' | 'partial')}><option value="hard">Hard</option><option value="partial">Partial</option></select></label>
      <button className="primary-button" disabled={!source || !chosenTarget}><Plus size={16} /> Add link</button>
    </form>
    <fieldset><legend>Existing links · {city.edges.length}</legend><div className="existing-links">
      {city.edges.map(edge => <div key={edge.id}><span>{edge.source} → {edge.target} <small>{edge.type} · {edge.impact}</small></span>
        <button className="remove-link" onClick={() => {
          if (confirmDelete !== edge.id) { setConfirmDelete(edge.id); return }
          onSave({ ...city, edges: city.edges.filter(e => e.id !== edge.id) }, false)
        }}>{confirmDelete === edge.id ? 'Confirm delete' : 'Delete'}</button>
      </div>)}
    </div></fieldset>
  </div>
}

function JsonForm({ city, onSave, setError }: FormProps) {
  const [json, setJson] = useState(() => JSON.stringify(city, null, 2))
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(city, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'cascade-twin-city.json'; a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="editor-form">
    <label>Load JSON file<input type="file" accept=".json,application/json" onChange={async e => {
      const file = e.target.files?.[0]
      if (!file) return
      if (file.size > 2_000_000) { setError('JSON file exceeds 2 MB'); return }
      try { setJson(await file.text()); setError('') } catch (error) { setError(message(error)) }
    }} /></label>
    <label>City JSON<textarea rows={12} value={json} onChange={e => setJson(e.target.value)} spellCheck={false} /></label>
    <div className="form-row">
      <button className="primary-button" onClick={() => { try { onSave(parseCity(json), true) } catch (error) { setError(message(error)) } }}><Upload size={16} /> Import city</button>
      <button className="secondary-action editor-button" onClick={download}><Download size={16} /> Export current city</button>
    </div>
    <p className="table-note">Import replaces the current city and resets outages and mitigations.</p>
  </div>
}
