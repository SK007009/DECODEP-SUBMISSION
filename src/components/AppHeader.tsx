import { Layers3, ShieldAlert } from 'lucide-react'

export type WorkspacePage = 'earth' | 'simulator'
export function AppHeader({ page, onNavigate }: { page: WorkspacePage; onNavigate: (page: WorkspacePage) => void }) {
  return <header className="topbar">
    <button className="brand" onClick={() => onNavigate('earth')} aria-label="CascadeTwin Earth overview">
      <span className="brand-mark"><Layers3 size={21} /></span>
      <span>Cascade<span className="brand-accent">Twin</span></span>
    </button>
    <nav className="page-nav" aria-label="Main navigation">
      <button className={page === 'earth' ? 'active' : ''} aria-current={page === 'earth' ? 'page' : undefined} onClick={() => onNavigate('earth')}>Earth overview</button>
      <button className={page === 'simulator' ? 'active' : ''} aria-current={page === 'simulator' ? 'page' : undefined} onClick={() => onNavigate('simulator')}>City simulator</button>
    </nav>
    <div className="header-disclaimer"><ShieldAlert size={14} /> SIMULATION ONLY — Synthetic data for preparedness modeling. Not for live emergency guidance.</div>
  </header>
}
