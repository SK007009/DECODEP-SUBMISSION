import { type CityData, type InfraEdge, type InfraNode, type Sector, type Utility } from './types'
import { validateCity } from './validation'

const needs: Record<Sector, readonly Utility[]> = {
  power: [], water: ['power'], telecom: ['power'], transport: ['power'],
  healthcare: ['power', 'water', 'telecom', 'transport'],
  shelter: ['power', 'water', 'telecom', 'transport'],
}
export function freeCell(city: CityData): { gridX: number; gridY: number } | undefined {
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++)
    if (!city.nodes.some(n => n.gridX === x && n.gridY === y)) return { gridX: x, gridY: y }
}
export function suggestLinks(city: CityData, node: InfraNode): InfraEdge[] {
  return needs[node.sector].flatMap(type => {
    const provider = city.nodes.filter(n => n.id !== node.id && n.sector === type)
      .sort((a, b) => Number(b.zone === node.zone) - Number(a.zone === node.zone) ||
        Math.hypot(a.gridX - node.gridX, a.gridY - node.gridY) - Math.hypot(b.gridX - node.gridX, b.gridY - node.gridY) ||
        a.id.localeCompare(b.id))[0]
    return provider ? [{ id: provider.id + '-' + node.id + '-' + type, source: provider.id, target: node.id,
      type, impact: 'hard' as const, weight: 0.8 }] : []
  })
}
export function availableProviders(city: CityData, target: string, type: Utility): InfraNode[] {
  return city.nodes.filter(n => n.id !== target && n.sector === type &&
    !city.edges.some(e => e.source === n.id && e.target === target && e.type === type))
}
export function makeLink(source: string, target: string, type: Utility, impact: 'hard' | 'partial' = 'hard', reservedIds: string[] = []): InfraEdge {
  const base = source + '-' + target + '-' + type
  let id = base
  for (let i = 2; reservedIds.includes(id); i++) id = base + '-' + i
  return { id, source, target, type, impact, weight: 0.8 }
}
export function addFacility(city: CityData, node: InfraNode, links: InfraEdge[]): CityData {
  const next = { ...city, nodes: [...city.nodes, node], edges: [...city.edges, ...links] }
  const errors = validateCity(next)
  if (errors.length) throw new Error(errors.join('; '))
  return next
}
export function addDependency(city: CityData, edge: InfraEdge): CityData {
  const next = { ...city, edges: [...city.edges, edge] }
  const errors = validateCity(next)
  if (errors.length) throw new Error(errors.join('; '))
  return next
}
export function parseCity(json: string): CityData {
  const value: unknown = JSON.parse(json)
  const errors = validateCity(value)
  if (errors.length) throw new Error(errors.join('; '))
  const city = value as CityData
  if (!city.nodes.length) throw new Error('City must contain at least one facility')
  return city
}
