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
  const press = (key) => p.keyboard.press(key)
  await click(/暂时忽略/)
  await click('全部操作')
  const node = (name) => p.locator('.tree-node').filter({ hasText: name }).first()
  const check = async () => {
    for (const selector of ['.tree-board', '.tree-scroll', '.tree-lane', '.tree-actions', '.command-dock'])
      assert(
        await p
          .locator(selector)
          .first()
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        selector + ' overflow',
      )
  }
  await check()
  assert.equal(await p.locator('.branch-label').count(), 8)
  await node('星际殖民').click()
  await shot('tree')
  assert.match(await p.locator('.tree-checks').innerText(), /太空城/)
  await p.locator('.tree-confirm').click()
  await check()
  await shot('tech')
  await node('星际方舟').click()
  assert.match(await p.locator('.tree-confirm').innerText(), /查看太空城/)
  assert.match(await p.locator('.clock-readout').innerText(), /执行 0 次/)
  await p.locator('.tree-confirm').click()
  await click('研究 太空城')
  assert.match(await p.locator('.clock-readout').innerText(), /执行 1 次/)
  await click('返回全部操作')
  assert.equal(await node('太空城').locator('..').getAttribute('data-state'), 'done')
  await click('科研')
  await shot('tech-progress')
  await click('可控聚变 · 储备不足')
  assert(await p.locator('.tree-confirm').isDisabled())
  assert.match(await p.locator('.tree-price').innerText(), /还缺/)
  await size(390, 844)
  await check()
  await shot('tech-phone')
  await click('返回全部操作')
  await shot('tree-phone')
  for (const [w, h] of [
    [320, 568],
    [820, 390],
    [1024, 768],
    [1920, 1080],
  ]) {
    await size(w, h)
    await check()
    await shot('tree-' + w)
  }
  await press('Escape')
  await press('Escape')
  await click('返回主菜单')
  await seed(false)
  await click(/暂时忽略/)
  await press('t')
  assert.equal(await p.locator('.branch-label').count(), 7)
  await click('科研')
  await p.locator('.act').filter({ hasText: '投资科研' }).click()
  assert.match(await p.locator('.clock-readout').innerText(), /执行 1 次/)
  assert.deepEqual(errors, [])
  console.log('发展树、研究、预览锁定、旧模式及移动端验证通过')
} finally {
  await browser.close()
}
