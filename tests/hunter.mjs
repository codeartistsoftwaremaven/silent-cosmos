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

  await seed(true, '2')
  await click(/暂时忽略/)
  for (let i = 0; i < 11; i++) await p.keyboard.press('Space')
  await p.locator('.desk-notice').filter({ hasText: '发现侦察器' }).first().click()
  const popup = p.locator('.spot-detail')
  assert.match(await popup.innerText(), /未知侦察器/)
  assert.match(await popup.innerText(), /2537/)
  await shot('hunter')
  await size(390, 844)
  await shot('hunter-phone')
  assert(await popup.evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
  await popup.getByRole('button', { name: '干扰扫描' }).click()
  assert.match(await popup.innerText(), /已干扰/)
  assert(await popup.getByRole('button', { name: '已干扰' }).isDisabled())
  await size(1366, 768)
  await p.keyboard.press('Escape')
  for (let i = 0; i < 3; i++) await p.keyboard.press('Space')
  assert.equal(await p.locator('.situation-feed [data-kind="recon"]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('无署名侦察、操作窗口、干扰费用和失效通过')
} finally {
  await browser.close()
}
