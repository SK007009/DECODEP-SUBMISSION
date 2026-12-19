import { simulate } from './simulation'
import type { CityData, CriticalityResult, Mitigation, MitigationDelta, Outage } from './types'

export function rankCriticality(city: CityData): CriticalityResult[] {
  return city.nodes.map(node => {
    const snapshot = simulate(city, [{ nodeId: node.id, status: 'failed' }], [])[12]
    const downstream = snapshot.nodes.filter(state => state.nodeId !== node.id && state.status === 'failed')
    const downstreamIds = new Set(downstream.map(state => state.nodeId))
    const downstreamPopulation = city.nodes.reduce((sum, n) => sum + (downstreamIds.has(n.id) && n.sector === 'shelter' ? n.populationServed : 0), 0)
    const fanOut = city.edges.filter(edge => edge.source === node.id).length
    const downstreamCount = downstream.length
    return { nodeId: node.id, downstreamCount, downstreamPopulation, fanOut,
      score: downstreamCount + downstreamPopulation / 1000 + fanOut }
  }).sort((a, b) => b.score - a.score || a.nodeId.localeCompare(b.nodeId))
}

export function compareMitigation(city: CityData, outages: Outage[], mitigations: Mitigation[], hour: number): MitigationDelta {
  if (!Number.isInteger(hour) || hour < 0 || hour > 24) throw new Error('Hour must be an integer from 0 to 24')
  const before = simulate(city, outages, [])[hour]
  const after = simulate(city, outages, mitigations)[hour]
  const saved = new Set(after.nodes.filter(node => node.status !== 'failed').map(node => node.nodeId))
  return {
    nodesSaved: before.nodes.filter(node => node.status === 'failed' && saved.has(node.nodeId)).length,
    populationProtected: Math.max(0, before.impactedPopulation - after.impactedPopulation),
  }
}
