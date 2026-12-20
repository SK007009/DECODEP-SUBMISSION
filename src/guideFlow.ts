export const guideSteps = [
  { id: 'scenario', title: 'Start a disaster', message: 'Select North Substation Strike to introduce a power outage.' },
  { id: 'timeline', title: 'Advance time', message: 'Press Play or move the slider to Hour 4. Watch backup power expire.' },
  { id: 'inspect', title: 'Inspect the water plant', message: 'Select the highlighted North Water Plant (W1) to inspect its status.' },
  { id: 'causes', title: 'Trace the failure', message: 'Open Causes to see why the water plant failed.' },
  { id: 'whatif', title: 'Find a mitigation', message: 'Open What-if to test how backup could keep the plant running.' },
  { id: 'backup', title: 'Deploy backup', message: 'Enable Deploy Backup (+12h) and compare the facilities saved.' },
  { id: 'impact', title: 'Review city impact', message: 'Open Cascade impact to see the effects across the 24-hour timeline.' },
  { id: 'done', title: 'Walkthrough complete', message: 'You have simulated an outage, traced its cascade and tested a mitigation.' },
] as const

export type GuideStep = typeof guideSteps[number]['id']

export function advanceGuide(current: GuideStep, completed: GuideStep): GuideStep {
  if (current !== completed) return current
  const index = guideSteps.findIndex(step => step.id === current)
  return guideSteps[Math.min(index + 1, guideSteps.length - 1)].id
}
