# CascadeTwin

**DIS04 · Smart Disaster Infrastructure Dependency Analyzer**

CascadeTwin is a client-side preparedness simulator for exploring how disruptions to power, water, telecom and transport affect hospitals, shelters and other essential services. All city data is synthetic. It is unsuitable for live emergency guidance.

## Run locally

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The Earth overview is the landing page. Use Open city simulator to open the synthetic network. For production, run `npm run build` and `npm run preview`.

Move the pointer over the map to preview a soft circular blackout. Focus the map and use arrow keys to move the preview, or Escape to clear it. These previews are illustrative and do not affect the city simulation.

```sh
npm run test
npm run audit:layout
```

The layout audit requires an installed Chromium browser. It detects Chrome or Edge on Windows and Chromium on Linux. Set `BROWSER_PATH` to use another executable.

## Architecture

- **React + TypeScript + Vite** provide the dashboard and local application state.
- **`src/engine/`** contains pure simulation, validation, presets, criticality scoring, editor helpers and isometric projection.
- **SVG** renders the 7×7 city, utility flows, facility states and blast-radius highlights.
- **Recharts** plots hourly status counts and affected population. The chart loads on demand.
- **Tailwind CSS and local CSS** style the interface. Lucide supplies icons.
- **Vitest** covers engine behavior and state transitions. The Playwright layout audit checks rendered labels and controls.

## Imagery and boundaries

Night imagery is a cropped, color-adjusted view of [NASA Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Credit NASA Earth Observatory / Joshua Stevens, using Suomi NPP VIIRS data from Miguel Román, NASA GSFC. The outline uses [Natural Earth](https://www.naturalearthdata.com/) India-view attributes, including claimed areas. Territorial boundaries are disputed and the depiction is illustrative. The city terrain is procedurally generated.

Assets are bundled locally. `scripts/prepare-earth.py` regenerates them with Pillow and NumPy from the NASA 3 km JPEG and Natural Earth 10 m admin-0 countries and disputed-areas GeoJSON placed in `.asset-work/black-marble.jpg`, `.asset-work/countries.geojson` and `.asset-work/disputed.geojson`.

No backend, external APIs or runtime network access are required. JSON import and export operate locally. Saving network edits clears active what-if mitigations.

## Cascade math

The engine evaluates hours 0–24 in synchronous failure rounds. A failed provider removes supply. A hard utility group is lost when all its providers fail. Losing one redundant provider or a partial dependency degrades capacity by 45% per affected utility type. Multiple affected types multiply capacity by 0.55 each. A direct degraded outage adds another factor of 0.55.

Hard non-power loss fails immediately. Hard power loss starts the node's backup clock. At expiry the node fails and downstream effects propagate in the same hour. Direct failures bypass backup. Cause links and wave numbers record the first failure path.

Total population counts unique residents housed in shelters (7,000 in the standard demo). Affected population counts residents of shelters with failed, degraded or backup status. Other facilities contribute to facility impact counts. Criticality uses a single-node failure sweep at hour 12, scoring downstream failures + residents in downstream failed shelters / 1,000 + outgoing link count. Backup mitigation adds 12 hours; redundant links add an alternate hard provider. Comparisons use the selected hour.

## 60-second demo

1. **0–15s:** Use the judge walkthrough to load North Substation Strike. Scrub from hour 0 to 4 and watch backup expire.
2. **15–30s:** Inspect North Water Plant and follow its cause chain. Select a Critical Nodes row to highlight its hour-12 blast radius.
3. **30–45s:** Select North Water Plant and toggle Deploy Backup (+12h). Compare affected population and nodes saved.
4. **45–60s:** Open Cascade Impact to see the hourly chart. Open Edit Network to add a facility or import JSON.

## Safety

**SIMULATION ONLY — Synthetic data for preparedness modeling. Not for live emergency guidance.**

See `SPEC.md` for the complete model and `TASKS.md` for implementation status.
