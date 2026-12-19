import { useState } from 'react'
import { ArrowRight, Check, Compass, X } from 'lucide-react'

const storageKey = 'cascade-twin-judge-guide-v1'
const steps = [
  { title: 'Run a scenario', description: 'Load the Coastal preset and trigger the North strike.', action: 'Load North strike' },
  { title: 'Trace the cascade', description: 'Inspect North Water Plant and follow its cause chain.', action: 'Inspect water plant' },
  { title: 'Test a mitigation', description: 'Keep the water plant online with 12 hours of backup.', action: 'Deploy backup' },
]
export function JudgeGuide({ onStep }: { onStep: (step: number) => void }) {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(storageKey) === 'done' } catch { return false }
  })
  const [step, setStep] = useState(0)
  const [completed, setCompleted] = useState(false)
  const dismiss = () => {
    setDismissed(true)
    try { localStorage.setItem(storageKey, 'done') } catch { /* Storage may be unavailable. */ }
  }
  if (dismissed) return <button className="guide-reopen" onClick={() => { setDismissed(false); setStep(0); setCompleted(false) }}>
    <Compass size={14} /> Show demo guide
  </button>
  return <section className="judge-guide" aria-label="Three-step judge demo">
    <div className="guide-intro"><Compass size={19} /><div><strong>Judge walkthrough</strong><small>3 steps · 60 seconds</small></div></div>
    <div className="guide-steps">
      {steps.map((s, i) => <button key={s.title} className={i === step && !completed ? 'current' : ''}
        aria-current={i === step && !completed ? 'step' : undefined} onClick={() => { setStep(i); setCompleted(false) }}>
        <span>{completed ? <Check size={12} /> : i + 1}</span>{s.title}
      </button>)}
    </div>
    <div className="guide-action">
      <p aria-live="polite">{completed ? 'Walkthrough complete. Explore the network freely.' : steps[step].description}</p>
      <button onClick={() => {
        if (completed) { dismiss(); return }
        onStep(step)
        if (step === 2) setCompleted(true)
        else setStep(step + 1)
      }}>{completed ? 'Finish' : steps[step].action} <ArrowRight size={14} /></button>
    </div>
    <button className="guide-close" aria-label="Dismiss judge walkthrough" onClick={dismiss}><X size={16} /></button>
  </section>
}
