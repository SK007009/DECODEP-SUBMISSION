import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import {
  advancePreview, blackoutRadius, clampPoint, globeCenter, globePaths, initialLongitude,
  isLand, particleColors, surfaceAt, type PreviewPoint,
} from '../earthPreview'

export function EarthLanding({ onOpen }: { onOpen: () => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const particlePaths = useRef<Array<SVGPathElement | null>>([])
  const pointer = useRef({ x: globeCenter, y: globeCenter, active: false })
  const current = useRef<PreviewPoint>({ x: globeCenter, y: globeCenter, strength: 0 })
  const longitude = useRef(initialLongitude)
  const hoverTime = useRef(0)

  useEffect(() => {
    let frame = 0
    let last = 0
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const render = (time: number) => {
      const elapsed = last ? time - last : 16
      if (elapsed >= 26 || !last) {
        last = time
        const step = Math.min(elapsed, 50)
        if (!motion.matches) longitude.current = (longitude.current + step * Math.PI * 2 / 46000) % (2 * Math.PI)
        const position = pointer.current
        const surface = position.active ? surfaceAt(position.x, position.y, longitude.current) : null
        const land = surface !== null && isLand(surface.latitude, surface.longitude)
        hoverTime.current = land ? hoverTime.current + step : 0
        const target = { x: position.x, y: position.y, strength: land ? 1 : 0 }
        current.current = advancePreview(current.current, target, motion.matches ? 1000 : step)
        const radius = blackoutRadius(motion.matches ? 3000 : hoverTime.current)
        const paths = globePaths(longitude.current, current.current, radius)
        paths.forEach((path, i) => particlePaths.current[i]?.setAttribute('d', path))
        svg.current?.setAttribute('data-blackout-strength', current.current.strength.toFixed(3))
        svg.current?.setAttribute('data-blackout-radius', radius.toFixed(2))
        svg.current?.setAttribute('data-rotation', longitude.current.toFixed(5))
      }
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [])

  const place = (x: number, y: number) => {
    const position = clampPoint(x, y)
    if (!pointer.current.active || Math.hypot(position.x - pointer.current.x, position.y - pointer.current.y) > 28) {
      hoverTime.current = 0
      if (current.current.strength < .03) current.current = { ...position, strength: 0 }
    }
    pointer.current = { ...position, active: true }
  }

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = svg.current?.getScreenCTM()
    if (!matrix) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    place(point.x, point.y)
  }
  const fade = () => { pointer.current = { ...pointer.current, active: false } }
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const offsets: Record<string, [number, number]> = { ArrowLeft: [-35, 0], ArrowRight: [35, 0], ArrowUp: [0, -35], ArrowDown: [0, 35] }
    const offset = offsets[event.key]
    if (offset) {
      event.preventDefault()
      place(pointer.current.x + offset[0], pointer.current.y + offset[1])
    } else if (event.key === 'Escape') fade()
  }

  return <main className="earth-landing">
    <div className="earth-hero">
      <section className="earth-intro">
        <div className="earth-eyebrow">GridFall / DIS04 / INFRASTRUCTURE SIMULATION</div>
        <h1>When one network fails, <em>what follows?</em></h1>
        <p>Explore how power, water, telecom and transport disruptions ripple through essential services.</p>
        <button className="earth-cta" onClick={onOpen}>Get started <ArrowRight size={19} /></button>
      </section>
      <div className="earth-map-stage">
        <svg ref={svg} className="earth-map particle-globe" viewBox="0 0 680 680" tabIndex={0} role="img"
          aria-label="Rotating particle globe. Hover over land or use arrow keys to preview a shrinking circular blackout. Escape clears the preview."
          onPointerMove={move} onPointerDown={move} onPointerLeave={fade} onPointerCancel={fade}
          onPointerUp={e => { if (e.pointerType === 'touch') fade() }} onBlur={fade} onKeyDown={onKeyDown}>
          <defs>
            <radialGradient id="globe-halo">
              <stop offset=".64" stopColor="#0b192b" stopOpacity="0" />
              <stop offset=".83" stopColor="#193954" stopOpacity=".42" />
              <stop offset="1" stopColor="#193954" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="globe-body" cx=".55" cy=".30" r=".78">
              <stop stopColor="#0d1c29" />
              <stop offset=".72" stopColor="#070e18" />
              <stop offset="1" stopColor="#04090e" />
            </radialGradient>
          </defs>
          <circle cx="340" cy="340" r="338" fill="url(#globe-halo)" />
          <circle cx="340" cy="340" r="280" fill="url(#globe-body)" stroke="#264358" strokeOpacity=".36" strokeWidth=".7" />
          <g pointerEvents="none">
            {particleColors.map((color, i) => <path key={color} ref={path => { particlePaths.current[i] = path }} fill={color} />)}
          </g>
        </svg>
      </div>
    </div>
    <footer className="earth-bottom">
      <span>SIMULATION ONLY — Synthetic data for preparedness modeling. Not for live emergency guidance.</span>
      <span>Land outlines · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a></span>
    </footer>
  </main>
}
