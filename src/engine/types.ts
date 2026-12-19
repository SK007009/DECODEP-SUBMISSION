export type Sector = 'power' | 'water' | 'telecom' | 'transport' | 'healthcare' | 'shelter'
export type Utility = 'power' | 'water' | 'telecom' | 'transport'
export type Zone = 'North' | 'Central' | 'South' | 'Coastal'
export interface InfraNode {
  id: string; name: string; sector: Sector; zone: Zone
  gridX: number; gridY: number; populationServed: number
  backupHours: number; baseCapacity: number
}
export interface InfraEdge {
  id: string; source: string; target: string; type: Utility
  impact: 'hard' | 'partial'; weight: number
}
export interface CityData { version: 1; name: string; nodes: InfraNode[]; edges: InfraEdge[] }
export type Status = 'operational' | 'backup' | 'degraded' | 'failed'
export interface Outage { nodeId: string; status: 'failed' | 'degraded' }
export type Mitigation =
  | { kind: 'backup'; nodeId: string }
  | { kind: 'link'; edge: InfraEdge }
export interface NodeSnapshot {
  nodeId: string; status: Status; capacity: number; backupRemaining: number
  wave: number; causeNodeIds: string[]; causeEdgeIds: string[]; reason: string
}
export interface HourSnapshot { hour: number; nodes: NodeSnapshot[]; impactedPopulation: number }
export interface CriticalityResult {
  nodeId: string; downstreamCount: number; downstreamPopulation: number
  fanOut: number; score: number
}
export interface MitigationDelta { nodesSaved: number; populationProtected: number }

export const sectors: readonly Sector[] = ['power', 'water', 'telecom', 'transport', 'healthcare', 'shelter']
export const utilities: readonly Utility[] = ['power', 'water', 'telecom', 'transport']
export const zones: readonly Zone[] = ['North', 'Central', 'South', 'Coastal']

/** Residents are counted exactly once, at their shelter. */
export function totalResidents(city: CityData): number {
  return city.nodes.reduce((sum, node) => sum + (node.sector === 'shelter' ? node.populationServed : 0), 0)
}
