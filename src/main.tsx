import { lazy, StrictMode, Suspense, useEffect, useMemo, useReducer, useState } from 'react'

import { createRoot } from 'react-dom/client'

import { BarChart3, Clock3, Compass, GitBranch, Pause, Play, Settings2, ArrowLeft, X } from 'lucide-react'

import { IsoCityCanvas } from './components/IsoCityCanvas'

import { Inspector, statusLabels, type InspectorTab } from './components/Inspector'

import { CriticalTable } from './components/AnalysisPanels'

import { EditorModal } from './components/EditorModal'

import { JudgeGuide } from './components/JudgeGuide'
import { advanceGuide, type GuideStep } from './guideFlow'

import { type WorkspacePage } from './components/AppHeader'

import { EarthLanding } from './components/EarthLanding'

import { createState, reducer, scenarioOrigins, type Scenario, type AppAction } from './appState'

import { blastRadius, rankCriticality, simulate, totalResidents, type Status, type CityData } from './engine'

import './styles.css'



const ImpactChart = lazy(() => import('./components/ImpactChart'))

const statuses: Status[] = ['operational', 'backup', 'degraded', 'failed']

const scenarioLabels: Record<Scenario, string> = {

  north: 'North Substation Strike', surge: 'Coastal Surge', flood: 'Flash Floods', reset: 'Reset Grid',

}

type View = 'city' | 'impact' | 'critical'



function App() {

  const [page, setPage] = useState<WorkspacePage>(() => window.location.hash === '#simulator' ? 'simulator' : 'earth')

  const [state, dispatch] = useReducer(reducer, undefined, () => createState())

  const [inspectorOpen, setInspectorOpen] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)

  const [guideOpen, setGuideOpen] = useState(false)
  const [guideStep, setGuideStep] = useState<GuideStep>('scenario')
  const [guideEpoch, setGuideEpoch] = useState(0)

  const [view, setView] = useState<View>('city')

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('details')

  const baseline = useMemo(() => simulate(state.city, state.outages, []), [state.city, state.outages])

  const hours = useMemo(() => state.mitigations.length ? simulate(state.city, state.outages, state.mitigations) : baseline,

    [state.city, state.outages, state.mitigations, baseline])

  const snapshot = hours[state.hour]

  const ranking = useMemo(() => rankCriticality(state.city), [state.city])

  const blast = useMemo(() => state.highlightCritical ? blastRadius(state.city, state.selectedId) : undefined,

    [state.city, state.selectedId, state.highlightCritical])

  const mapCity = useMemo(() => ({ ...state.city, edges: [...state.city.edges,

    ...state.mitigations.flatMap(m => m.kind === 'link' ? [m.edge] : [])] }), [state.city, state.mitigations])

  useEffect(() => {

    const syncPage = () => setPage(window.location.hash === '#simulator' ? 'simulator' : 'earth')

    window.addEventListener('hashchange', syncPage)

    return () => window.removeEventListener('hashchange', syncPage)

  }, [])

  const navigate = (destination: WorkspacePage) => {

    setPage(destination)

    window.location.hash = destination === 'simulator' ? 'simulator' : 'earth'

    window.scrollTo(0, 0)

  }

  useEffect(() => {

    if (!state.playing) return

    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 850)

    return () => window.clearInterval(timer)

  }, [state.playing])

  const chooseScenario = (scenario: Scenario) => {

    dispatch({ type: 'scenario', scenario }); setInspectorOpen(false); setView('city'); setInspectorTab('details')
    if (guideOpen) setGuideStep(scenario === 'north' ? 'timeline' : 'scenario')

  }

  const saveCity = (city: CityData, replace: boolean) => {

    dispatch({ type: 'edit', city, replace }); setEditorOpen(false); setView('city'); setInspectorTab('details')

  }

  const completeGuideStep = (step: GuideStep) => {
    if (guideOpen) setGuideStep(current => advanceGuide(current, step))
  }
  const toggleGuide = () => {
    if (guideOpen) { setGuideOpen(false); return }
    setGuideStep('scenario')
    setGuideEpoch(version => version + 1)
    setGuideOpen(true)
    setView('city')
    setInspectorOpen(false)
    setEditorOpen(false)
  }
  useEffect(() => {
    if (!guideOpen || guideStep !== 'timeline' || state.scenario !== 'north' || state.hour < 4) return
    dispatch({ type: 'hour', hour: 4 })
    setGuideStep('inspect')
  }, [guideOpen, guideStep, state.scenario, state.hour])

  const selectInspectorTab = (tab: InspectorTab) => {
    setInspectorTab(tab)
    if (state.selectedId === 'W1') {
      if (tab === 'causes') completeGuideStep('causes')
      if (tab === 'mitigation') completeGuideStep('whatif')
    }
  }
  const dispatchInspector = (action: AppAction) => {
    dispatch(action)
    if (action.type === 'mitigate' && action.mitigation.kind === 'backup' && action.mitigation.nodeId === 'W1' &&
        !state.mitigations.some(m => m.kind === 'backup' && m.nodeId === 'W1')) completeGuideStep('backup')
  }
  const closeInspector = () => {
    setInspectorOpen(false)
    if (guideOpen && ['causes', 'whatif', 'backup'].includes(guideStep)) setGuideStep('inspect')
  }
  const recoverGuide = () => {
    setView('city')
    setEditorOpen(false)
    if (['causes', 'whatif', 'backup'].includes(guideStep)) setGuideStep('inspect')
  }

  if (page === 'earth') return <div className="app-shell earth-page">

    <EarthLanding onOpen={() => navigate('simulator')} />

  </div>

  const issueCount = snapshot.nodes.filter(n => n.status !== 'operational').length

  const total = totalResidents(state.city)

  return <div className="app-shell simplified immersive-simulator">

    <main className={'immersive-workspace ' + (inspectorOpen ? 'inspector-open' : '')}>

      <div className="immersive-map">

        <IsoCityCanvas key={state.preset + state.city.name + guideEpoch} city={mapCity} snapshot={snapshot}

          selectedId={inspectorOpen ? state.selectedId : ''} blast={inspectorOpen ? blast : undefined}

          backupBoostIds={state.mitigations.flatMap(m => m.kind === 'backup' ? [m.nodeId] : [])}

          inspectorOpen={inspectorOpen} flashFlood={state.scenario === 'flood'}
          onNodeClick={id => {

            dispatch({ type: 'select', id })

            setInspectorOpen(true); setInspectorTab('details')
            if (id === 'W1') completeGuideStep('inspect')
            else if (guideOpen && ['causes', 'whatif', 'backup'].includes(guideStep)) setGuideStep('inspect')
          }} />

      </div>

      <div className="immersive-top">

        <button className="glass-panel back-to-earth" onClick={() => navigate('earth')} aria-label="GridFall Earth overview"><ArrowLeft size={16} /> GridFall</button>

          <section className="panel timeline-panel" aria-label="Simulation time controls">

            <div className="timeline-heading"><div className="timeline-title"><Clock3 size={18} /><div><h2>Simulation timeline</h2></div></div>

              <div className="hour-readout"><span>HOUR</span> {String(state.hour).padStart(2, '0')}<small> / 24</small></div></div>

            <div className="timeline-controls" data-guide="timeline">

              <button className="play-button" aria-label={state.playing ? 'Pause simulation' : 'Play simulation'} disabled={!state.outages.length && !state.playing} onClick={() => dispatch({ type: 'play' })}>

                {state.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>

              <div className="range-wrap"><input type="range" min="0" max="24" step="1" value={state.hour} aria-label="Simulation hour"

                style={{ '--progress': (state.hour / 24 * 100) + '%' } as React.CSSProperties}

                onChange={e => dispatch({ type: 'hour', hour: Number(e.target.value) })} />

                <div className="range-labels">{[0,6,12,18,24].map(h => <span key={h}>{String(h).padStart(2, '0')}h</span>)}</div></div>

            </div>

          </section>

      </div>

      <aside className="immersive-sidebar">

        <section className="glass-panel scenario-box">

          <div className="section-kicker">SIMULATION</div>

          <h2>Disaster scenarios</h2>



          <div role="group" aria-label="Scenario" className="scenario-options">

            {(['north','surge','flood','reset'] as const).map(s => <button key={s}

              aria-pressed={state.scenario === s} data-guide={s === 'north' ? 'scenario' : undefined} className={state.scenario === s ? 'active' : ''}

              disabled={scenarioOrigins[s].some(id => !state.city.nodes.some(n => n.id === id))}

              onClick={() => chooseScenario(s)}>{scenarioLabels[s]}</button>)}

            <button aria-pressed={state.scenario === null} className={state.scenario === null ? 'active' : ''}

              onClick={() => { dispatch({ type: 'custom' }); setInspectorOpen(false); setView('city'); if (guideOpen) setGuideStep('scenario') }}>Custom scenario</button>

          </div>

          {state.scenario === 'flood' && <p className="custom-hint">Floodwater disables the lowland pump and transit hub.</p>}
          {state.scenario === null && <p className="custom-hint">Select any building to inspect, fail or restore it.</p>}

        </section>

        <section className="glass-panel impact-box">

          <div className="section-kicker">LIVE IMPACT · HOUR {state.hour}</div>

          <h2>City overview</h2>

          <div className="impact-metrics">

            <div><span>Total shelter residents</span><strong>{total.toLocaleString('en-US')}</strong></div>

            <div><span>Affected residents</span><strong className="affected-number">{snapshot.impactedPopulation.toLocaleString('en-US')}</strong></div>

            <div><span>Facilities affected</span><strong>{issueCount} / {state.city.nodes.length}</strong></div>

          </div>

          <p className="population-note">Residents count once, at their shelter. Affected residents live in shelters with disrupted services.</p>
          <div className="impact-status">

            {statuses.map(status => <span className={'summary-' + status} key={status}><i />{statusLabels[status]} <b>{snapshot.nodes.filter(n => n.status === status).length}</b></span>)}

          </div>

          <div className="impact-origin"><span>Outage origin</span><strong>{state.outages.length ? state.outages.map(o => state.city.nodes.find(n => n.id === o.nodeId)?.name ?? o.nodeId).join(', ') : 'None — grid operational'}</strong></div>

        </section>

        <nav className="glass-panel simulator-tools" aria-label="Simulator views">

          <button data-guide="impact" aria-pressed={view === 'impact'} onClick={() => { setView(view === 'impact' ? 'city' : 'impact'); if (view !== 'impact') completeGuideStep('impact') }}><BarChart3 size={15} /> Cascade impact</button>

          <button aria-pressed={view === 'critical'} onClick={() => setView(view === 'critical' ? 'city' : 'critical')}><GitBranch size={15} /> Critical nodes</button>

          <button onClick={() => setEditorOpen(true)}><Settings2 size={15} /> Edit network</button>

          <button aria-label="Judge guide" aria-pressed={guideOpen} onClick={toggleGuide} disabled={!state.city.nodes.some(n => n.id === 'P1') || !state.city.nodes.some(n => n.id === 'W1')}><Compass size={15} /> Guide {guideOpen ? 'on' : 'off'}</button>

        </nav>

      </aside>
      <div className="header-disclaimer immersive-disclaimer">SIMULATION ONLY · Synthetic data for preparedness modeling. Not for live emergency guidance.</div>

      

      {guideOpen && <JudgeGuide step={guideStep} onClose={() => setGuideOpen(false)} onRecover={recoverGuide} />}

      {view !== 'city' && <section className="glass-panel immersive-analysis">

        <button className="overlay-close" aria-label="Close analysis" onClick={() => setView('city')}><X size={18} /></button>

        {view === 'impact' ? <Suspense fallback={<section className="panel panel-heading">Loading chart…</section>}>

          <ImpactChart hours={hours} hour={state.hour} onHour={hour => dispatch({ type: 'hour', hour })} />

        </Suspense> : <CriticalTable city={state.city} ranking={ranking} selectedId={state.selectedId}

          highlighted={state.highlightCritical} onSelect={id => {

            dispatch({ type: 'critical', id }); setView('city'); setInspectorOpen(true); setInspectorTab('details')
            if (id === 'W1') completeGuideStep('inspect')
            else if (guideOpen && ['causes', 'whatif', 'backup'].includes(guideStep)) setGuideStep('inspect')
          }} />}

      </section>}

      {inspectorOpen && view === 'city' && <div className="glass-panel immersive-inspector">

        <button className="overlay-close" aria-label="Close building details" onClick={closeInspector}><X size={18} /></button>

        <Inspector city={state.city} snapshot={snapshot} baseline={baseline[state.hour]} selectedId={state.selectedId}

          outages={state.outages} mitigations={state.mitigations} dispatch={dispatchInspector} tab={inspectorTab} onTab={selectInspectorTab} />

      </div>}

    </main>

    {editorOpen && <EditorModal city={state.city} onSave={saveCity} onClose={() => setEditorOpen(false)} />}

  </div>

}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

