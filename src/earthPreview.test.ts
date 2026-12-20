import { describe, expect, it } from 'vitest'
import {
  advancePreview, blackoutAt, blackoutRadius, clampPoint, globeCenter,
  globePaths, initialLongitude, isLand, surfaceAt,
} from './earthPreview'

describe('particle globe', () => {
  it('clamps movement to the globe viewport', () => {
    expect(clampPoint(-5, 1200)).toEqual({ x: 0, y: 680 })
    expect(clampPoint(400, 300)).toEqual({ x: 400, y: 300 })
  })
  it('identifies land and ocean using the bundled mask and inverse projection', () => {
    expect(isLand(22, 78)).toBe(true)
    expect(isLand(0, -140)).toBe(false)
    expect(isLand(14, 18)).toBe(true)
    expect(surfaceAt(0, 0, initialLongitude)).toBeNull()
    const center = surfaceAt(globeCenter, globeCenter, initialLongitude)!
    expect(center.latitude).toBeCloseTo(14)
    expect(center.longitude).toBeCloseTo(18)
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
  it('contracts and feathers a blackout on land only', () => {
    const preview = { x: 100, y: 100, strength: 1 }
    expect(blackoutRadius(0)).toBe(104)
    expect(blackoutRadius(1200)).toBeLessThan(blackoutRadius(200))
    expect(blackoutRadius(10000)).toBeGreaterThanOrEqual(49)
    expect(blackoutAt(100, 100, preview, 100, true)).toBe(1)
    expect(blackoutAt(165, 100, preview, 100, true)).toBeGreaterThan(0)
    expect(blackoutAt(165, 100, preview, 50, true)).toBe(0)
    expect(blackoutAt(100, 100, preview, 100, false)).toBe(0)
  })
  it('projects a different visible hemisphere when the globe rotates', () => {
    const preview = { x: globeCenter, y: globeCenter, strength: 0 }
    const first = globePaths(initialLongitude, preview, 100)
    const later = globePaths(initialLongitude + Math.PI / 2, preview, 100)
    expect(first).not.toEqual(later)
    expect(first.some(path => path.length > 1000)).toBe(true)
    expect(globePaths(initialLongitude, { ...preview, strength: 1 }, 100)).not.toEqual(first)
  })
})
