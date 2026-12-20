import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const output = join(process.cwd(), 'artifacts', 'layout')
mkdirSync(output, { recursive: true })
const executablePath = [process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => p && existsSync(p))
if (!executablePath) throw new Error('Set BROWSER_PATH to an installed Chromium browser executable')
const server = await createServer({ server: { host: '127.0.0.1', port: 5181, strictPort: true } })
await server.listen()
let browser
const errors = []
let cases = 0
try {
  browser = await chromium.launch({ executablePath, headless: true })
  for (const { width, height } of [{ width: 1280, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', error => errors.push(String(error)))
    page.on('request', request => {
      const url = request.url()
      if (!url.startsWith('http://127.0.0.1:5181/') && !url.startsWith('data:')) errors.push('External request: ' + url)
    })
    await page.goto('http://127.0.0.1:5181')
    const map = page.locator('.earth-map')
    await map.waitFor()
    if (await page.locator('.earth-page .topbar').count()) errors.push('Landing header remains')
    await page.waitForFunction(() => document.querySelector('.earth-map')?.hasAttribute('data-rotation'))
    const startRotation = await map.getAttribute('data-rotation')
    await page.waitForFunction(start => document.querySelector('.earth-map')?.getAttribute('data-rotation') !== start, startRotation)
    await page.screenshot({ path: join(output, 'earth-landing-' + width + '.png') })
    const center = await map.evaluate(el => {
      const point = new DOMPoint(340, 340).matrixTransform(el.getScreenCTM())
      return { x: point.x, y: point.y }
    })
    await page.mouse.move(center.x, center.y)
    await page.waitForFunction(() => Number(document.querySelector('.earth-map')?.getAttribute('data-blackout-strength')) > .85)
    const firstRadius = Number(await map.getAttribute('data-blackout-radius'))
    await page.waitForFunction(radius => Number(document.querySelector('.earth-map')?.getAttribute('data-blackout-radius')) < radius - 5, firstRadius)
    if (width === 1280) await page.screenshot({ path: join(output, 'earth-blackout-preview.png') })
    await page.mouse.move(5, 5)
    await page.waitForFunction(() => Number(document.querySelector('.earth-map')?.getAttribute('data-blackout-strength')) < .01)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const fixedRotation = await map.getAttribute('data-rotation')
    await page.waitForTimeout(100)
    if (await map.getAttribute('data-rotation') !== fixedRotation) errors.push('Reduced motion globe still rotates')
    await map.focus()
    await page.keyboard.press('ArrowLeft')
    await page.waitForFunction(() => Number(document.querySelector('.earth-map')?.getAttribute('data-blackout-strength')) > .85)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => Number(document.querySelector('.earth-map')?.getAttribute('data-blackout-strength')) < .01)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.getByRole('button', { name: 'Get started' }).click()
    await page.locator('.map-label').first().waitFor()
    await page.screenshot({ path: join(output, 'gridfall-' + width + '.png') })
    if (!(await page.locator('.mountain-range').count())) errors.push('Missing mountain boundary')
    if (await page.getByRole('button', { name: 'Fail on click' }).count()) errors.push('Fail-on-click mode remains')
    if (!(await page.getByRole('button', { name: 'Zoom out' }).isDisabled())) errors.push('Default fit is not the minimum zoom')
    const citySvg = page.locator('.city-svg')
    const cityBox = await citySvg.boundingBox()
    const beforePan = await page.locator('.city-building').first().boundingBox()
    await page.mouse.move(cityBox.x + cityBox.width * .07, cityBox.y + cityBox.height * .6)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(cityBox.x + cityBox.width * .12, cityBox.y + cityBox.height * .65, { steps: 5 })
    await page.mouse.up({ button: 'middle' })
    const afterPan = await page.locator('.city-building').first().boundingBox()
    if (Math.abs(afterPan.x - beforePan.x) < 10) errors.push('Map pan did not move buildings')
    await page.getByRole('button', { name: 'Reset zoom' }).click()
    await page.mouse.move(cityBox.x + cityBox.width * .15, cityBox.y + cityBox.height * .6)
    await page.mouse.wheel(0, -100)
    await page.waitForFunction(w => document.querySelector('.city-building').getBoundingClientRect().width > w, beforePan.width)
    await page.getByRole('button', { name: 'Reset zoom' }).click()

    const controls = page.locator('.map-toolbar > *')
    const controlBoxes = await controls.evaluateAll(els => els.map(el => el.getBoundingClientRect().top))
    if (controlBoxes.some(top => Math.abs(top - controlBoxes[0]) > 1)) errors.push('Map controls are not aligned')
    await page.getByRole('button', { name: 'Hide networks' }).click()
    if (await page.locator('.utility-edge').count()) errors.push('Hidden networks still render')
    if (await page.locator('.city-building').count() !== 17) errors.push('Hiding networks removed buildings')
    await page.getByRole('button', { name: 'Show networks' }).click()
    if (!(await page.locator('.utility-edge').count())) errors.push('Networks did not reappear')
    const guideToggle = page.getByRole('button', { name: 'Judge guide', exact: true })
    const guide = page.locator('.judge-spotlight')
    await guideToggle.click()
    await page.locator('.judge-target-ring').waitFor()
    await guideToggle.click()
    await guide.waitFor({ state: 'detached' })
    await guideToggle.click()
    await guide.locator('.judge-target-ring').waitFor()
    if (width === 1280) await page.screenshot({ path: join(output, 'guide-scenario.png') })
    await page.getByRole('button', { name: 'North Substation Strike', exact: true }).click()
    await page.locator('.judge-spotlight[data-step="timeline"]').waitFor()
    await page.getByRole('slider', { name: 'Simulation hour' }).fill('4')
    await page.locator('.judge-spotlight[data-step="inspect"]').waitFor()
    await page.getByRole('button', { name: /North Water Plant, failed/ }).click()
    await page.locator('.judge-spotlight[data-step="causes"]').waitFor()
    await page.getByRole('button', { name: 'Causes', exact: true }).click()
    await page.locator('.judge-spotlight[data-step="whatif"]').waitFor()
    await page.getByRole('button', { name: 'What-if', exact: true }).click()
    await page.locator('.judge-spotlight[data-step="backup"]').waitFor()
    if (width === 1280) await page.screenshot({ path: join(output, 'guide-backup.png') })
    await page.getByRole('button', { name: /Deploy Backup/ }).click()
    await page.locator('.judge-spotlight[data-step="impact"]').waitFor()
    for (const tab of ['Details', 'Causes', 'What-if']) {
      await page.getByRole('button', { name: tab, exact: true }).click()
      const overflow = await page.locator('.immersive-inspector').evaluate(el => el.scrollHeight > el.clientHeight + 1)
      if (overflow) errors.push('Inspector overflow at ' + width + ' in ' + tab)
    }
    await page.screenshot({ path: join(output, 'inspector-' + width + '.png') })
    if (!(await page.locator('.delta').textContent())?.includes('+2 nodes saved')) errors.push('Guide mitigation failed')
    await page.getByRole('button', { name: 'Cascade impact', exact: true }).click()
    await page.locator('.judge-spotlight[data-step="done"]').waitFor()
    await page.getByRole('button', { name: 'Finish', exact: true }).click()
    await guide.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Close analysis' }).click()
    await page.getByRole('button', { name: 'Close building details' }).click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('input[type=range]').focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('.hour-readout')?.textContent?.includes('01 / 24'))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    {
      const preset = 'coastal'
      if (await page.getByLabel('City preset').count()) errors.push('Preset selector remains')
      if (!(await page.getByText('Total shelter residents').locator('..').textContent()).includes('7,000')) errors.push('Wrong resident total')
      for (const scenario of ['reset', 'north', 'surge', 'flood']) {
        await page.getByRole('button', { name: { reset: 'Reset Grid', north: 'North Substation Strike', surge: 'Coastal Surge', flood: 'Flash Floods' }[scenario], exact: true }).click()
        if (scenario === 'flood' && !(await page.locator('.flash-flood-zone').count())) errors.push('Missing flood visualization')
        for (let hour = 0; hour <= 24; hour++) {
          await page.locator('input[type=range]').evaluate((el, value) => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(value))
            el.dispatchEvent(new Event('input', { bubbles: true }))
            el.dispatchEvent(new Event('change', { bubbles: true }))
          }, hour)
          await page.waitForFunction(h => document.querySelector('.hour-readout')?.textContent?.includes(String(h).padStart(2, '0') + ' / 24'), hour)
          const result = await page.evaluate(() => {
            const labels = [...document.querySelectorAll('.map-label')].map(el => el.getBoundingClientRect())
            const overlaps = []
            for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
              const a = labels[i], b = labels[j]
              if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5) overlaps.push([i, j])
            }
            const header = document.querySelector('.header-disclaimer').getBoundingClientRect()
            const svg = document.querySelector('.city-svg').getBoundingClientRect()
            return { overlaps, horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
              disclaimerVisible: header.width > 0 && header.top >= 0 && header.bottom <= innerHeight,
              labels: labels.length, clipped: labels.some(r => r.left < svg.left || r.right > svg.right || r.top < svg.top || r.bottom > svg.bottom) }
          })
          if (result.overlaps.length || result.horizontalOverflow || !result.disclaimerVisible || result.clipped || result.labels !== 17)
            errors.push(JSON.stringify({ width, preset, scenario, hour, ...result }))
          cases++
        }
      }
    }
    await page.getByRole('button', { name: 'Reset Grid', exact: true }).click()
    await page.getByRole('button', { name: /North Substation, operational/ }).click()
    if (await page.locator('.utility-edge:not([data-source="P1"])').count()) errors.push('Unselected supplier edges visible')
    if (await page.locator('.supply-dot').count() === 0) errors.push('Missing live supply dots')
    await page.getByRole('button', { name: 'Fail', exact: true }).click()
    await page.locator('input[type=range]').fill('4')
    if (await page.locator('.supply-dot').count() !== 0) errors.push('Failed supplier still flowing')
    if (!(await page.locator('.utility-edge[data-status=down]').count())) errors.push('Missing disabled links')
    if (await page.locator('.supplier-warning').count() === 0) errors.push('Missing supplier warnings')
    await page.getByRole('button', { name: 'Cascade impact', exact: true }).click()
    await page.locator('.recharts-wrapper').waitFor()
    await page.getByRole('button', { name: 'Critical nodes', exact: true }).click()
    await page.locator('.critical-table tbody button').first().click()
    await page.getByRole('button', { name: 'Edit network' }).click()
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.close()
  }
  if (errors.length) throw new Error(errors.slice(0, 10).join('\n'))
  process.stdout.write('Passed ' + cases + ' layout checks and supplier interaction checks. Screenshots: ' + output + '\n')
} finally {
  await browser?.close()
  await server.close()
}
