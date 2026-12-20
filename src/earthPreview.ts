import mask from './data/globe-land.json'

export interface PreviewPoint { x: number; y: number; strength: number }
export const globeCenter = 340
export const globeRadius = 280
export const globeTilt = 14 * Math.PI / 180
export const initialLongitude = 18 * Math.PI / 180
const radians = Math.PI / 180

export function isLand(latitude: number, longitude: number): boolean {
  const y = Math.max(0, Math.min(359, Math.floor((90 - latitude) * 2)))
  const x = Math.floor((((longitude + 180) % 360 + 360) % 360) * 2)
  const row = mask[y]
  for (let i = 0; i < row.length; i += 2) {
    if (x >= row[i] && x < row[i + 1]) return true
  }
  return false
}

export function surfaceAt(x: number, y: number, longitude: number): { latitude: number; longitude: number } | null {
  const east = (x - globeCenter) / globeRadius
  const north = (globeCenter - y) / globeRadius
  const depthSquared = 1 - east * east - north * north
  if (depthSquared < 0) return null
  const depth = Math.sqrt(depthSquared)
  const latitude = Math.asin(Math.max(-1, Math.min(1, north * Math.cos(globeTilt) + depth * Math.sin(globeTilt))))
  const relative = Math.atan2(east, depth * Math.cos(globeTilt) - north * Math.sin(globeTilt))
  return { latitude: latitude / radians, longitude: (relative + longitude) / radians }
}

export function clampPoint(x: number, y: number): Pick<PreviewPoint, 'x' | 'y'> {
  return { x: Math.max(0, Math.min(680, x)), y: Math.max(0, Math.min(680, y)) }
}

export function advancePreview(current: PreviewPoint, target: PreviewPoint, elapsed: number): PreviewPoint {
  const blend = 1 - Math.exp(-elapsed / 65)
  return {
    x: current.x + (target.x - current.x) * blend,
    y: current.y + (target.y - current.y) * blend,
    strength: current.strength + (target.strength - current.strength) * blend,
  }
}

export function blackoutRadius(hoverTime: number): number {
  return 49 + 55 * Math.exp(-Math.max(0, hoverTime) / 750)
}

export function blackoutAt(x: number, y: number, preview: PreviewPoint, radius: number, land: boolean): number {
  if (!land || preview.strength <= 0) return 0
  const distance = Math.hypot(x - preview.x, y - preview.y) / radius
  const edge = Math.max(0, Math.min(1, (distance - .38) / .62))
  return preview.strength * (1 - edge * edge * (3 - 2 * edge))
}

interface Particle { x: number; y: number; z: number; land: boolean }
export const earthParticles: Particle[] = []
for (let lat = -88, row = 0; lat <= 88; lat += 3.2, row++) {
  const latitude = lat * radians
  const count = Math.max(1, Math.round(360 * Math.cos(latitude) / 3.2))
  for (let column = 0; column < count; column++) {
    const lon = (column + (row % 2) * .5) * 360 / count - 180
    const longitude = lon * radians
    earthParticles.push({
      x: Math.cos(latitude) * Math.sin(longitude), y: Math.sin(latitude),
      z: Math.cos(latitude) * Math.cos(longitude), land: isLand(lat, lon),
    })
  }
}

const landColors = ['#144453', '#20586a', '#327a89', '#51a2a5', '#83c8b7', '#a7dfbf', '#d5f0cf', '#edffe4']
const waterColors = ['#102334', '#163649', '#205474', '#286c9e', '#3887bb', '#52a1d9', '#75b9ea', '#9ad1f2']
export const particleColors = [...waterColors, ...landColors]

function dot(x: number, y: number, radius: number): string {
  const r = radius.toFixed(1)
  return `M${(x - radius).toFixed(1)},${y.toFixed(1)}a${r},${r} 0 1 0 ${(2 * radius).toFixed(1)},0a${r},${r} 0 1 0 ${(-2 * radius).toFixed(1)},0z`
}

export function globePaths(longitude: number, preview: PreviewPoint, radius: number): string[] {
  const paths = particleColors.map(() => [] as string[])
  const sin = Math.sin(longitude), cos = Math.cos(longitude)
  const tiltSin = Math.sin(globeTilt), tiltCos = Math.cos(globeTilt)
  for (const p of earthParticles) {
    const horizontal = p.x * cos - p.z * sin
    const forward = p.x * sin + p.z * cos
    const vertical = p.y * tiltCos - forward * tiltSin
    const depth = p.y * tiltSin + forward * tiltCos
    if (depth <= .02) continue
    const x = globeCenter + horizontal * globeRadius
    const y = globeCenter - vertical * globeRadius
    const shade = Math.max(0, Math.min(1, depth * .73 + vertical * .27 + horizontal * .08))
    const dim = blackoutAt(x, y, preview, radius, p.land)
    const brightness = Math.max(0, Math.min(7, Math.floor(shade * 8 * (1 - .94 * dim))))
    const size = (p.land ? 5.0 : 3.2) * (.2 + Math.pow(depth, .58) * .8) * (1 - .78 * dim)
    if (size < .18) continue
    paths[(p.land ? 8 : 0) + brightness].push(dot(x, y, size))
  }
  return paths.map(parts => parts.join(''))
}
