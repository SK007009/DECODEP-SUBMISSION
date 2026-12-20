import { describe, expect, it } from 'vitest'
import { advanceGuide, guideSteps, type GuideStep } from './guideFlow'

describe('interactive judge guide', () => {
  it('advances only when the highlighted step has been completed', () => {
    expect(advanceGuide('scenario', 'backup')).toBe('scenario')
    expect(advanceGuide('causes', 'whatif')).toBe('causes')
    let current: GuideStep = 'scenario'
    for (const step of guideSteps.slice(0, -1)) current = advanceGuide(current, step.id)
    expect(current).toBe('done')
    expect(advanceGuide('done', 'done')).toBe('done')
  })
})
