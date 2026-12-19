import { utilities, type CityData, type InfraEdge, type InfraNode, type Mitigation, type NodeSnapshot, type Outage, type HourSnapshot } from './types'
import { assertCity } from './validation'

interface Evaluation { snapshot: NodeSnapshot; powerLost: boolean }

function prepare(city: CityData, mitigations: Mitigation[]): CityData {
  assertCity(city)
  const nodes = city.nodes.map(node => ({ ...node }))
  const edges = city.edges.map(edge => ({ ...edge }))
  const boosted = new Set<string>()
  for (const mitigation of mitigations) {
    if (mitigation.kind === 'backup') {
      const node = nodes.find(n => n.id === mitigation.nodeId)
      if (!node || boosted.has(node.id)) throw new Error('Invalid or duplicate backup: ' + mitigation.nodeId)
      boosted.add(node.id)
      node.backupHours += 12
    } else if (mitigation.kind === 'link') edges.push({ ...mitigation.edge })
    else throw new Error('Invalid mitigation')
  }
  const result = { ...city, nodes, edges }
  assertCity(result)
  return result
}

function evaluate(
  node: InfraNode, incoming: InfraEdge[], failed: Map<string, NodeSnapshot>,
  outage: Outage | undefined, hour: number, priorLoss: number | undefined,
): Evaluation {
  if (outage?.status === 'failed') return {
    powerLost: false,
    snapshot: { nodeId: node.id, status: 'failed', capacity: 0, backupRemaining: 0, wave: 0,
      causeNodeIds: [], causeEdgeIds: [], reason: 'Direct failed outage' },
  }
  const causes: InfraEdge[] = []
  const affected = new Set<string>()
  let powerLost = false
  let hardLost = false
  for (const utility of utilities) {
    const group = incoming.filter(edge => edge.type === utility)
    const hard = group.filter(edge => edge.impact === 'hard')
    const lostHard = hard.filter(edge => failed.has(edge.source))
    const lostPartial = group.filter(edge => edge.impact === 'partial' && failed.has(edge.source))
    if (hard.length > 0 && lostHard.length === hard.length) {
      if (utility === 'power') powerLost = true
      else hardLost = true
    }
    if (lostHard.length || lostPartial.length) {
      affected.add(utility)
      causes.push(...lostHard, ...lostPartial)
    }
  }
  causes.sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))
  const remaining = powerLost ? Math.max(0, node.backupHours - (hour - (priorLoss ?? hour))) : 0
  const isFailed = hardLost || (powerLost && remaining === 0)
  const degraded = affected.size > 0 || outage?.status === 'degraded'
  const status = isFailed ? 'failed' : powerLost ? 'backup' : degraded ? 'degraded' : 'operational'
  const capacity = isFailed ? 0 : node.baseCapacity * Math.pow(0.55, affected.size + (outage?.status === 'degraded' ? 1 : 0))
  const causeNodeIds = [...new Set(causes.map(edge => edge.source))]
  const wave = causeNodeIds.length ? 1 + Math.max(...causeNodeIds.map(id => failed.get(id)!.wave)) : 0
  const reason = hardLost ? 'Hard utility dependency lost' : isFailed ? 'Power backup exhausted' :
    powerLost ? 'Running on backup power' : degraded ? (causes.length ? 'Reduced utility supply' : 'Direct degraded outage') : 'All dependencies available'
  return { powerLost, snapshot: { nodeId: node.id, status, capacity, backupRemaining: remaining, wave,
    causeNodeIds, causeEdgeIds: causes.map(edge => edge.id), reason } }
}

export function simulate(city: CityData, outages: Outage[], mitigations: Mitigation[]): HourSnapshot[] {
  const graph = prepare(city, mitigations)
  const ids = new Set(graph.nodes.map(node => node.id))
  const direct = new Map<string, Outage>()
  for (const outage of outages) {
    if (!ids.has(outage.nodeId) || direct.has(outage.nodeId) || !['failed', 'degraded'].includes(outage.status))
      throw new Error('Invalid or duplicate outage: ' + outage.nodeId)
    direct.set(outage.nodeId, outage)
  }
  const incoming = new Map(graph.nodes.map(node => [node.id, graph.edges.filter(edge => edge.target === node.id)]))
  let lossStarts = new Map<string, number>()
  const hours: HourSnapshot[] = []
  for (let hour = 0; hour <= 24; hour++) {
    const failed = new Map<string, NodeSnapshot>()
    // Each round reads the previous round's failures. A failed snapshot is
    // retained at first arrival so cycles cannot create circular cause chains.
    for (const node of graph.nodes) {
      if (direct.get(node.id)?.status === 'failed') {
        failed.set(node.id, evaluate(node, [], failed, direct.get(node.id), hour, undefined).snapshot)
      }
    }
    for (let round = 0; round < graph.nodes.length; round++) {
      const additions: NodeSnapshot[] = []
      for (const node of graph.nodes) {
        if (failed.has(node.id)) continue
        const result = evaluate(node, incoming.get(node.id)!, failed, direct.get(node.id), hour, lossStarts.get(node.id))
        if (result.snapshot.status === 'failed') additions.push(result.snapshot)
      }
      if (!additions.length) break
      for (const snapshot of additions) failed.set(snapshot.nodeId, snapshot)
    }
    const nextLoss = new Map<string, number>()
    const nodes = graph.nodes.map(node => {
      const result = evaluate(node, incoming.get(node.id)!, failed, direct.get(node.id), hour, lossStarts.get(node.id))
      if (result.powerLost) nextLoss.set(node.id, lossStarts.get(node.id) ?? hour)
      return failed.get(node.id) ?? result.snapshot
    })
    lossStarts = nextLoss
    const impactedPopulation = nodes.reduce((sum, state, index) =>
      sum + (state.status !== 'operational' && graph.nodes[index].sector === 'shelter' ? graph.nodes[index].populationServed : 0), 0)
    hours.push({ hour, nodes, impactedPopulation })
  }
  return hours
}

