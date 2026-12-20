/** Display locations for the shared preset slots; engine grid coordinates stay stable. */
const districtLocations = new Map<string, readonly [number, number]>([
  ['0,0', [-222, 63]], ['0,2', [-245, 164]], ['0,6', [-205, 278]],
  ['4,0', [-108, 22]], ['2,4', [-120, 230]],
  ['2,0', [-10, 40]], ['0,4', [-35, 145]], ['2,6', [0, 279]],
  ['2,2', [160, 28]], ['4,6', [223, 193]],
  ['6,0', [245, 100]], ['4,2', [72, 190]], ['4,4', [237, 270]],
  ['6,4', [100, 97]], ['6,6', [110, 285]],
  ['4,1', [65, 20]], ['5,3', [160, 165]],
])

// The remaining logical slots form an eastern expansion, with generous spacing
// so imported or newly added facilities never overlap the preset districts.
const expansionSlots = Array.from({ length: 49 }, (_, index) => {
  const x = index % 7
  const y = Math.floor(index / 7)
  return `${x},${y}`
}).filter(key => !districtLocations.has(key))

export function mapProject(x: number, y: number): { x: number; y: number } {
  const key = `${x},${y}`
  const location = districtLocations.get(key)
  if (location) return { x: location[0], y: location[1] }
  const index = expansionSlots.indexOf(key)
  return { x: 350 + (index % 5) * 100, y: 15 + Math.floor(index / 5) * 85 }
}

export interface MapPoint { x: number; y: number }
export interface MapBounds { left: number; right: number; top: number; bottom: number }

export function terrainBounds(points: readonly MapPoint[]): MapBounds {
  return {
    left: -540,
    right: Math.max(590, ...points.map(p => p.x + 340)),
    top: -240,
    bottom: Math.max(480, ...points.map(p => p.y + 100)),
  }
}

export function mapViewport(width: number, height: number): MapBounds {
  const ratio = Math.max(width / 960, height / 520)
  const halfWidth = width / (2 * ratio), halfHeight = height / (2 * ratio)
  return { left: 90 - halfWidth, right: 90 + halfWidth, top: 130 - halfHeight, bottom: 130 + halfHeight }
}

export function clampMapPan(pan: MapPoint, viewport: MapBounds, bounds: MapBounds, scale: number, offsetY: number): MapPoint {
  const clamp = (value: number, minimum: number, maximum: number) =>
    minimum <= maximum ? Math.max(minimum, Math.min(maximum, value)) : (minimum + maximum) / 2
  return {
    x: clamp(pan.x, viewport.right - bounds.right * scale, viewport.left - bounds.left * scale),
    y: clamp(pan.y, viewport.bottom - (bounds.bottom * scale + offsetY), viewport.top - (bounds.top * scale + offsetY)),
  }
}
