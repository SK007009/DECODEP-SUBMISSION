import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import outline from '../data/india-outline.json'
import night from '../assets/india-night.webp'
import context from '../assets/india-context.webp'
import off from '../assets/india-off.webp'
import { advancePreview, clampPoint, type PreviewPoint } from '../earthPreview'

export function EarthLanding({ onOpen }: { onOpen: () => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const gradient = useRef<SVGRadialGradientElement>(null)
  const overlay = useRef<SVGGElement>(null)
  const current = useRef<PreviewPoint>({ x: 480, y: 510, strength: 0 })
  const target = useRef<PreviewPoint>({ x: 480, y: 510, strength: 0 })
  const frame = useRef<number | null>(null)
  const lastTime = useRef(0)

  const animate = (time: number) => {
    const elapsed = lastTime.current ? Math.min(50, time - lastTime.current) : 16
    lastTime.current = time
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    current.current = advancePreview(current.current, target.current, reduced ? 1000 : elapsed)
    const { x, y, strength } = current.current
    gradient.current?.setAttribute('cx', String(x))
    gradient.current?.setAttribute('cy', String(y))
    overlay.current?.setAttribute('opacity', String(strength))
    const goal = target.current
    if (Math.abs(x - goal.x) + Math.abs(y - goal.y) + Math.abs(strength - goal.strength) > .02) {
      frame.current = requestAnimationFrame(animate)
    } else {
      frame.current = null
      lastTime.current = 0
    }
  }
  const schedule = () => {
    if (frame.current === null) frame.current = requestAnimationFrame(animate)
  }
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current) }, [])

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = svg.current?.getScreenCTM()
    if (!matrix) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const position = clampPoint(point.x, point.y)
    if (current.current.strength < .02) current.current = { ...position, strength: 0 }
    target.current = { ...position, strength: 1 }
    schedule()
  }
  const fade = () => { target.current = { ...target.current, strength: 0 }; schedule() }
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const offsets: Record<string, [number, number]> = { ArrowLeft: [-35, 0], ArrowRight: [35, 0], ArrowUp: [0, -35], ArrowDown: [0, 35] }
    const offset = offsets[event.key]
    if (offset) {
      event.preventDefault()
      target.current = { ...clampPoint(target.current.x + offset[0], target.current.y + offset[1]), strength: 1 }
      schedule()
    } else if (event.key === 'Escape') fade()
  }

  return <main className="earth-landing">
    <div className="earth-hero">
      <section className="earth-intro">
        <div className="earth-eyebrow"><span /> DIS04 · INFRASTRUCTURE SIMULATION</div>
        <h1>When one network fails, <em>what follows?</em></h1>
        <p>Explore how power, water, telecom and transport disruptions ripple through essential services.</p>
        <button className="earth-cta" onClick={onOpen}>Open city simulator <ArrowRight size={19} /></button>
      </section>
      <div className="earth-map-stage">
        <svg ref={svg} className="earth-map" viewBox="0 0 960 1020" tabIndex={0} role="img"
          aria-label="India at night. Move the pointer or use arrow keys to preview a circular blackout. Escape clears the preview."
          onPointerMove={move} onPointerDown={move} onPointerLeave={fade} onPointerCancel={fade}
          onPointerUp={e => { if (e.pointerType === 'touch') fade() }} onBlur={fade} onKeyDown={onKeyDown}>
          <defs>
            <radialGradient id="earth-edge-fade">
              <stop offset="0" stopColor="white" /><stop offset=".58" stopColor="white" />
              <stop offset=".8" stopColor="white" stopOpacity=".55" /><stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="earth-soft-edge" maskUnits="userSpaceOnUse" x="0" y="0" width="960" height="1020">
              <rect width="960" height="1020" fill="url(#earth-edge-fade)" />
            </mask>
            <clipPath id="india-land">{outline.map((path, i) => <path key={i} d={path} />)}</clipPath>
            <radialGradient ref={gradient} id="blackout-gradient" gradientUnits="userSpaceOnUse" cx="480" cy="510" r="105">
              <stop offset="0" stopColor="white" /><stop offset=".48" stopColor="white" />
              <stop offset=".78" stopColor="white" stopOpacity=".65" /><stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="blackout-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="960" height="1020">
              <rect width="960" height="1020" fill="url(#blackout-gradient)" />
            </mask>
          </defs>
          <g pointerEvents="none">
            <image href={context} width="960" height="1020" mask="url(#earth-soft-edge)" />
            <image href={night} width="960" height="1020" clipPath="url(#india-land)" style={{ mixBlendMode: 'screen' }} />
            <g id="blackout-overlay" ref={overlay} opacity="0" clipPath="url(#india-land)">
              <image href={off} width="960" height="1020" mask="url(#blackout-mask)" />
            </g>
          </g>
          <rect width="960" height="1020" fill="transparent" />
        </svg>
      </div>
    </div>
    <footer className="earth-bottom">
      <span>SIMULATION ONLY — Synthetic data for preparedness modeling. Not for live emergency guidance.</span>
      <span>Imagery · <a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/" target="_blank" rel="noreferrer">NASA Black Marble</a>
        {' · '}<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth · India-view boundaries</a></span>
    </footer>
  </main>
}
