import { useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { project, supplierFocus, type CityData, type HourSnapshot, type InfraNode, type NodeSnapshot, type Sector, type Utility } from '../engine'
import terrain from '../assets/city-terrain.webp'
import { clampMapPan, mapProject, mapViewport, terrainBounds } from './cityLayout'
import { MountainRange } from './MountainRange'

const colors: Record<Utility, string> = {
  power: '#f5b94c', water: '#37c9ed', telecom: '#b391ff', transport: '#42d6a0',
}
const palettes: Record<Sector, [string, string, string]> = {
  power: ['#f5c66c', '#a76c28', '#68451f'],
  water: ['#71dcf0', '#298ba7', '#19566d'],
  telecom: ['#c3a7ff', '#7658b6', '#473774'],
  transport: ['#69dcb0', '#288a72', '#19574c'],
  healthcare: ['#e2edf5', '#7894ab', '#445d74'],
  shelter: ['#aed58a', '#638e4f', '#355331'],
}
type Palette = [string, string, string]
function point(x: number, y: number, z = 0): string {
  const p = project(x, y)
  return p.x + ',' + (p.y - z)
}
function Block({ x = 0, y = 0, w = 0.32, d = 0.32, h, z = 0, palette }: {
  x?: number; y?: number; w?: number; d?: number; h: number; z?: number; palette: Palette
}) {
  const a = [x - w, y - d], b = [x + w, y - d], c = [x + w, y + d], e = [x - w, y + d]
  const at = (p: number[], height: number) => point(p[0], p[1], height)
  return <g stroke="#101d2c" strokeWidth=".8" strokeLinejoin="round">
    <polygon points={[at(e,z+h),at(c,z+h),at(c,z),at(e,z)].join(' ')} fill={palette[1]} />
    <polygon points={[at(b,z+h),at(c,z+h),at(c,z),at(b,z)].join(' ')} fill={palette[2]} />
    <polygon points={[at(a,z+h),at(b,z+h),at(c,z+h),at(e,z+h)].join(' ')} fill={palette[0]} />
  </g>
}
function SectorBuilding({ sector }: { sector: Sector }) {
  const p = palettes[sector]
  switch (sector) {
    case 'power': return <g stroke={p[2]} strokeWidth=".85" strokeLinejoin="round">
      <ellipse cx="-9" cy="-3" rx="12" ry="5" fill={p[2]} />
      <path d="M-21-4 Q-14-22 -17-34 L-2-34 Q-5-21 3-4 Q-9 2-21-4Z" fill={p[1]} />
      <ellipse cx="-9.5" cy="-34" rx="7.5" ry="3.2" fill={p[0]} />
      <ellipse cx="-9.5" cy="-34" rx="5" ry="1.9" fill={p[2]} />
      <path d="M15-9 L14-29 Q16-30 18-29 L20-9Z" fill={p[1]} />
      <Block x={0.13} y={-0.16} w={0.19} d={0.18} h={15} palette={p} />
      <path d="M6-11l3 1m2 1 3 1m2 1 3 1M6-6l3 1m2 1 3 1" stroke={p[0]} strokeWidth="1.7" />
    </g>
    case 'water': return <g stroke={p[2]} strokeWidth=".8" strokeLinejoin="round">
      <path d="M-2-13v6c0 7 27 7 27 0v-6" fill={p[1]} />
      <ellipse cx="11.5" cy="-13" rx="13.5" ry="6.5" fill={p[0]} />
      <ellipse cx="11.5" cy="-13" rx="10.5" ry="4.7" fill={p[2]} />
      <path d="M2-13l16 0" stroke={p[0]} strokeWidth="2" />
      <Block x={-0.12} y={0.21} w={0.23} d={0.14} h={11} palette={p} />
      <path d="M-24-12L-13-22 3-14-7-9Z" fill={p[0]} />
      <path d="M-20-13l9-6m-4 8 9-6" stroke={p[2]} strokeWidth="1.7" />
      <path d="M-20-8l4 2m2 1 4 2" stroke={p[0]} strokeWidth="1.8" />
    </g>
    case 'telecom': return <g fill="none" stroke={p[0]} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-10 1L-2-33 8 1M-10 1L-1 5 8 1M-1 5L1-33M-7-8L5-8M-5-17L3-17M-3-25L2-25M-10 1L5-8-5-17 3-25M8 1L-7-8 3-17-3-25" stroke={p[1]} />
      <path d="M-9-35q-5 6 0 13M9-35q5 6 0 13M-14-39q-9 11 0 21M14-39q9 11 0 21" />
      <circle cy="-32" r="3.7" fill={p[0]} stroke={p[2]} />
    </g>
    case 'transport': return <g stroke={p[2]} strokeWidth=".9" strokeLinejoin="round">
      <ellipse cx="0" cy="2" rx="23" ry="5" fill={p[2]} opacity=".6" />
      <path d="M-23-27Q-11-30 7-21L17-15 17 1 5 6-23-16Z" fill={p[1]} />
      <path d="M-23-27Q-7-32 10-21L20-14 6-9-23-21Z" fill={p[0]} />
      <path d="M-18-20l7 5v6l-7-5zM-8-13l7 5v6l-7-5z" fill={p[2]} />
      <path d="M4-20Q12-22 19-16Q23-12 23-5L23 1Q23 5 17 6L8 7Q3 7 2 2L2-12Q2-18 4-20Z" fill={p[0]} />
      <path d="M5-16Q12-18 19-13L20-6 5-6Z" fill={p[2]} />
      <path d="M11-16v10" stroke={p[0]} />
      <circle cx="7" cy="-2" r="1.3" fill={p[1]} /><circle cx="18" cy="-2" r="1.3" fill={p[1]} />
      <path d="M8 7v2M17 6v2" stroke={p[2]} strokeWidth="2" />
    </g>
    case 'healthcare': return <>
      <Block h={24} palette={p} />
      <path d="M-12-19l8 4m-8 1 8 4m-8 1 8 4M7-15l6-3m-6 7 6-3" stroke="#d2e9f6" strokeWidth="2" />
      <path d="M-3-31h6v4h4v5H3v4h-6v-4h-4v-5h4z" fill="#e65e65" stroke="#903b46" strokeWidth=".8" />
    </>
    case 'shelter': return <g stroke={p[2]} strokeWidth=".9" strokeLinejoin="round">
      <path d="M-20-14 L0-4 0 10 -20 0Z" fill={p[0]} />
      <path d="M0-4 L19-14 19 0 0 10Z" fill={p[1]} />
      <path d="M-24-14 L-8-29 6-34 23-15 1-3Z" fill={p[1]} />
      <path d="M-24-14 L-8-29 1-3Z" fill={p[0]} />
      <path d="M-8-29 L6-34 23-15 1-3Z" fill={p[2]} />
      <path d="M-16-8 L-9-4 -9 1 -16-3Z" fill={p[2]} />
      <path d="M-7-2 L-2 1 -2 9 -7 6Z" fill={p[2]} />
      <path d="M6-3 L13-7 13-2 6 2Z" fill={p[0]} />
      <path d="M12-26 L15-28 18-26 18-20 15-18 12-21Z" fill={p[1]} />
    </g>
  }
}
function Building({ node, state, selected, highlighted, dimmed, backupBoosted, focusColor, warningColor, onSelect }: {
  node: InfraNode; state: NodeSnapshot; selected: boolean; highlighted: boolean; dimmed: boolean; backupBoosted: boolean
  focusColor?: string; warningColor?: string; onSelect: () => void
}) {
  const p = mapProject(node.gridX, node.gridY)
  const keyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect() }
  }
  return <g transform={`translate(${p.x} ${p.y})`} className={`city-building status-${state.status}`} data-guide={node.id === 'W1' ? 'inspect' : undefined} opacity={dimmed ? .24 : 1}
    role="button" tabIndex={0} aria-label={`${node.name}, ${state.status}${state.wave ? ', wave ' + state.wave : ''}`}
    aria-pressed={selected} onClick={onSelect} onKeyDown={keyDown}>
    <title>{node.name} · {state.status}</title>
    <path className="building-hit" d="M-20 0L0-11 20 0 0 11z"
      fill={selected ? '#50d7d8' : '#142d3a'} fillOpacity={selected ? '.25' : '.75'}
      stroke={selected ? '#62e5df' : '#426074'} strokeWidth={selected ? 2 : 1} />
    {selected && <path d="M-25 0L0-14 25 0 0 14z" fill="none" stroke="#55e2dd" strokeWidth="1" opacity=".7" />}
    {highlighted && !selected && <path d="M-25 0L0-14 25 0 0 14z" fill="#b391ff" fillOpacity=".18" stroke="#c6adff" strokeWidth="1.8" />}
    <ellipse cy="2" rx="17" ry="6" fill="#07111d" opacity=".5" />
    <g className="building-art" style={focusColor ? { filter: `drop-shadow(0 0 5px ${focusColor})` } : undefined}><SectorBuilding sector={node.sector} /></g>
    {state.status === 'backup' && <g transform="translate(-17 -44)">
      <rect width="34" height="6" rx="2" fill="#47351c" stroke="#f5b94c" />
      <rect x="1" y="1" width={32 * Math.min(1, state.backupRemaining / Math.max(1, node.backupHours + (backupBoosted ? 12 : 0)))} height="4" rx="1" fill="#f5b94c" />
    </g>}
    {state.status === 'failed' && !warningColor && <g transform="translate(15 -32)">
      <circle r="4" fill="#a93443" stroke="#ff7b85" />
      <path d="M0-2v2.5M0 2v.5" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
    </g>}
    {warningColor && <g className="supplier-warning" transform="translate(18 -32)" aria-label="Supplier disruption">
      <circle r="6" fill={warningColor} stroke="#10202d" strokeWidth="1.5" />
      <path d="M0-3v3.5M0 2v.7" stroke="#10202d" strokeWidth="1.8" strokeLinecap="round" />
    </g>}
  </g>
}

// Keep all text in one reserved label row per facility. Status badges share
// that row so countdowns never collide with the label of a rear building.
function MapLabel({ node, state, selected, dimmed, onSelect }: {
  node: InfraNode; state: NodeSnapshot; selected: boolean; dimmed: boolean; onSelect: () => void
}) {
  const p = mapProject(node.gridX, node.gridY)
  const id = node.id.length > 5 ? node.id.slice(0, 4) + '…' : node.id
  const badge = state.status === 'failed' ? (state.wave ? 'W' + state.wave : '!') :
    state.status === 'backup' ? state.backupRemaining + 'h' : ''
  const idWidth = Math.max(24, id.length * 6 + 8)
  const badgeWidth = badge ? Math.max(16, badge.length * 6 + 8) : 0
  const width = idWidth + badgeWidth
  return <g className="map-label" opacity={dimmed ? .3 : 1} transform={`translate(${p.x - width / 2} ${p.y + 7})`} onClick={onSelect} style={{ cursor: 'pointer' }}>
    <rect width={idWidth} height="13" rx="4" fill={selected ? '#d1f0e9' : '#f7fbfa'} fillOpacity=".86" stroke={selected ? '#449e91' : '#a0b5b5'} strokeWidth=".8" />
    <text x={idWidth / 2} y="9.5" textAnchor="middle" fill={selected ? '#1a5a51' : '#26383b'} fontSize="9" fontWeight="600">{id}</text>
    {badge && <g transform={`translate(${idWidth} 0)`}>
      <rect width={badgeWidth} height="13" rx="3" fill={state.status === 'failed' ? '#a93443' : '#694a20'} />
      <text x={badgeWidth / 2} y="9.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">{badge}</text>
    </g>}
  </g>
}

export function IsoCityCanvas({ city, snapshot, selectedId, onNodeClick, blast, backupBoostIds = [], inspectorOpen = false, flashFlood = false }: {
  city: CityData; snapshot: HourSnapshot; selectedId: string; onNodeClick: (id: string) => void
  blast?: { nodeIds: string[]; edgeIds: string[] }
  backupBoostIds?: string[]
  inspectorOpen?: boolean
  flashFlood?: boolean
}) {
  const [layer, setLayer] = useState<'all' | Utility>('all')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const svgRef = useRef<SVGSVGElement>(null)
  const bounds = terrainBounds(city.nodes.map(n => mapProject(n.gridX, n.gridY)))
  const fit = inspectorOpen ? .76 : 1
  const offset = inspectorOpen ? 63 : 100
  const constrain = (position: { x: number; y: number }, level = zoom) => {
    const rect = svgRef.current?.getBoundingClientRect()
    const viewport = mapViewport(rect?.width || 960, rect?.height || 520)
    const scale = level * fit
    return clampMapPan(position, viewport, bounds, scale, offset - 100 * scale)
  }

  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const startDrag = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button === 0 && (e.target as Element).closest('.city-building, .map-label')) return
    if (e.button > 2) return
    e.preventDefault()
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    drag.current = { x: point.x, y: point.y, startX: constrain(pan).x, startY: constrain(pan).y }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const moveDrag = (e: PointerEvent<SVGSVGElement>) => {
    const start = drag.current
    const matrix = e.currentTarget.getScreenCTM()
    if (!start || !matrix) return
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    setPan(constrain({ x: start.startX + point.x - start.x, y: start.startY + point.y - start.y }))
  }
  const endDrag = () => { drag.current = null; setDragging(false) }
  const changeZoom = (delta: number) => {
    const next = Math.max(1, Math.min(2.5, zoom + delta))
    setPan(prev => constrain(delta < 0 && next === 1 ? { x: 0, y: 0 } : prev, next))
    setZoom(next)
  }
  const wheelZoom = (e: WheelEvent<SVGSVGElement>) => changeZoom(e.deltaY > 0 ? -.12 : .12)

  const [focusEnabled, setFocusEnabled] = useState(true)
  const [networksVisible, setNetworksVisible] = useState(true)
  const states = new Map(snapshot.nodes.map(n => [n.nodeId, n]))
  const nodes = new Map(city.nodes.map(n => [n.id, n]))
  const layers: ('all' | Utility)[] = ['all','power','water','telecom','transport']
  const focus = focusEnabled && !blast ? supplierFocus(city, snapshot, selectedId) : undefined
  const focusColor = focus ? colors[focus.utility] : undefined
  const edgesById = new Map(city.edges.map(edge => [edge.id, edge]))
  const warningFor = (id: string) => {
    if (focus?.impactedIds.includes(id)) return focusColor
    const cause = states.get(id)?.causeEdgeIds.map(edgeId => edgesById.get(edgeId)).find(edge => edge !== undefined)
    return cause ? colors[cause.type] : undefined
  }
  const select = (id: string) => {
    if (focusEnabled) setLayer('all')
    onNodeClick(id)
  }
  return <section className="panel city-panel" aria-label="Isometric city view">
    <div className="map-toolbar" aria-label="Map controls">
      <select className="layer-select" aria-label="Utility layer" value={layer} onChange={e => setLayer(e.target.value as 'all' | Utility)}>
        {layers.map(item => <option key={item} value={item}>{item === 'all' ? 'All utilities' : item[0].toUpperCase() + item.slice(1)}</option>)}
      </select>
      <button className={'focus-toggle ' + (focusEnabled ? 'active' : '')} aria-pressed={focusEnabled}
        onClick={() => setFocusEnabled(v => !v)}>{focusEnabled ? 'Supplier focus on' : 'Full network'}</button>
      <button className={'focus-toggle ' + (networksVisible ? 'active' : '')} aria-pressed={networksVisible}
        onClick={() => setNetworksVisible(v => !v)}>{networksVisible ? 'Hide networks' : 'Show networks'}</button>
    </div>
    <div className="map-stage">
      <svg ref={svgRef} className={'city-svg' + (dragging ? ' dragging' : '')} viewBox="-390 -130 960 520" preserveAspectRatio="xMidYMid slice" aria-label="Interactive isometric infrastructure map" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onWheel={wheelZoom} onContextMenu={e => e.preventDefault()}>
        <defs>
          <radialGradient id="map-glow"><stop stopColor="#18394a" stopOpacity=".48" /><stop offset="1" stopColor="#0b1725" stopOpacity="0" /></radialGradient>
          <filter id="backup-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.5" /></filter>
          <pattern id="land-texture" width="500" height="450" patternUnits="userSpaceOnUse">
            <image href={terrain} width="500" height="450" preserveAspectRatio="xMidYMid slice" />
          </pattern>
          <pattern id="water-ripples" width="36" height="18" patternUnits="userSpaceOnUse">
            <path d="M0 7 Q9 4 18 7 T36 7 M8 15 Q17 12 26 15" stroke="#6b9ca5" opacity=".14" strokeWidth=".65" fill="none" />
          </pattern>
        </defs>
        <g className="map-world" transform={`translate(${constrain(pan).x} ${constrain(pan).y}) translate(0 ${inspectorOpen ? 63 : 100}) scale(${zoom * (inspectorOpen ? .76 : 1)}) translate(0 -100)`}>
          <rect x="-3000" y="-3000" width="6000" height="6000" fill="url(#land-texture)" />
          <path d="M-3000-3000H-260V-220Q-245-150-289-88T-270 25Q-305 74-283 107T-290 195Q-260 260-250 310T-275 460V3000H-3000Z" fill="#234b58" stroke="#92aaa2" strokeWidth="3" />
          <path d="M-3000-3000H-260V-220Q-245-150-289-88T-270 25Q-305 74-283 107T-290 195Q-260 260-250 310T-275 460V3000H-3000Z" fill="url(#water-ripples)" />
          <MountainRange bounds={bounds} />
          {flashFlood && <g className="flash-flood-zone" aria-label="Simulated flash flood extent" pointerEvents="none">
            <path d="M-210 91 Q-138 92 -95 123 T12 117 Q62 162 4 202 T-47 259 Q-105 301 -160 262 T-236 210 Q-260 150 -210 91Z" fill="#3c99bd" opacity=".36" stroke="#79c9e9" strokeWidth="2" strokeDasharray="7 5" />
            <path d="M-210 91 Q-138 92 -95 123 T12 117 Q62 162 4 202 T-47 259 Q-105 301 -160 262 T-236 210 Q-260 150 -210 91Z" fill="url(#water-ripples)" opacity=".65" />
          </g>}
          {networksVisible && city.edges.filter(e => (layer === 'all' || e.type === layer) && (!focus || focus.edgeIds.includes(e.id))).map(edge => {
            const a = nodes.get(edge.source)!, b = nodes.get(edge.target)!
            const from = mapProject(a.gridX,a.gridY), to = mapProject(b.gridX,b.gridY)
            const source = states.get(a.id)!.status, target = states.get(b.id)!.status
            const cut = source === 'failed' || target === 'failed'
            const dim = source !== 'operational' || target !== 'operational'
            const stopped = cut || !!focus?.failed
            const color = stopped ? '#b0bbba' : colors[edge.type]
            const d = `M${from.x} ${from.y} Q${(from.x+to.x)/2} ${(from.y+to.y)/2 - 12} ${to.x} ${to.y}`
            const muted = (blast && !blast.edgeIds.includes(edge.id)) || (focus && !focus.edgeIds.includes(edge.id))
            return <g key={edge.id} className="utility-edge" data-source={edge.source} data-status={stopped ? 'down' : 'live'} fill="none" pointerEvents="none" opacity={muted ? .1 : stopped ? .28 : 1}>
              <path d={d} stroke={color} strokeWidth={stopped ? 2 : 3.5} opacity=".23" strokeLinecap="round" />
              <path d={d} stroke={color} strokeWidth="1.5" opacity={dim && !stopped ? .72 : .88} strokeLinecap="round" />
              {!stopped && !muted && <circle className="supply-dot" r="1.8" fill="#fff">
                <animateMotion dur="2.4s" repeatCount="indefinite" path={d} />
              </circle>}
            </g>
          })}
          {[...city.nodes].sort((a,b) => mapProject(a.gridX, a.gridY).y - mapProject(b.gridX, b.gridY).y).map(node =>
            <Building key={node.id} node={node} state={states.get(node.id)!} selected={node.id === selectedId}
              highlighted={!!blast?.nodeIds.includes(node.id)} dimmed={blast ? !blast.nodeIds.includes(node.id) : !!focus && !focus.nodeIds.includes(node.id)}
              focusColor={focus?.nodeIds.includes(node.id) ? focusColor : undefined}
              warningColor={warningFor(node.id)}
              backupBoosted={backupBoostIds.includes(node.id)}
              onSelect={() => select(node.id)} />)}
          {city.nodes.map(node => <MapLabel key={node.id} node={node} state={states.get(node.id)!}
            selected={node.id === selectedId} dimmed={blast ? !blast.nodeIds.includes(node.id) : !!focus && !focus.nodeIds.includes(node.id)}
            onSelect={() => select(node.id)} />)}
        </g>
      </svg>
      <div className="zoom-controls">
        <button aria-label="Zoom in" disabled={zoom >= 2.5} onClick={() => changeZoom(.2)}><Plus size={16} /></button>
        <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => changeZoom(-.2)}><Minus size={16} /></button>
        <button aria-label="Reset zoom" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}><RotateCcw size={15} /></button>
      </div>
      <div className="map-scale">Drag to pan / Scroll to zoom</div>
    </div>
    <div className="map-legend">
      {(['power','water','telecom','transport'] as Utility[]).map(type =>
        <span key={type}><i style={{ background: colors[type] }} />{type[0].toUpperCase() + type.slice(1)}</span>)}
      <span className="legend-hint">{blast ? 'Critical blast radius · hour 12' : focus
        ? focus.failed ? 'Supply stopped · ! marks affected facilities' : 'Following selected supplier'
        : 'Select a supplier to trace its network'}</span>
    </div>
  </section>
}
