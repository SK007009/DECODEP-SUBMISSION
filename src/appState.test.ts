import { describe, expect, it } from 'vitest'
import { createState, reducer } from './appState'
import { simulate, project } from './engine'

describe('simulation controls', () => {
  it('starts a clean custom scenario and allows arbitrary facility failures', () => {
    const demo = reducer(createState(), { type: 'scenario', scenario: 'surge' })
    const custom = reducer(demo, { type: 'custom' })
    expect(custom).toMatchObject({ scenario: null, outages: [], hour: 0, playing: false })
    expect(reducer(custom, { type: 'outage', id: 'H1', status: 'failed' }).outages)
      .toEqual([{ nodeId: 'H1', status: 'failed' }])
  })
  it('loads scenarios, supports multiple outages and resets', () => {
    const initial = createState()
    const surge = reducer(initial, { type: 'scenario', scenario: 'surge' })
    expect(surge.outages.map(o => o.nodeId)).toEqual(['P3', 'W3'])
    const reset = reducer(surge, { type: 'scenario', scenario: 'reset' })
    expect(reset.outages).toEqual([])
    expect(reset.hour).toBe(0)
    expect(initial.outages).toEqual([])
  })
  it('loads a flash flood that disables the lowland pump and transit hub', () => {
    const state = reducer(createState(), { type: 'scenario', scenario: 'flood' })
    expect(state.outages.map(o => o.nodeId)).toEqual(['W2', 'R2'])
    expect(state).toMatchObject({ scenario: 'flood', hour: 0, playing: false })
    const hour = simulate(state.city, state.outages, [])[0]
    expect(hour.nodes.find(n => n.nodeId === 'S3')?.status).toBe('failed')
    expect(hour.impactedPopulation).toBeGreaterThan(0)
    expect(reducer(state, { type: 'scenario', scenario: 'reset' }).outages).toEqual([])
  })
  it('inspects, injects, changes and restores direct outages', () => {
    const selected = reducer(createState(), { type: 'select', id: 'H1' })
    const failed = reducer(selected, { type: 'outage', id: 'H1', status: 'failed' })
    const degraded = reducer(failed, { type: 'outage', id: 'H1', status: 'degraded' })
    expect(degraded.outages).toEqual([{ nodeId: 'H1', status: 'degraded' }])
    expect(reducer(degraded, { type: 'restore', id: 'H1' }).outages).toEqual([])
    expect(reducer(selected, { type: 'select', id: 'missing' })).toBe(selected)
  })
  it('plays through hour 24, stops, replays and pauses on scrubbing', () => {
    let state = reducer(createState(), { type: 'play' })
    for (let i = 0; i < 24; i++) state = reducer(state, { type: 'tick' })
    expect(state).toMatchObject({ hour: 24, playing: false })
    state = reducer(state, { type: 'play' })
    expect(state).toMatchObject({ hour: 0, playing: true })
    state = reducer(state, { type: 'hour', hour: 30 })
    expect(state).toMatchObject({ hour: 24, playing: false })
    expect(reducer(state, { type: 'tick' })).toBe(state)
  })
  it('resets state when switching presets', () => {
    const state = reducer(reducer(createState(), { type: 'scenario', scenario: 'north' }), { type: 'preset', preset: 'metro' })
    expect(state).toMatchObject({ preset: 'metro', hour: 0, outages: [], playing: false })
    expect(state.city.name).toBe('Metro Flood Corridor')
  })
})
describe('map projection and snapshots', () => {
  it('projects all grid slots distinctly and follows the specified axes', () => {
    const points = Array.from({ length: 49 }, (_, i) => project(i % 7, Math.floor(i / 7)))
    expect(new Set(points.map(p => p.x + ',' + p.y)).size).toBe(49)
    expect(project(1, 0)).toEqual({ x: 32, y: 16 })
    expect(project(0, 1)).toEqual({ x: -32, y: 16 })
  })
  it('updates map status from the selected hour', () => {
    const state = reducer(createState(), { type: 'scenario', scenario: 'north' })
    const hours = simulate(state.city, state.outages, [])
    expect(hours[0].nodes.find(n => n.nodeId === 'W1')?.status).toBe('backup')
    expect(hours[4].nodes.find(n => n.nodeId === 'W1')?.status).toBe('failed')
  })
})
