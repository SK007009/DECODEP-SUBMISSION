import { describe, expect, it } from 'vitest'
import { clampMapPan, mapProject, mapViewport, terrainBounds } from './cityLayout'
import { coastalCyclone } from '../engine'

describe('city district layout', () => {
  it('gives every logical slot a distinct display position with space for icons', () => {
    const points = Array.from({ length: 49 }, (_, i) => mapProject(i % 7, Math.floor(i / 7)))
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        expect(Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y)).toBeGreaterThan(65)
      }
    }
  })
  it('stops panning at the eastern mountain boundary and western coastline', () => {
    const bounds = terrainBounds(coastalCyclone().nodes.map(n => mapProject(n.gridX, n.gridY)))
    const viewport = mapViewport(1280, 768)
    const east = clampMapPan({ x: -10000, y: 0 }, viewport, bounds, 1, 0)
    expect(east.x + bounds.right).toBeCloseTo(viewport.right)
    const west = clampMapPan({ x: 10000, y: 0 }, viewport, bounds, 1, 0)
    expect(west.x + bounds.left).toBeCloseTo(viewport.left)
    const zoomed = clampMapPan({ x: -10000, y: 0 }, viewport, bounds, 2, -100)
    expect(zoomed.x + bounds.right * 2).toBeCloseTo(viewport.right)
  })
  it('keeps additional facilities inside an expanded mountain boundary', () => {
    const bounds = terrainBounds([mapProject(6, 5), { x: 750, y: 500 }])
    expect(bounds.right).toBeGreaterThan(750)
    expect(bounds.bottom).toBeGreaterThan(500)
  })
  it('places power away from shelters and groups essential services nearby', () => {
    const nodes = coastalCyclone().nodes
    const distance = (a: typeof nodes[number], b: typeof nodes[number]) => {
      const p = mapProject(a.gridX, a.gridY)
      const q = mapProject(b.gridX, b.gridY)
      return Math.hypot(p.x - q.x, p.y - q.y)
    }
    for (const shelter of nodes.filter(n => n.sector === 'shelter')) {
      const closestPower = Math.min(...nodes.filter(n => n.sector === 'power').map(n => distance(n, shelter)))
      for (const sector of ['water', 'telecom', 'healthcare']) {
        expect(Math.min(...nodes.filter(n => n.sector === sector).map(n => distance(n, shelter)))).toBeLessThan(closestPower)
      }
    }
  })
})
