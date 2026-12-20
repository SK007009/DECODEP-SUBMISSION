import { useEffect, useRef, useState } from 'react'
import { Compass, X } from 'lucide-react'
import { guideSteps, type GuideStep } from '../guideFlow'

interface Rect { left: number; top: number; width: number; height: number }
interface Layout { target: Rect | null; card: Rect; from: [number, number]; to: [number, number] }

function layoutGuide(target: Rect | null, width: number, height: number, screenWidth: number, screenHeight: number): Layout {
  const gap = 20
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
  if (!target) {
    return { target: null, card: { left: clamp((screenWidth - width) / 2, 12, screenWidth - width - 12), top: 122, width, height }, from: [0, 0], to: [0, 0] }
  }
  const right = target.left + target.width
  const bottom = target.top + target.height
  const cx = target.left + target.width / 2, cy = target.top + target.height / 2
  let left: number, top: number
  let from: [number, number], to: [number, number]
  if (target.top > screenHeight * .72 && target.top >= height + gap + 12) {
    left = clamp(cx - width / 2, 12, screenWidth - width - 12)
    top = target.top - height - gap
    from = [clamp(cx, left + 12, left + width - 12), top + height]
    to = [cx, target.top - 4]
  } else if (target.left >= width + gap + 12 && target.width < screenWidth / 2) {
    left = target.left - width - gap
    top = clamp(cy - height / 2, 12, screenHeight - height - 12)
    from = [left + width, clamp(cy, top + 12, top + height - 12)]
    to = [target.left - 4, cy]
  } else if (right + width + gap + 12 <= screenWidth && target.width < screenWidth / 2) {
    left = right + gap
    top = clamp(cy - height / 2, 12, screenHeight - height - 12)
    from = [left, clamp(cy, top + 12, top + height - 12)]
    to = [right + 4, cy]
  } else if (bottom + height + gap + 12 <= screenHeight) {
    left = clamp(cx - width / 2, 12, screenWidth - width - 12)
    top = bottom + gap
    from = [clamp(cx, left + 12, left + width - 12), top]
    to = [cx, bottom + 4]
  } else {
    left = clamp(cx - width / 2, 12, screenWidth - width - 12)
    top = Math.max(12, target.top - height - gap)
    from = [clamp(cx, left + 12, left + width - 12), top + height]
    to = [cx, target.top - 4]
  }
  return { target, card: { left, top, width, height }, from, to }
}

export function JudgeGuide({ step, onClose, onRecover }: { step: GuideStep; onClose: () => void; onRecover: () => void }) {
  const index = guideSteps.findIndex(item => item.id === step)
  const item = guideSteps[index]
  const cardRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  const complete = step === 'done'

  useEffect(() => {
    let frame = 0
    let previous = ''
    let scrolled = false
    const update = () => {
      const element = complete ? null : document.querySelector(`[data-guide="${step}"]`)
      let target: Rect | null = null
      if (element) {
        const rect = element.getBoundingClientRect()
        if (!scrolled && (rect.top < 0 || rect.bottom > innerHeight)) {
          element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          scrolled = true
        }
        if (rect.width && rect.height) target = { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
      }
      const width = Math.min(280, innerWidth - 24)
      const height = cardRef.current?.offsetHeight || 145
      const next = layoutGuide(target, width, height, innerWidth, innerHeight)
      const key = JSON.stringify(next)
      if (key !== previous) {
        previous = key
        setLayout(next)
      }
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [step, complete])

  const target = layout?.target
  return <aside className="judge-spotlight" aria-label="Judge walkthrough" data-step={step}>
    {target && <>
      <div className="judge-target-ring" style={{ left: target.left - 4, top: target.top - 4, width: target.width + 8, height: target.height + 8 }} />
      <svg className="judge-pointer" aria-hidden="true">
        <defs><marker id="judge-arrowhead" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7Z" fill="#f7bf53" /></marker></defs>
        <line x1={layout.from[0]} y1={layout.from[1]} x2={layout.to[0]} y2={layout.to[1]} stroke="#f7bf53" strokeWidth="3" markerEnd="url(#judge-arrowhead)" />
      </svg>
    </>}
    <div ref={cardRef} className="judge-callout" style={{ left: layout?.card.left ?? 12, top: layout?.card.top ?? 112, width: layout?.card.width ?? 280 }}>
      <div className="judge-callout-top"><Compass size={16} /><span>{complete ? 'Judge walkthrough' : `JUDGE GUIDE  ${index + 1} / ${guideSteps.length - 1}`}</span>
        <button aria-label="Disable judge guide" onClick={onClose}><X size={16} /></button>
      </div>
      <h3>{item.title}</h3><p aria-live="polite">{item.message}</p>
      {complete ? <button className="judge-finish" onClick={onClose}>Finish</button> :
        layout && !target && <button className="judge-finish" onClick={onRecover}>Return to map</button>}
    </div>
  </aside>
}
