import { describe, expect, it } from 'vitest'
import { mapProject } from './cityLayout'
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
