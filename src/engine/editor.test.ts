import { describe, expect, it } from 'vitest'
import { addDependency, addFacility, availableProviders, blastRadius, chartData, coastalCyclone, freeCell,
  makeLink, parseCity, simulate, suggestLinks, supplierFocus, type InfraNode } from './index'

describe('network editor', () => {
  it('suggests same-zone providers before closer providers in other zones', () => {
    const city = coastalCyclone()
    const node: InfraNode = { id: 'F1', name: 'Clinic', sector: 'healthcare', zone: 'Coastal',
      gridX: 1, gridY: 1, populationServed: 1200, backupHours: 2, baseCapacity: 100 }
    const links = suggestLinks(city, node)
    expect(links).toHaveLength(4)
    expect(links.find(e => e.type === 'power')?.source).toBe('P3')
    expect(links.find(e => e.type === 'water')?.source).toBe('W3')
    const next = addFacility(city, node, links)
    expect(next.nodes).toHaveLength(18)
    expect(city.nodes).toHaveLength(17)
    expect(freeCell(city)).toEqual({ gridX: 1, gridY: 0 })
    expect(() => addFacility(city, { ...node, gridX: 0, gridY: 0 }, [])).toThrow('Duplicate grid cell')
  })
  it('validates dependencies and allocates unique link IDs', () => {
    const city = coastalCyclone()
    expect(availableProviders(city, 'H1', 'power').map(n => n.id)).toEqual(['P2', 'P3'])
    expect(() => addDependency(city, makeLink('P1', 'H1', 'power'))).toThrow()
    expect(() => addDependency(city, makeLink('H1', 'H2', 'power'))).toThrow('Invalid utility')
    expect(makeLink('P2', 'H1', 'power', 'hard', ['P2-H1-power', 'P2-H1-power-2']).id).toBe('P2-H1-power-3')
    expect(addDependency(city, makeLink('P2', 'H1', 'power')).edges).toHaveLength(city.edges.length + 1)
  })
  it('round-trips JSON and rejects invalid imports', () => {
    const city = coastalCyclone()
    expect(parseCity(JSON.stringify(city))).toEqual(city)
    expect(() => parseCity('{')).toThrow()
    expect(() => parseCity(JSON.stringify({ ...city, version: 2 }))).toThrow('Unsupported')
    expect(() => parseCity(JSON.stringify({ ...city, nodes: [], edges: [] }))).toThrow('at least one')
  })
})
describe('visual analysis', () => {
  it('traces supplier links and marks only causally affected facilities after shutdown', () => {
    const city = coastalCyclone()
    const healthy = supplierFocus(city, simulate(city, [], [])[4], 'P1')!
    expect(healthy.nodeIds).toContain('W1')
    expect(healthy.edgeIds.every(id => city.edges.find(e => e.id === id)?.source === 'P1')).toBe(true)
    expect(healthy.nodeIds).not.toContain('S1')
    expect(healthy.nodeIds).not.toContain('P3')
    expect(healthy.impactedIds).toEqual([])
    const failed = supplierFocus(city, simulate(city, [{ nodeId: 'P1', status: 'failed' }], [])[4], 'P1')!
    expect(failed.failed).toBe(true)
    expect(failed.impactedIds).toContain('W1')
    expect(failed.impactedIds).toContain('H1')
    expect(failed.impactedIds).not.toContain('P3')
    expect(supplierFocus(city, simulate(city, [], [])[0], 'H1')).toBeUndefined()
  })
  it('derives 25 chart points with consistent status counts', () => {
    const city = coastalCyclone()
    const points = chartData(simulate(city, [{ nodeId: 'P1', status: 'failed' }], []))
    expect(points).toHaveLength(25)
    expect(points[0].backup).toBeGreaterThan(points[4].backup)
    for (const p of points) expect(p.operational + p.backup + p.degraded + p.failed).toBe(17)
  })
  it('includes the root and downstream causal links in the critical blast radius', () => {
    const blast = blastRadius(coastalCyclone(), 'P1')
    expect(blast.nodeIds).toContain('P1')
    expect(blast.nodeIds).toContain('W1')
    expect(blast.edgeIds).toContain('P1-W1-power')
    expect(blast.nodeIds).not.toContain('P3')
  })
})
