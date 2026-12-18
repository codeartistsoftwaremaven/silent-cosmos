import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('test-results', { recursive: true })
const base = process.env.GAME_URL || 'http://127.0.0.1:4186/'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(18000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  const btn = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
  const click = async (name) => btn(name).click()
  const shot = async (name) => {
    await p.waitForTimeout(850)
    await p.screenshot({ path: 'test-results/' + name + '.jpg', type: 'jpeg', quality: 92 })
    console.log('截图', name)
  }
  const size = async (width, height) => p.setViewportSize({ width, height })
  const seed = async (full = true, code = '702451') => {
    await click('新的旅程')
    if (!full) await click(/初次接触/)
    await p.getByLabel('星图种子').fill(code)
    await click('进入星海')
  }
  await size(1366, 768)
  await p.goto(base, { waitUntil: 'networkidle', timeout: 75000 })

  await seed()
  await click(/回复信号/)
  assert.match(await p.locator('.next-task').innerText(), /决定是否保持静默/)
  assert.match(await p.locator('.turn-actions').innerText(), /发送定向信号/)
  assert.equal(await p.getByText('待下令').count(), 0)
  await shot('bridge-1366')
  const resources = async () => [
    await p.locator('.status').innerText(),
    await p.locator('.clock-readout').innerText(),
  ]
  const before = await resources()
  await click('去星图选目标')
  const pins = p.locator('.map-pin')
  const destinations = p.locator('.destination')
  await shot('map-1366')
  assert.equal(await pins.count(), 3)
  assert.equal(await destinations.count(), 3)
  const first = await destinations.first().locator('strong').innerText()
  const far = await destinations.last().locator('strong').innerText()
  const reply = parseInt(await destinations.first().locator('em').innerText(), 10)
  const center = async (el) => {
    const { x, y, width, height } = await el.boundingBox()
    return [x + width / 2, y + height / 2]
  }
  await destinations.last().hover()
  assert((await p.locator('.plot-tip').innerText()).includes(far))
  await shot('map-hover')
  const origin = await center(p.locator('.home-handle'))
  const remote = await center(pins.last())
  await p.mouse.move(...origin)
  await p.mouse.down()
  await p.mouse.move(...remote, { steps: 10 })
  await p.mouse.up()
  await p.locator('.launch-bar').waitFor()
  assert((await p.locator('.launch-bar').innerText()).includes(far))
  assert.match(await p.locator('.plot-panel').innerText(), /25 科研/)
  assert.deepEqual(await resources(), before)
  await shot('course-1366')
  await click('星系详情')
  await click('返回星图行动')
  assert((await p.locator('.launch-bar').innerText()).includes(far))
  assert.deepEqual(await resources(), before)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(800)
  await pins.first().click()
  assert((await p.locator('.launch-bar').innerText()).includes(first))
  assert.deepEqual(await resources(), before)
  await p.locator('.dispatch').click()
  await p.locator('.tracking').waitFor()
  await shot('tracking-1366')
  assert.match(await p.locator('.clock-readout').innerText(), /0 \/ 2/)
  await click('指挥台')
  assert.match(await p.locator('.next-task').innerText(), /推进到 2410 年/)
  for (let y = 2400; y < reply; y += 10) {
    assert.equal(await p.locator('.scan-result').count(), 0)
    await click('推进 10 年')
  }
  await p.locator('.scan-result').waitFor()
  assert.match(await p.locator('.scan-result').innerText(), /物质 \+20/)
  await shot('report-1366')
  await p.locator('.scan-result').click()
  assert((await p.locator('.launch-bar').innerText()).includes(first))
  assert.match(await p.locator('.intel-strip').innerText(), /丰度/)
  assert.match(await p.locator('.dispatch').innerText(), /采矿船|发送定向信号/)
  await shot('industry-1366')
  await p.locator('.dispatch').click()
  await p.locator('.tracking').waitFor()
  await size(390, 844)
  await click('星图行动')
  await shot('map-phone')
  assert.equal(await pins.count(), 3)
  await pins.nth(1).click()
  await shot('course-phone')
  for (const locator of ['.plot-panel', '.launch-bar', '.command-dock']) {
    assert(await p.locator(locator).evaluate((el) => el.scrollWidth <= el.clientWidth), locator)
  }
  await p.locator('.dispatch').click()
  await p.locator('.tracking').waitFor()
  await size(320, 568)
  await click('星图行动')
  await shot('map-small')
  assert(await p.locator('.plot-panel').evaluate((el) => el.scrollWidth <= el.clientWidth))
  assert.deepEqual(errors, [])
  console.log('通过星图派遣、回传、后续行动和移动版交互')
} finally {
  await browser.close()
}
