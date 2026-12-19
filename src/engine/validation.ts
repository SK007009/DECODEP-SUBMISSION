import { sectors, utilities, zones, type CityData } from './types'

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const integer = (value: unknown): value is number => finite(value) && Number.isSafeInteger(value) && value >= 0
const includes = (values: readonly string[], value: unknown) => typeof value === 'string' && values.includes(value)

export function validateCity(value: unknown): string[] {
  if (!record(value)) return ['City must be an object']
  const errors: string[] = []
  if (value.version !== 1) errors.push('Unsupported city version')
  if (!nonempty(value.name)) errors.push('City name is required')
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) return [...errors, 'Nodes and edges must be arrays']
  const nodes = new Map<string, Record<string, unknown>>()
  const cells = new Set<string>()
  for (const [index, node] of value.nodes.entries()) {
    if (!record(node)) { errors.push('Invalid node at ' + index); continue }
    const label = nonempty(node.id) ? node.id : String(index)
    if (!nonempty(node.id) || nodes.has(node.id)) errors.push('Invalid or duplicate node ID: ' + label)
    else nodes.set(node.id, node)
    if (!nonempty(node.name) || !includes(sectors, node.sector) || !includes(zones, node.zone)) errors.push('Invalid node fields: ' + label)
    if (!integer(node.gridX) || node.gridX > 6 || !integer(node.gridY) || node.gridY > 6) errors.push('Invalid coordinates: ' + label)
    else {
      const cell = node.gridX + ',' + node.gridY
      if (cells.has(cell)) errors.push('Duplicate grid cell: ' + cell)
      cells.add(cell)
    }
    if (!integer(node.populationServed) || !integer(node.backupHours) || !finite(node.baseCapacity) || node.baseCapacity <= 0) errors.push('Invalid numeric fields: ' + label)
  }
  const ids = new Set<string>()
  const links = new Set<string>()
  for (const [index, edge] of value.edges.entries()) {
    if (!record(edge)) { errors.push('Invalid edge at ' + index); continue }
    const label = nonempty(edge.id) ? edge.id : String(index)
    if (!nonempty(edge.id) || ids.has(edge.id)) errors.push('Invalid or duplicate edge ID: ' + label)
    else ids.add(edge.id)
    if (!nonempty(edge.source) || !nonempty(edge.target) || !nodes.has(edge.source) || !nodes.has(edge.target) || edge.source === edge.target) errors.push('Invalid endpoints: ' + label)
    if (!includes(utilities, edge.type) || (typeof edge.source === 'string' && nodes.get(edge.source)?.sector !== edge.type)) errors.push('Invalid utility: ' + label)
    if (edge.impact !== 'hard' && edge.impact !== 'partial') errors.push('Invalid impact: ' + label)
    if (!finite(edge.weight) || edge.weight < 0 || edge.weight > 1) errors.push('Invalid weight: ' + label)
    const key = JSON.stringify([edge.source, edge.target, edge.type])
    if (links.has(key)) errors.push('Duplicate dependency: ' + label)
    links.add(key)
  }
  return errors
}

export function assertCity(value: unknown): asserts value is CityData {
  const errors = validateCity(value)
  if (errors.length) throw new Error(errors.join('; '))
}
