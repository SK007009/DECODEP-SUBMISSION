import type { MapBounds } from './cityLayout'

/** An irregular, layered eastern mountain ridge in world coordinates. */
export function MountainRange({ bounds }: { bounds: MapBounds }) {
  const base = bounds.right - 312
  const count = Math.ceil((bounds.bottom - bounds.top) / 90) + 3
  const peaks = Array.from({ length: count }, (_, i) => ({
    y: bounds.top - 55 + i * 90,
    x: base + 80 + Math.sin(i * 2.4) * 24,
    height: 85 + (i % 3) * 22,
  }))
  return <g className="mountain-range" aria-hidden="true" pointerEvents="none">
    <defs>
      <linearGradient id="mountain-slope" x1="0" y1=".2" x2="1" y2=".8">
        <stop stopColor="#75816a" /><stop offset=".65" stopColor="#526157" /><stop offset="1" stopColor="#293b3b" />
      </linearGradient>
      <linearGradient id="mountain-shadow" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#42554e" /><stop offset="1" stopColor="#263737" />
      </linearGradient>
    </defs>
    <path d={`M${base + 74},${bounds.top - 150} Q${base - 35},${bounds.top + 30} ${base + 10},${bounds.top + 140} ${base - 48},${bounds.top + 285} ${base + 5},${bounds.top + 400} Q${base - 35},${bounds.bottom - 30} ${base + 45},${bounds.bottom + 150} H${bounds.right + 130} V${bounds.top - 150}Z`} fill="#48594c" opacity=".86" />
    {peaks.map(({ x, y, height }, i) => <g key={i}>
      <path d={`M${x-88},${y+70} L${x-42},${y+15} ${x},${y-height} ${x+48},${y-31} ${x+102},${y+54} ${x+28},${y+96}Z`} fill="url(#mountain-slope)" stroke="#34473e" strokeWidth="1.1" />
      <path d={`M${x},${y-height} L${x+48},${y-31} ${x+102},${y+54} ${x+28},${y+96} ${x+12},${y-2}Z`} fill="url(#mountain-shadow)" />
      <path d={`M${x},${y-height} L${x-42},${y+15} ${x-19},${y-5} ${x-11},${y+15} ${x+12},${y-2}Z`} fill="#a8ad90" opacity=".65" />
      <path d={`M${x-71},${y+61} L${x-37},${y+30} ${x-25},${y+44} ${x-5},${y+3} M${x+30},${y+78} L${x+44},${y+41} ${x+78},${y+49}`} fill="none" stroke="#253d36" strokeWidth="1.3" opacity=".5" />
    </g>)}
    {Array.from({ length: count + 1 }, (_, i) => {
      const x = base + 11 + Math.sin(i * 1.7) * 10
      const y = bounds.top + 15 + i * 85
      const h = 38 + i % 3 * 12
      return <g key={'foothill-' + i}>
        <path d={`M${x-29},${y+20} L${x-13},${y-6} ${x},${y-h} ${x+22},${y-13} ${x+45},${y+19} ${x+10},${y+33}Z`} fill="#73826d" stroke="#31463d" strokeWidth=".8" />
        <path d={`M${x},${y-h} L${x+22},${y-13} ${x+45},${y+19} ${x+10},${y+33} ${x+4},${y-3}Z`} fill="#43554e" />
        <path d={`M${x},${y-h} L${x-10},${y-12} ${x+3},${y-17} ${x+8},${y-9} ${x+15},${y-20}Z`} fill="#afb7a0" opacity=".8" />
        <path d={`M${x-22},${y+15} L${x-5},${y-10} ${x+4},${y-3}`} fill="none" stroke="#526a54" strokeWidth="1" />
      </g>
    })}
  </g>
}
