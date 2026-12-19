import { describe, expect, it } from 'vitest'
import { advancePreview, clampPoint } from './earthPreview'

describe('circular blackout preview', () => {
  it('clamps movement to the map bounds', () => {
    expect(clampPoint(-5, 1200)).toEqual({ x: 0, y: 1020 })
    expect(clampPoint(400, 300)).toEqual({ x: 400, y: 300 })
  })
  it('smoothly approaches the pointer and fades on exit', () => {
    const start = { x: 100, y: 200, strength: 1 }
    const next = advancePreview(start, { x: 200, y: 300, strength: 0 }, 16)
    expect(next.x).toBeGreaterThan(100)
    expect(next.x).toBeLessThan(200)
    expect(next.strength).toBeGreaterThan(0)
    expect(next.strength).toBeLessThan(1)
    expect(start).toEqual({ x: 100, y: 200, strength: 1 })
  })
})
