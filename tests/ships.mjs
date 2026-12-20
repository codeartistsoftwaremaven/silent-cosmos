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
  await click(/暂时忽略/)
  const destination = (name) => p.locator('.destination').filter({ hasText: name }).first().click()
  await press('3')
  await click('军事科技')
  await p.locator('.tree-confirm').click()
  await press('m')
  await p.locator('.destination').first().click()
  await p.locator('.dispatch').click()
  await shot('launch-probe')
  await pass(6)
  await press('3')
  await click('军事科技')
  if ((await p.locator('.branch-label').filter({ hasText: '军事科技' }).innerText()).includes('1/3'))
    await p.locator('.tree-confirm').click()
  await press('m')
  await click('开发')
  await destination('参宿七')
  await p.getByLabel('航行任务').selectOption('mine')
  assert(await p.locator('.dispatch').isDisabled())
  assert.match(await p.locator('.plot-panel').innerText(), /封锁/)
  await shot('blockade')
  await pass(4)
  await press('m')
  await click('开发')
  await destination('参宿七')
  await p.getByLabel('航行任务').selectOption('mine')
  await p.locator('.dispatch').click()
  await shot('launch-mine')
  await pass(1)
  await press('m')
  await click('在途')
  // The one visible route is framed around the map centre. At 10 / 21 years
  // the ore ship is just to the left of its midpoint.
  await p.waitForTimeout(950)
  const box = await p.locator('.chart > canvas').boundingBox()
  const x = box.x + box.width / 2 - 22,
    y = box.y + box.height / 2 + 10
  await p.mouse.move(x, y)
  await p.mouse.click(x, y)
  await p.getByRole('img', { name: '采矿船' }).waitFor()
  await shot('mining-ship')
  assert.match(await p.locator('.tracking').innerText(), /采矿船/)
  await press('m')
  await click('联络')
  await destination('天苑四')
  await p.getByLabel('航行任务').selectOption('attack')
  await p.locator('.dispatch').click()
  await pass(3)
  await press('m')
  await click('在途')
  await destination('天苑四')
  await p.getByRole('img', { name: '战列舰' }).waitFor()
  await shot('battleship')
  assert.match(await p.locator('.tracking').innerText(), /战列舰/)
  await size(390, 844)
  await shot('battleship-phone')
  assert.deepEqual(errors, [])
  console.log('探测器、采矿船、战列舰与手机航线通过')
} finally {
  await browser.close()
}
