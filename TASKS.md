# Implementation checklist

## Phase 1 — Data and engine
- [x] Scaffold Vite, React, TypeScript, Tailwind, Lucide, Recharts and Vitest.
- [x] Implement types, validation and both synthetic presets.
- [x] Implement hourly propagation, backup clocks, causes and population.
- [x] Implement criticality sweep and mitigation comparison.
- [x] Test redundancy, partial loss, simultaneous outages, expiry, cycles, ranking and preset validity.
- [x] Verify `npm run test` and `npm run build`.

## Phase 2 — City and controls
- [x] Build SVG projection, ground, sector buildings and state styling.
- [x] Add utility links, layer filters, selection and viewport controls.
- [x] Add scenario buttons, inspector, outage/restore and hour playback.
- [x] Test projection and core UI state transitions.
- [x] Verify `npm run test` and `npm run build`.

## Phase 3 — Analysis and editing
- [x] Add timeline, impact charts and criticality ranking.
- [x] Add mitigation toggles, provider selection and live deltas.
- [x] Add facility/link editor with suggestions and JSON import/export.
- [x] Test editor validation, mitigation and chart data derivation.
- [x] Verify `npm run test` and `npm run build`.

## Phase 4 — Polish and acceptance
- [x] Check responsive layout, keyboard interaction and reduced motion.
- [x] Check both presets and all scenarios through hours 0–24.
- [x] Verify persistent simulation disclaimer and offline runtime.
- [x] Run acceptance tests and fix regressions.
- [x] Verify `npm run test` and `npm run build`.
