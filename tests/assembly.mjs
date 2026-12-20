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
  await size(1366, 768)
  await p.goto(base, { waitUntil: 'networkidle', timeout: 75000 })

  const press = (key) => p.keyboard.press(key)
  await click('游戏设置')
  await click(/动态配乐/)
  assert.equal(await btn(/动态配乐/).getAttribute('aria-pressed'), 'false')
  await press('Escape')
  await click('新的旅程')
  await click('深空档案馆')
  await p.getByLabel('星图种子').fill('1')
  await shot('origins')
  await click('进入星海')
  await click(/暂时忽略/)
  await p.locator('button.senate-link').first().click()
  assert.match(await p.locator('.assembly').innerText(), /引力档案/)
  await click(/宇宙危机/)
  assert.equal(await p.locator('.vote').count(), 0)
  await press('Escape')
  const year = async () => Number((await p.locator('.year').first().innerText()).match(/\d{4}/)[0])
  const until = async (target) => {
    for (let n = 0; n < 80 && (await year()) < target; n++) {
      if (await p.locator('article[data-screen="defense"]').count()) await press('Escape')
      if (await p.locator('.finale').count()) throw Error('提前结束 ' + target)
      await press('Space')
    }
    assert.equal(await year(), target)
  }
  await until(2540)
  await press('g')
  await p.locator('.situation-feed [data-kind=assembly]').first().click()
  await click('进入星际议会')
  await shot('refugees')
  await size(390, 844)
  await shot('refugees-phone')
  for (const selector of ['article', '.assembly', '.ballot', '.relay-art'])
    assert(
      await p
        .locator(selector)
        .first()
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      selector,
    )
  await p.locator('[data-op=verify]').first().click()
  assert.match(await p.locator('.assembly').innerText(), /核验船籍 · 等待/)
  await size(1366, 768)
  await press('Escape')
  await p.keyboard.press('c')
  await until(2640)
  await press('p')
  await click(/宇宙危机/)
  await shot('filter')
  await p.locator('[data-op=shade]').click()
  assert(await p.locator('[data-op=shade]').isDisabled())
  assert(await p.locator('[data-op=break]').isDisabled())
  await press('Escape')
  await until(2650)
  await press('p')
  await click(/宇宙危机/)
  await p.locator('[data-op=shade]').click()
  assert.match(await p.locator('.assembly').innerText(), /2\/3/)
  await press('Escape')
  await press('Escape')
  await click('手动存档')
  await p.getByText('已保存至手动存档').waitFor()
  await p.reload({ waitUntil: 'networkidle', timeout: 75000 })
  await click('继续游戏')
  await click(/手动存档/)
  await press('p')
  await click(/宇宙危机/)
  assert.match(await p.locator('.assembly').innerText(), /2\/3/)
  await press('Escape')
  await until(2660)
  await press('p')
  await click(/宇宙危机/)
  await p.locator('[data-op=shade]').click()
  assert.match(await p.locator('.assembly').innerText(), /3\/3/)
  await press('Escape')
  for (let n = 0; n < 45 && !(await p.locator('.finale').count()); n++) {
    if (await p.locator('article[data-screen=defense]').count()) await press('Escape')
    await press('Space')
  }
  await click('重试同一星图')
  await click(/暂时忽略/)
  assert.equal(await year(), 2400)
  await press('p')
  assert.match(await p.locator('.assembly').innerText(), /深空档案馆/)
  assert.deepEqual(errors, [])
  console.log('起源、配乐、求救信号、三期工程、跨读档和同图重试通过')
} finally {
  await browser.close()
}
