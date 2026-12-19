import type { CityData, InfraNode, Sector, Zone, Utility, InfraEdge } from './types'

type NodeRow = [string, string, Sector, Zone, number, number, number, number, number]
type EdgeRow = [string, string, Utility, 'hard' | 'partial', number]

const coastalRows: NodeRow[] = [
  ['P1','North Substation','power','North',0,0,12000,0,100],
  ['W1','North Water Plant','water','North',2,0,9000,4,100],
  ['R1','North Transit Hub','transport','North',4,0,5000,2,100],
  ['H1','North Hospital','healthcare','North',6,0,3500,8,100],
  ['P2','Central Substation','power','Central',0,2,15000,0,120],
  ['T1','Central Exchange','telecom','Central',2,2,11000,4,100],
  ['H2','Central Hospital','healthcare','Central',4,2,4500,6,120],
  ['W2','South Pump Station','water','South',0,4,8500,3,90],
  ['R2','South Bridge Hub','transport','South',2,4,6000,2,90],
  ['H3','South Hospital','healthcare','South',4,4,3000,4,90],
  ['S1','South Shelter','shelter','South',6,4,1800,2,70],
  ['P3','Coastal Substation','power','Coastal',0,6,10000,0,100],
  ['W3','Coastal Water Plant','water','Coastal',2,6,7000,3,90],
  ['T2','Coastal Exchange','telecom','Coastal',4,6,6500,3,90],
  ['S2','Coastal Shelter','shelter','Coastal',6,6,2200,2,70],
  ['S3','Civic Relief Shelter','shelter','Central',4,1,1400,3,70],
  ['S4','Harbor Relief Shelter','shelter','Coastal',5,3,1600,3,80],
]
const coastalEdges: EdgeRow[] = [
  ['P1','W1','power','hard',0.9], ['P1','T1','power','hard',0.8],
  ['P1','H1','power','hard',1], ['P1','R1','power','hard',0.8],
  ['P2','W2','power','hard',0.9], ['P2','T1','power','hard',0.8],
  ['P2','H2','power','hard',1], ['P2','S1','power','partial',0.6],
  ['P2','R2','power','hard',0.8], ['P3','W3','power','hard',1],
  ['P3','T2','power','hard',0.9], ['P3','S2','power','hard',0.9],
  ['W1','H1','water','hard',1], ['W1','S1','water','partial',0.5],
  ['W2','H2','water','partial',0.6], ['W2','H3','water','hard',1],
  ['W3','S2','water','hard',0.9], ['W3','H3','water','partial',0.5],
  ['T1','H1','telecom','partial',0.5], ['T1','H2','telecom','partial',0.6],
  ['T2','H3','telecom','partial',0.5], ['T2','S2','telecom','partial',0.5],
  ['R1','H1','transport','partial',0.5], ['R1','S1','transport','partial',0.5],
  ['R2','H3','transport','partial',0.6], ['R2','S2','transport','partial',0.5],
  ['P2','S3','power','hard',0.9], ['W2','S3','water','hard',0.8], ['T1','S3','telecom','partial',0.5],
  ['P3','S4','power','hard',0.9], ['W3','S4','water','hard',0.9], ['T2','S4','telecom','partial',0.5],
]
function makeCity(name: string, rows: NodeRow[], links: EdgeRow[]): CityData {
  const nodes: InfraNode[] = rows.map(([id, name, sector, zone, gridX, gridY, populationServed, backupHours, baseCapacity]) =>
    ({ id, name, sector, zone, gridX, gridY, populationServed, backupHours, baseCapacity }))
  const edges: InfraEdge[] = links.map(([source, target, type, impact, weight]) =>
    ({ id: source + '-' + target + '-' + type, source, target, type, impact, weight }))
  return { version: 1, name, nodes, edges }
}
export function coastalCyclone(): CityData {
  return makeCity('Coastal Cyclone District', coastalRows, coastalEdges)
}

export function metroFlood(): CityData {
  const names: Record<string, string> = {
    P1: 'Uptown Grid', W1: 'Uptown Treatment Works', R1: 'Uptown Terminal', H1: 'Uptown Medical Center',
    P2: 'Midtown Grid', T1: 'Civic Exchange', H2: 'Civic Hospital', W2: 'Lowland Pump Station',
    R2: 'Floodplain Bridge', H3: 'Riverside Hospital', S1: 'Riverside Shelter',
    P3: 'Harbor Grid', W3: 'Harbor Treatment Works', T2: 'Harbor Exchange', S2: 'Harbor Shelter', S3: 'Civic Relief Center', S4: 'Harbor Relief Center',
  }
  const rows: NodeRow[] = coastalRows.map(([id, , sector, zone, x, y, pop, backup, capacity]) =>
    [id, names[id], sector, zone, x, y, Math.round(pop * 1.2), id === 'W2' ? 1 : id === 'R2' ? 0 : backup, capacity])
  const links = coastalEdges.filter(([source, target]) =>
    !(source === 'P2' && target === 'S1') && !(source === 'W1' && target === 'S1'))
  links.push(['R2','H2','transport','partial',0.8], ['R2','S1','transport','hard',0.9])
  return makeCity('Metro Flood Corridor', rows, links)
}
export const presetFactories = { coastal: coastalCyclone, metro: metroFlood } as const
