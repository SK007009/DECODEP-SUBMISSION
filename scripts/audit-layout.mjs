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
    await page.screenshot({ path: join(output, 'earth-landing-' + width + '.png') })
    const box = await map.boundingBox()
    if (!box) throw new Error('Missing Earth map bounds')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForFunction(() => Number(document.querySelector('#blackout-overlay')?.getAttribute('opacity')) > .9)
    const firstX = await page.locator('#blackout-gradient').getAttribute('cx')
    await page.mouse.move(box.x + box.width * .6, box.y + box.height * .55)
    await page.waitForFunction(x => document.querySelector('#blackout-gradient')?.getAttribute('cx') !== x, firstX)
    if (width === 1280) await page.screenshot({ path: join(output, 'earth-blackout-preview.png') })
    await page.mouse.move(5, 5)
    await page.waitForFunction(() => Number(document.querySelector('#blackout-overlay')?.getAttribute('opacity')) < .01)
    await map.focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => Number(document.querySelector('#blackout-overlay')?.getAttribute('opacity')) > .9)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Open city simulator' }).click()
    await page.locator('.map-label').first().waitFor()
    await page.screenshot({ path: join(output, 'cascade-twin-' + width + '.png') })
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

    await page.getByRole('button', { name: 'Judge guide' }).click()
    await page.getByRole('button', { name: 'Load North strike' }).click()
    await page.getByRole('button', { name: 'Inspect water plant' }).click()
    await page.getByRole('button', { name: 'Deploy backup', exact: true }).click()
    for (const tab of ['Details', 'Causes', 'What-if']) {
      await page.getByRole('button', { name: tab, exact: true }).click()
      const overflow = await page.locator('.immersive-inspector').evaluate(el => el.scrollHeight > el.clientHeight + 1)
      if (overflow) errors.push('Inspector overflow at ' + width + ' in ' + tab)
    }
    await page.screenshot({ path: join(output, 'inspector-' + width + '.png') })
    if (!(await page.locator('.delta').textContent())?.includes('+2 nodes saved')) errors.push('Guide mitigation failed')
    await page.getByRole('button', { name: 'Finish', exact: true }).click()
    await page.getByRole('button', { name: 'Judge guide' }).click()
    if (await page.locator('.immersive-guide').count()) await page.getByRole('button', { name: 'Judge guide' }).click()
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
      for (const scenario of ['reset', 'north', 'surge']) {
        await page.getByRole('button', { name: { reset: 'Reset Grid', north: 'North Substation Strike', surge: 'Coastal Surge' }[scenario], exact: true }).click()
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
