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
  await click(/暂时忽略/)
  await click('战局')
  const fronts = p.locator('.battle-dest')
  assert.equal(await fronts.count(), 0)
  assert.equal(await p.locator('.war-score,.pledge,.map-pin').count(), 0)
  assert.match(await p.locator('.war-panel').innerText(), /尚未收到/)
  await shot('fog')
  await click('推进 10 年')
  assert.equal(await fronts.count(), 1)
  await click('推进 10 年')
  assert.equal(await fronts.count(), 2)
  await shot('war')
  await p.locator('.map-pin').last().click()
  await click('星环联约')
  await shot('front')
  await click(/派出增援/)
  assert.match(await p.locator('.sortie').innerText(), /太阳系/)
  await click('中立旁观')
  assert(await btn(/派观测舰/).isDisabled())
  await click('返回战线')
  await fronts.first().click()
  await click(/派观测舰/)
  assert.match(await p.locator('.sortie').innerText(), /观测舰/)
  await click('商队交易')
  await click('燃料舱')
  assert(await btn('燃料舱').isDisabled())
  await click('委托侦察')
  await shot('market')
  await click('星图行动')
  await click('在途')
  await p.locator('.destination').first().click()
  assert.match(await p.locator('.tracking').innerText(), /商队侦察/)
  for (let i = 0; i < 8; i++) {
    await click('推进 10 年')
    if (await p.locator('.desk-notice').filter({ hasText: '部署护航' }).count()) break
  }
  assert.match(await p.locator('.offer-content h2').innerText(), /护航/)
  await p.locator('.desk-notice').filter({ hasText: '部署护航' }).click({ timeout: 3000 })
  await shot('raid')
  await click('指挥台')
  await click('采纳建议')
  await click('战局')
  await p.locator('.raid.guarded').waitFor()
  await size(390, 844)
  await shot('war-phone')
  await click('商队交易')
  await shot('market-phone')
  for (const locator of ['.war-panel', '.command-dock', '.dock-tabs'])
    assert(await p.locator(locator).evaluate((el) => el.scrollWidth <= el.clientWidth), locator)
  await size(320, 568)
  await click('战线')
  await fronts.first().click()
  await shot('front-small')
  assert(await p.locator('.war-panel').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await size(1366, 768)
  for (let i = 0; i < 4; i++) await click('推进 10 年')
  await p.keyboard.press('w')
  await p.locator('.war-feed').waitFor()
  assert.match(await p.locator('.war-feed').innerText(), /获胜/)
  await shot('battle-report')
  assert.deepEqual(errors, [])
  console.log('通过阵营增援、中立观测、商队交易、来袭护航与战报验证')
} finally {
  await browser.close()
}
