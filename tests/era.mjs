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
  const pass = async (n) => {
    for (let i = 0; i < n; i++) await press('Space')
  }
  await click(/回复信号/)
  await click('采纳建议')
  await pass(10)
  await press('5')
  await click('伪装舰队')
  await click('试探核验')
  await click(/派出特使/)
  await pass(9)
  await press('5')
  assert.equal(await p.locator('aside .gauges').count(), 0)
  await pass(1)
  await press('5')
  await p.locator('.deep-card .gauges').waitFor()
  await p.locator('aside .do-order').scrollIntoViewIfNeeded()
  await shot('envoy')
  await press('2')
  await click('开发太阳系行星')
  await click('选择 2 号行星')
  await shot('worlds')
  await click(/聚变阵列/)
  assert.match(await p.locator('.project-note').innerText(), /聚变阵列/)
  await press('Escape')
  await pass(6)
  await press('w')
  await p.locator('.battle-dest').first().click()
  await click('星环联约')
  await p.getByLabel('轻舰数量').selectOption('3')
  await p.getByLabel('重舰数量').selectOption('0')
  await click('拦截')
  assert.match(await p.locator('.squadron').innerText(), /屏障已就绪/)
  await shot('squadron')
  await click(/派出增援/)
  assert.match(await p.locator('.sortie').innerText(), /拦截/)
  await click('指挥台')
  await pass(36)
  await click('查看宇宙复盘')
  await click('播放编年史')
  await p.waitForTimeout(1200)
  await click('暂停回放')
  assert(Number(await p.getByLabel('复盘年份').inputValue()) > 0)
  await p.getByLabel('复盘年份').press('End')
  await click('上一年代')
  await p.locator('.lifelines button').nth(2).click()
  await shot('chronicle')
  await size(390, 844)
  await click('下一年代')
  await shot('chronicle-phone')
  for (const el of ['article', '.chronicle', '.time-grid']) {
    assert(
      await p
        .locator(el)
        .first()
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 2),
      el + ' 超宽',
    )
  }
  await press('Escape')
  await click('返回主菜单')
  await size(1366, 768)
  await seed()
  await click(/暂时忽略/)
  // Launch early enough to reach self-sufficiency before the filter.
  await pass(23)
  await press('3')
  await click('文明工程')
  for (let i = 0; i < 3; i++) {
    const btn = p.locator('.tree-confirm')
    if ((await btn.innerText()).startsWith('研究')) await btn.click()
  }
  await press('4')
  await p.locator('.act').filter({ hasText: '文明方舟' }).click()
  await press('2')
  await click(/水培舱/)
  await click(/冲压引擎/)
  await click(/启航流浪/)
  await click(/确认放弃地球/)
  await pass(3)
  await press('2')
  assert.match(await p.locator('.deep-card').innerText(), /已流浪 30 年/)
  await click(/维修船体/)
  await p.locator('.deep-card').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await shot('ark')
  await pass(2)
  await press('d')
  const forecast = await p.locator('.wave-report').filter({ hasText: '星际辐射潮' }).innerText()
  await click(
    forecast.includes('磁暴') ? /加固避难所/ : forecast.includes('通信风暴') ? /分布式通信/ : /碎星拦截网/,
  )
  await press('Escape')
  await pass(5)
  assert.match(await p.locator('h2').innerText(), /流浪星海/)
  assert.deepEqual(errors, [])
  console.log('特使、行星、编组、编年史和方舟通过')
} finally {
  await browser.close()
}
