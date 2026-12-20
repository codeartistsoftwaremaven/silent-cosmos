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
  await click(/收起建议/)
  const pin = (kind) => p.locator('.spot-pin[data-kind="' + kind + '"]:visible')
  const row = (kind) => p.locator('.situation-feed [data-kind="' + kind + '"]')
  const details = p.locator('.spot-detail')
  const check = async () => {
    for (const selector of ['.situation-lenses', '.situation-panel', '.command-dock', '.mission-filters']) {
      assert(
        await p.locator(selector).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        selector + ' overflow',
      )
    }
    const boxes = await p
      .locator('.spot-pin:visible')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
    assert(boxes.length > 0)
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1))
        assert(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom, '标记重叠')
  }
  await shot('situation')
  await check()
  assert.equal(await row('battle').count(), 0)
  assert.equal(await p.locator('.score-link').count(), 0)
  await click('推进 10 年')
  assert.equal(await row('battle').count(), 1)
  await pin('battle').first().waitFor()
  assert.equal(await pin('battle').count(), 1)
  await row('event').first().click()
  await click('处理提案')
  await p.locator('article[data-screen=decision]').waitFor()
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await size(1920, 1080)
  await shot('situation-1920')
  await check()
  await size(390, 844)
  await shot('situation-phone')
  await check()
  await row('battle').first().click()
  await shot('situation-battle-phone')
  await size(320, 568)
  await shot('situation-small')
  await check()
  await size(1366, 768)
  await p.keyboard.press('Escape')
  await p.locator('.situation-lenses button').filter({ hasText: '通讯' }).click()
  await pin('trader').first().click()
  await click(/兑换能源/)
  assert(await btn(/兑换能源/).isDisabled())
  await shot('situation-trade')
  await click('商队交易')
  await p.locator('.war-panel').getByText('燃料舱', { exact: true }).waitFor()
  await p.keyboard.press('g')
  await pin('battle').first().click()
  await shot('situation-battle')
  await click('阵营与编队')
  await click('星环联约')
  await p.keyboard.press('g')
  await row('battle').first().click()
  const resources = await p.locator('.status').innerText()
  await click(/派出增援/)
  assert.notEqual(await p.locator('.status').innerText(), resources)
  assert.match(await details.innerText(), /已派出 1 支/)
  await p.keyboard.press('Escape')
  await click('推进 10 年')
  for (let i = 0; i < 7 && !(await row('raid').count()); i++) await click('推进 10 年')
  assert(await row('raid').count())
  await shot('situation-raid')
  await row('raid').first().click()
  await shot('situation-escort')
  await click(/部署护航/)
  assert.match(await details.innerText(), /已护航/)
  assert.equal(await btn(/部署护航/).count(), 0)
  await p.keyboard.press('Escape')
  for (let i = 0; i < 8 && Number((await p.locator('.year').innerText()).match(/\d+/)[0]) < 2480; i++)
    await click('推进 10 年')
  await shot('situation-news')
  assert.match(await p.locator('.situation-feed').innerText(), /获胜|军团胜|联约胜/)
  await row('tide').first().click()
  await click('查看防线')
  await click(/加固避难所/)
  await p.keyboard.press('Escape')
  assert.match(await details.innerText(), /已部署/)
  await p.keyboard.press('Escape')
  await click('建设态势')
  await shot('situation-industry')
  await row('home').first().click()
  await click('查看行星')
  await p.locator('[data-screen="system"]').waitFor()
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await click('战况态势')
  await shot('situation-war')
  await check()
  assert.deepEqual(errors, [])
  console.log('星区态势、战线派遣、在途战报、护航、提案、商队、防线与多屏检查通过')
} finally {
  await browser.close()
}
