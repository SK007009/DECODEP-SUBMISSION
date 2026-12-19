export interface PreviewPoint { x: number; y: number; strength: number }

export function clampPoint(x: number, y: number): Pick<PreviewPoint, 'x' | 'y'> {
  return { x: Math.max(0, Math.min(960, x)), y: Math.max(0, Math.min(1020, y)) }
}

export function advancePreview(current: PreviewPoint, target: PreviewPoint, elapsed: number): PreviewPoint {
  const blend = 1 - Math.exp(-elapsed / 65)
  return {
    x: current.x + (target.x - current.x) * blend,
    y: current.y + (target.y - current.y) * blend,
    strength: current.strength + (target.strength - current.strength) * blend,
  }
}
