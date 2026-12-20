# GridFall / DIS04 — Specification

## Scope and architecture

Client-only Vite + React + TypeScript + Tailwind CSS + Lucide React + Recharts + Vitest. No backend, external APIs, WebGL or Three.js. All data is synthetic. Display “SIMULATION ONLY — Synthetic data for preparedness modeling. Not for live emergency guidance.” persistently.

- `src/engine/`: pure graph validation, hourly simulation, criticality, mitigation, projection and preset data; no React or browser APIs.
- `src/components/IsoCityCanvas.tsx`: SVG city, links, selection and viewport.
- `src/components/`: controls, inspector, editor drawer, timeline and charts.
- `src/`: app state and entry point. Keep simulation inputs immutable; derive results from inputs.
- Import/export uses browser File/Blob APIs and versioned JSON. Validate before replacing the current dataset; show errors without losing current state.

## Types

```ts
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
export interface HourSnapshot {
  hour: number; nodes: NodeSnapshot[]; impactedPopulation: number
}
export interface CriticalityResult {
  nodeId: string; downstreamCount: number; downstreamPopulation: number
  fanOut: number; score: number
}
export interface MitigationDelta { nodesSaved: number; populationProtected: number }
export declare function simulate(city: CityData, outages: Outage[], mitigations: Mitigation[]): HourSnapshot[]
export declare function rankCriticality(city: CityData): CriticalityResult[]
export declare function compareMitigation(city: CityData, outages: Outage[], mitigations: Mitigation[], hour: number): MitigationDelta
```

`baseCapacity` is a positive nominal service-unit value. `capacity` uses the same units. `weight` is a 0–1 link importance for ordering causes and auto-suggestions; hard dependency availability is determined by impact and provider count. `wave` is 0 for direct outages or unaffected nodes and 1+ for dependency effects. IDs are unique within each collection. Grid coordinates are integers 0–6, with one node per cell. Population and backup hours are nonnegative integers. Edge source sector must equal its utility type. Reject missing endpoints, self-links, duplicate source/target/type links, invalid enums and nonfinite numbers. Multiple providers and cycles are allowed.

## Hourly cascade

Return 25 independent snapshots, hours 0–24 inclusive. Initial outages apply from hour 0 throughout a run. Restore removes an outage and recomputes the entire run. Failed providers remove supply; degraded and backup providers still supply their utility at reduced or nominal capacity. For a hard group of the same utility, loss of every provider removes that utility. Loss of some providers degrades capacity by 45%. Each failed partial link also reduces capacity by 45%. Apply one 45% reduction per affected utility type, multiplicatively across types. A direct degraded outage applies one additional 45% reduction. Hard non-power loss fails the node immediately. Hard power loss starts its backup clock at the first hour of continuous loss. Until elapsed hours reach `backupHours`, status is backup and the node continues supplying its utility. At expiry it fails and can trigger further waves in that same hour. Zero backup hours means immediate failure. Recovery clears the clock. Direct failed outages bypass backup.

For each hour, start from direct outages and propagate in synchronous rounds until no new failures or degraded utility groups appear. Use prior-hour power-loss start times for ongoing loss and the current hour for new loss. Resolve backup expiry within the same hour before emitting the snapshot. Bound rounds by the number of nodes and utility groups; track newly affected groups monotonically within an hour to terminate cycles. Record immediate causal node and edge IDs, ordered by descending weight then ID. Direct outages have wave 0; dependency effects use 1 + the largest causal provider wave, with first-arrival wave retained to prevent cyclic cause chains. Preserve causal references in snapshots for inspector traversal. Backup takes display precedence over degraded; its capacity still reflects other reductions.

Total residents are the sum of `populationServed` on shelter nodes only. The field represents unique people residing at each shelter. Impacted population sums residents of degraded, backup or failed shelters once per hour, so the result cannot exceed total residents. Other facility counts track service disruptions independently. Non-shelter population metadata is retained for existing imports but excluded from all population metrics. Mitigation comparisons use the same selected hour. A saved node is failed before and nonfailed after. Population protected is baseline impacted population minus mitigated impacted population, floored at zero.

## Criticality and mitigation

Sweep each node as the sole failed outage without mitigations; inspect hour 12. Exclude the injected node from downstream count and population. Count downstream failed nodes, sum residents in downstream failed shelters, and count direct outgoing edges for fan-out. Score = downstream count + downstream population / 1000 + fan-out. Sort descending score, then ID. Expose score components.

Deploy Mobile Backup adds 12 hours to the selected node's power backup duration. Add Redundant Link adds a validated hard link from a different provider of the selected utility to the selected node. Offer existing matching providers as choices, excluding self and existing links. Recompute baseline and mitigated runs on every change. Toggle or remove mitigations independently.

## Earth overview and visual theme

The default route opens a headerless rotating particle globe. Project a locally bundled Natural Earth global land mask with SVG particles. Land particles are brighter than ocean particles. A circular hover blackout dims and shrinks land particles, with a soft edge and a gradually contracting radius. Fade out on pointer exit. Arrow keys move the preview and Escape clears it. Respect reduced-motion preferences by stopping automatic rotation. The Get started button opens the simulator at `#simulator`; its navigation returns to `#earth`. Keep the simulation disclaimer visible on both pages.

Use charcoal surfaces, subdued blue ambient lighting and teal controls throughout. The synthetic city map uses a bundled topographic texture, illustrative roads and water. No imagery or boundary requests occur at runtime.

## Isometric view

Use a 7×7 SVG grid. Project grid coordinates with `x=(gx-gy)*tileW`, `y=(gx+gy)*tileH`; use tileW=32, tileH=16 SVG units as half-dimensions. Place the shared preset slots in a spacious coastal layout, with power facilities on the western industrial edge and shelters clustered with water, telecom and healthcare facilities toward the east. Additional logical slots occupy an eastern expansion. Draw continuous textured land, a western coastline, an eastern mountain range, utility links and buildings. The terrain boundary expands to contain custom expansion slots. Clamp map panning to the terrain extent. Shelters use small house silhouettes. Transit facilities use a compact monochrome train silhouette. Keep the logical grid for editing and render without visible grid lines. Support mouse drag panning, wheel zoom and reset. The minimum zoom is the default cluster view, with an adjusted fit when the inspector is open. Building selection opens inspection; outages are injected through the inspector. Use distinct sector silhouettes and show backup countdowns and failure waves. Supplier focus displays only the selected supplier’s direct outgoing links, dims unrelated facilities and colors disruption warnings by utility. Active links carry tiny directional white glowing dots; failed links are dull and translucent and stop flowing. Support keyboard selection, zoom, reset, utility filters, a network show/hide toggle and reduced motion.

## Presets

Coastal Cyclone District uses the following exact coordinates. Zones correspond to grid rows 0, 2, 4 and 6. Columns are ID, name, sector, zone, x, y, population, backup hours, capacity.

| ID | Name | Sector | Zone | X | Y | Population | Backup | Capacity |
|---|---|---|---|---:|---:|---:|---:|---:|
| P1 | North Substation | power | North | 0 | 0 | 12000 | 0 | 100 |
| W1 | North Water Plant | water | North | 2 | 0 | 9000 | 4 | 100 |
| R1 | North Transit Hub | transport | North | 4 | 0 | 5000 | 2 | 100 |
| H1 | North Hospital | healthcare | North | 6 | 0 | 3500 | 8 | 100 |
| P2 | Central Substation | power | Central | 0 | 2 | 15000 | 0 | 120 |
| T1 | Central Exchange | telecom | Central | 2 | 2 | 11000 | 4 | 100 |
| H2 | Central Hospital | healthcare | Central | 4 | 2 | 4500 | 6 | 120 |
| W2 | South Pump Station | water | South | 0 | 4 | 8500 | 3 | 90 |
| R2 | South Bridge Hub | transport | South | 2 | 4 | 6000 | 2 | 90 |
| H3 | South Hospital | healthcare | South | 4 | 4 | 3000 | 4 | 90 |
| S1 | South Shelter | shelter | South | 6 | 4 | 1800 | 2 | 70 |
| P3 | Coastal Substation | power | Coastal | 0 | 6 | 10000 | 0 | 100 |
| W3 | Coastal Water Plant | water | Coastal | 2 | 6 | 7000 | 3 | 90 |
| T2 | Coastal Exchange | telecom | Coastal | 4 | 6 | 6500 | 3 | 90 |
| S2 | Coastal Shelter | shelter | Coastal | 6 | 6 | 2200 | 2 | 70 |
| S3 | Civic Relief Shelter | shelter | Central | 4 | 1 | 1400 | 3 | 70 |
| S4 | Harbor Relief Shelter | shelter | Coastal | 5 | 3 | 1600 | 3 | 80 |

Preset 1 edges below are exact. Columns are source, target, type, impact, weight. Edge ID = source + '-' + target + '-' + type.

| Source | Target | Type | Impact | Weight |
|---|---|---|---|---:|
| P1 | W1 | power | hard | 0.9 |
| P1 | T1 | power | hard | 0.8 |
| P1 | H1 | power | hard | 1.0 |
| P1 | R1 | power | hard | 0.8 |
| P2 | W2 | power | hard | 0.9 |
| P2 | T1 | power | hard | 0.8 |
| P2 | H2 | power | hard | 1.0 |
| P2 | S1 | power | partial | 0.6 |
| P2 | R2 | power | hard | 0.8 |
| P3 | W3 | power | hard | 1.0 |
| P3 | T2 | power | hard | 0.9 |
| P3 | S2 | power | hard | 0.9 |
| W1 | H1 | water | hard | 1.0 |
| W1 | S1 | water | partial | 0.5 |
| W2 | H2 | water | partial | 0.6 |
| W2 | H3 | water | hard | 1.0 |
| W3 | S2 | water | hard | 0.9 |
| W3 | H3 | water | partial | 0.5 |
| T1 | H1 | telecom | partial | 0.5 |
| T1 | H2 | telecom | partial | 0.6 |
| T2 | H3 | telecom | partial | 0.5 |
| T2 | S2 | telecom | partial | 0.5 |
| R1 | H1 | transport | partial | 0.5 |
| R1 | S1 | transport | partial | 0.5 |
| R2 | H3 | transport | partial | 0.6 |
| R2 | S2 | transport | partial | 0.5 |
| P2 | S3 | power | hard | 0.9 |
| W2 | S3 | water | hard | 0.8 |
| T1 | S3 | telecom | partial | 0.5 |
| P3 | S4 | power | hard | 0.9 |
| W3 | S4 | water | hard | 0.9 |
| T2 | S4 | telecom | partial | 0.5 |

Metro Flood Corridor uses the same 17 distinct grid slots and sector mix with renamed facilities and adjusted populations. Make the low-lying pump station and bridge the scenario bottlenecks. Use 28–32 valid links, including power to the pump and transport links from the bridge to hospitals and shelters. Define and test its complete data in phase 1.

## UI and acceptance

The simulator fills the browser window with the city map. A floating top timeline provides playback and hour selection. On desktop, a translucent right column occupies roughly a quarter of the viewport and contains demo scenario and custom controls, live population and facility counts, outage origins, and links to analysis and editing. The interface uses white frosted-glass panels with dark text. A building selection opens a dismissible translucent inspector along the bottom, approximately one quarter of the screen height. Responsive layouts stack these controls. Scenarios include North Substation Strike (P1 failed), Coastal Surge (P3 and W3 failed), Flash Floods (W2 and R2 failed with a synthetic floodwater overlay), Reset Grid (clear outages and mitigations), and Custom scenario (start with a clean grid and inject outages). Inspector supports failed/degraded injection and restore, cause chains, and mitigation comparisons. The optional judge guide highlights each real control with an arrow and advances when the judge completes the interaction, from selecting a scenario through mitigation and impact review. Keep the simulation disclaimer visible.

Editor adds facilities to free cells and suggests links from matching-zone utility providers, then nearest providers of each relevant utility if needed. Allow explicit link addition/deletion and validated JSON import/export. Select a free cell automatically when adding a facility; report a full grid clearly. Reset viewport on city replacement. The standard demo uses Coastal Cyclone District without a preset selector.

Acceptance: deterministic snapshots; simultaneous outages; hard/partial and redundant supply behavior; exact backup expiry and same-hour downstream propagation; inspectable cause chains; reproducible criticality ranking and mitigation deltas; 17 nonoverlapping nodes per preset; usable layer filters, zoom, playback, editor and import validation; production build and tests pass without network access at runtime.
