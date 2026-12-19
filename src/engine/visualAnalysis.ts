import { simulate } from './simulation'
import { utilities, type CityData, type HourSnapshot, type Utility } from './types'

export function supplierFocus(city: CityData, snapshot: HourSnapshot, selectedId: string) {
  const selected = city.nodes.find(n => n.id === selectedId)
  if (!selected || !utilities.includes(selected.sector as Utility)) return undefined
  const nodeIds = new Set([selectedId])
  const edgeIds = new Set<string>()
  for (const edge of city.edges.filter(e => e.source === selectedId)) {
    edgeIds.add(edge.id)
    nodeIds.add(edge.target)
  }
  const states = new Map(snapshot.nodes.map(n => [n.nodeId, n]))
  const failed = states.get(selectedId)?.status === 'failed'
  const impacted = new Set<string>()
  if (failed) {
    const affected = [selectedId]
    const visited = new Set(affected)
    for (let i = 0; i < affected.length; i++) {
      for (const state of snapshot.nodes) {
        if (!state.causeNodeIds.includes(affected[i]) || visited.has(state.nodeId)) continue
        visited.add(state.nodeId); impacted.add(state.nodeId); nodeIds.add(state.nodeId)
        if (state.status === 'failed') affected.push(state.nodeId)
      }
    }
  }
  return { nodeIds: [...nodeIds], edgeIds: [...edgeIds], impactedIds: [...impacted],
    utility: selected.sector as Utility, failed }
}

export function blastRadius(city: CityData, nodeId: string): { nodeIds: string[]; edgeIds: string[] } {
  const snapshot = simulate(city, [{ nodeId, status: 'failed' }], [])[12]
  const affected = snapshot.nodes.filter(n => n.status !== 'operational')
  return { nodeIds: affected.map(n => n.nodeId), edgeIds: [...new Set(affected.flatMap(n => n.causeEdgeIds))] }
}
export function chartData(hours: HourSnapshot[]) {
  return hours.map(({ hour, nodes, impactedPopulation }) => ({
    hour, impactedPopulation,
    operational: nodes.filter(n => n.status === 'operational').length,
    backup: nodes.filter(n => n.status === 'backup').length,
    degraded: nodes.filter(n => n.status === 'degraded').length,
    failed: nodes.filter(n => n.status === 'failed').length,
  }))
}
