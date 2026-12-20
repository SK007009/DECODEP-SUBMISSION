import { coastalCyclone, metroFlood, type CityData, type Outage, type Mitigation } from './engine'

export type Preset = 'coastal' | 'metro'
export type Scenario = 'north' | 'surge' | 'flood' | 'reset'
export const scenarioOrigins: Record<Scenario, readonly string[]> = { north: ['P1'], surge: ['P3', 'W3'], flood: ['W2', 'R2'], reset: [] }
export interface AppState {
  preset: Preset; city: CityData; outages: Outage[]; hour: number
  playing: boolean; selectedId: string; scenario: Scenario | null
  mitigations: Mitigation[]; highlightCritical: boolean
}
export type AppAction =
  | { type: 'preset'; preset: Preset }
  | { type: 'scenario'; scenario: Scenario }
  | { type: 'custom' }
  | { type: 'select'; id: string }
  | { type: 'outage'; id: string; status: Outage['status'] }
  | { type: 'restore'; id: string }
  | { type: 'critical'; id: string }
  | { type: 'mitigate'; mitigation: Mitigation }
  | { type: 'edit'; city: CityData; replace: boolean }
  | { type: 'hour'; hour: number }
  | { type: 'play' } | { type: 'tick' }

export function createState(preset: Preset = 'coastal'): AppState {
  const city = preset === 'coastal' ? coastalCyclone() : metroFlood()
  return { preset, city, outages: [], hour: 0, playing: false, selectedId: 'P1', scenario: 'reset', mitigations: [], highlightCritical: false }
}
export function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'preset': return createState(action.preset)
    case 'scenario': {
      const ids = scenarioOrigins[action.scenario]
      if (ids.some(id => !state.city.nodes.some(n => n.id === id))) return state
      return { ...state, outages: ids.map(nodeId => ({ nodeId, status: 'failed' })),
        hour: 0, playing: false, scenario: action.scenario, selectedId: ids[0] ?? state.city.nodes[0].id,
        mitigations: [], highlightCritical: false }
    }
    case 'custom': return { ...reducer(state, { type: 'scenario', scenario: 'reset' }), scenario: null }
    case 'select': return state.city.nodes.some(n => n.id === action.id) ? { ...state, selectedId: action.id, highlightCritical: false } : state
    case 'critical': return state.city.nodes.some(n => n.id === action.id)
      ? { ...state, selectedId: action.id, highlightCritical: !(state.highlightCritical && state.selectedId === action.id) } : state
    case 'mitigate': {
      const m = action.mitigation
      const matches = (item: Mitigation) => m.kind === 'backup'
        ? item.kind === 'backup' && item.nodeId === m.nodeId
        : item.kind === 'link' && item.edge.id === m.edge.id
      return { ...state, mitigations: state.mitigations.some(matches)
        ? state.mitigations.filter(item => !matches(item)) : [...state.mitigations, m] }
    }
    case 'edit': return { ...state, city: action.city, mitigations: [], highlightCritical: false, scenario: null,
      selectedId: action.replace ? action.city.nodes[0].id : state.selectedId,
      outages: action.replace ? [] : state.outages, hour: action.replace ? 0 : state.hour, playing: false }
    case 'outage':
      if (!state.city.nodes.some(n => n.id === action.id)) return state
      return { ...state, outages: [...state.outages.filter(o => o.nodeId !== action.id),
        { nodeId: action.id, status: action.status }], selectedId: action.id, scenario: null, highlightCritical: false }
    case 'restore': return { ...state, outages: state.outages.filter(o => o.nodeId !== action.id), scenario: null }
    case 'hour': return { ...state, hour: Math.max(0, Math.min(24, Math.round(action.hour))), playing: false }
    case 'play': return { ...state, playing: !state.playing, hour: !state.playing && state.hour === 24 ? 0 : state.hour }
    case 'tick': return state.playing ? { ...state, hour: Math.min(24, state.hour + 1), playing: state.hour < 23 } : state
  }
}
export function initialState(): AppState {
  return { ...reducer(createState(), { type: 'scenario', scenario: 'north' }), hour: 4, selectedId: 'P1' }
}
