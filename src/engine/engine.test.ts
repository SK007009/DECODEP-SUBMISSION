import { describe, expect, it } from 'vitest'
import { simulate, rankCriticality, compareMitigation, validateCity, coastalCyclone, metroFlood, project, totalResidents } from './index'
import type { CityData, InfraNode, InfraEdge, Sector, Utility } from './types'

function node(id: string, sector: Sector, x: number, backupHours = 0, populationServed = 1000): InfraNode {
  return { id, name: id, sector, zone: 'North', gridX: x, gridY: 0, backupHours, populationServed, baseCapacity: 100 }
}
function edge(source: string, target: string, type: Utility, impact: 'hard' | 'partial' = 'hard'): InfraEdge {
  return { id: source + '-' + target, source, target, type, impact, weight: 1 }
}
function city(nodes: InfraNode[], edges: InfraEdge[]): CityData { return { version: 1, name: 'Test', nodes, edges } }
const state = (run: ReturnType<typeof simulate>, hour: number, id: string) => run[hour].nodes.find(n => n.nodeId === id)!

describe('hourly cascade', () => {
  it('expires backup at the exact hour and propagates multiple hops in that hour', () => {
    const graph = city([node('P','power',0), node('W','water',1,2), node('H','shelter',2), node('R','transport',3)],
      [edge('P','W','power'), edge('W','R','water'), edge('R','H','transport')])
    const run = simulate(graph, [{ nodeId: 'P', status: 'failed' }], [])
    expect(run).toHaveLength(25)
    expect(state(run, 0, 'W')).toMatchObject({ status: 'backup', backupRemaining: 2, wave: 1 })
    expect(state(run, 1, 'W').backupRemaining).toBe(1)
    expect(state(run, 1, 'H').status).toBe('operational')
    expect(state(run, 2, 'W')).toMatchObject({ status: 'failed', wave: 1, backupRemaining: 0 })
    expect(state(run, 2, 'R')).toMatchObject({ status: 'failed', wave: 2, causeNodeIds: ['W'] })
    expect(state(run, 2, 'H')).toMatchObject({ status: 'failed', wave: 3, causeNodeIds: ['R'], causeEdgeIds: ['R-H'] })
    expect(run[2].impactedPopulation).toBe(1000)
    expect(simulate(graph, [], [])[24].impactedPopulation).toBe(0)
  })
  it('degrades on one redundant provider loss and fails only when all are lost', () => {
    const graph = city([node('A','power',0), node('B','power',1), node('H','healthcare',2)],
      [edge('A','H','power'), edge('B','H','power')])
    const one = simulate(graph, [{ nodeId: 'A', status: 'failed' }], [])
    expect(state(one, 0, 'H').status).toBe('degraded')
    expect(state(one, 0, 'H').capacity).toBeCloseTo(55)
    const both = simulate(graph, [{ nodeId: 'A', status: 'failed' }, { nodeId: 'B', status: 'failed' }], [])
    expect(state(both, 0, 'H').status).toBe('failed')
    expect(state(both, 0, 'H').causeNodeIds).toEqual(['A','B'])
  })
  it('applies partial losses and direct degraded outages independently', () => {
    const graph = city([node('W','water',0), node('T','telecom',1), node('H','healthcare',2)],
      [edge('W','H','water','partial'), edge('T','H','telecom','partial')])
    const run = simulate(graph, [{ nodeId: 'W', status: 'failed' }, { nodeId: 'H', status: 'degraded' }], [])
    expect(state(run, 0, 'H').capacity).toBeCloseTo(30.25)
    expect(state(run, 0, 'H').status).toBe('degraded')
  })
  it('terminates cycles with finite, inspectable causes and deterministic results', () => {
    const graph = city([node('A','water',0), node('B','water',1), node('C','water',2)],
      [edge('A','B','water'), edge('B','C','water'), edge('C','A','water')])
    const outage = [{ nodeId: 'A', status: 'failed' as const }]
    const run = simulate(graph, outage, [])
    expect(state(run, 0, 'C')).toMatchObject({ status: 'failed', wave: 2, causeNodeIds: ['B'] })
    expect(state(run, 0, 'A').causeNodeIds).toEqual([])
    expect(simulate(graph, outage, [])).toEqual(run)
    expect(simulate(graph, [], [])[0].impactedPopulation).toBe(0)
  })
  it('counts shelter residents once across multiple simultaneous failures', () => {
    const graph = coastalCyclone()
    expect(totalResidents(graph)).toBe(7000)
    const allFailed = graph.nodes.map(n => ({ nodeId: n.id, status: 'failed' as const }))
    expect(simulate(graph, allFailed, [])[24].impactedPopulation).toBe(7000)
    expect(simulate(graph, [{ nodeId: 'H1', status: 'failed' }], [])[0].impactedPopulation).toBe(0)
    expect(simulate(graph, [{ nodeId: 'S1', status: 'failed' }], [])[0].impactedPopulation).toBe(1800)
  })
  it('does not mutate inputs or share snapshot arrays', () => {
    const graph = coastalCyclone()
    const original = JSON.stringify(graph)
    const run = simulate(graph, [{ nodeId: 'P1', status: 'failed' }], [{ kind: 'backup', nodeId: 'W1' }])
    expect(JSON.stringify(graph)).toBe(original)
    expect(run[0].nodes).not.toBe(run[1].nodes)
    expect(state(run, 0, 'W1').causeNodeIds).not.toBe(state(run, 1, 'W1').causeNodeIds)
  })
})

describe('analysis and mitigation', () => {
  it('scores downstream failures at hour 12 plus population and fan-out', () => {
    const graph = city([node('P','power',0), node('W','water',1,2,2000), node('H','shelter',2,0,3000)],
      [edge('P','W','power'), edge('W','H','water')])
    const ranking = rankCriticality(graph)
    expect(ranking[0]).toEqual({ nodeId: 'P', downstreamCount: 2, downstreamPopulation: 3000, fanOut: 1, score: 6 })
    expect(ranking[1]).toEqual({ nodeId: 'W', downstreamCount: 1, downstreamPopulation: 3000, fanOut: 1, score: 5 })
    expect(ranking[2].score).toBe(0)
  })
  it('compares backup and redundant links at the selected hour', () => {
    const graph = city([node('A','power',0), node('B','power',1), node('H','healthcare',2)],
      [edge('A','H','power')])
    const outages = [{ nodeId: 'A', status: 'failed' as const }]
    expect(compareMitigation(graph, outages, [{ kind: 'backup', nodeId: 'H' }], 0))
      .toEqual({ nodesSaved: 1, populationProtected: 0 })
    expect(compareMitigation(graph, outages, [{ kind: 'backup', nodeId: 'H' }], 12).nodesSaved).toBe(0)
    expect(compareMitigation(graph, outages, [{ kind: 'link', edge: edge('B','H','power') }], 12).nodesSaved).toBe(1)
  })
  it('counts protected downstream population when backup prevents a cascade', () => {
    const graph = city([node('P','power',0), node('W','water',1,2), node('H','shelter',2,0,3000)],
      [edge('P','W','power'), edge('W','H','water')])
    expect(compareMitigation(graph, [{ nodeId: 'P', status: 'failed' }], [{ kind: 'backup', nodeId: 'W' }], 2))
      .toEqual({ nodesSaved: 2, populationProtected: 3000 })
  })
})

describe('data and projection', () => {
  it.each([coastalCyclone, metroFlood])('validates both 17-node presets', factory => {
    const graph = factory()
    expect(validateCity(graph)).toEqual([])
    expect(graph.nodes).toHaveLength(17)
    expect(graph.edges.length).toBeGreaterThanOrEqual(28)
    expect(graph.edges.length).toBeLessThanOrEqual(32)
    expect(new Set(graph.nodes.map(n => n.gridX + ',' + n.gridY)).size).toBe(17)
  })
  it('rejects malformed imports and invalid mitigations', () => {
    expect(validateCity(null).length).toBeGreaterThan(0)
    const graph = coastalCyclone()
    graph.nodes[1].gridY = 1
    graph.nodes[1].gridX = graph.nodes[0].gridX
    expect(validateCity(graph).join(' ')).not.toContain('Duplicate grid cell')
    graph.nodes[1].gridY = graph.nodes[0].gridY
    expect(validateCity(graph).join(' ')).toContain('Duplicate grid cell')
    expect(() => simulate(coastalCyclone(), [], [{ kind: 'backup', nodeId: 'missing' }])).toThrow()
  })
  it('projects grid axes consistently', () => {
    expect(project(2, 1)).toEqual({ x: 32, y: 48 })
  })
})

