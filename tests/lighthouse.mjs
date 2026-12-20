// End-to-end campaign. The pilot can only use on-screen controls and hints.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.setDefaultTimeout(10000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const btn = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
  const click = async (name) => {
    if (name === '下一事件' && !(await btn(name).isVisible())) await btn('快进').click()
    if (
      ['星系', '文明', '科研', '舰队', '外交', '情报', '遗迹', '防线', '顾问', '日志'].includes(name) &&
      !(await btn(name).isVisible())
    )
      await btn('全部操作').click()
    await btn(name).click()
  }
  const esc = () => p.keyboard.press('Escape')
  const shot = async (name) => {
    await p.waitForTimeout(600)
    await p.screenshot({ path: 'test-results/' + name + '.jpg', type: 'jpeg', quality: 92 })
  }
  const panel = async (name) => {
    const header = p.locator('aside header')
    if (!(await header.count()) || !(await header.innerText()).includes(name)) await click(name)
  }
  const action = async (pattern) => {
    const button = p.locator('aside .act').filter({ hasText: pattern }).first()
    if (await button.isEnabled()) await button.click()
  }
  const solve = async () => {
    for (let i = 0; i < 30 && !(await p.locator('.finish.visited').count()); i++) {
      await click('提示一步')
      await p.locator('.hinted').click()
    }
    assert.equal(await p.locator('.finish.visited').count(), 1)
    await p.locator('.module-pick').first().click()
    await p.locator('.relic-archive').waitFor()
  }
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:4186/', { waitUntil: 'networkidle', timeout: 85000 })
  await click('新的旅程')
  await p.getByLabel('星图种子').fill('702451')
  await click('进入星海')
  await click(/暂时忽略/)
  await click('遗迹')
  await solve()
  await click('光谱复原')
  await p.locator('.more-data .row').first().click()
  await action(/发射探测器/)
  await p.keyboard.press('Space')
  const defend = async () => {
    await p.keyboard.press('d')
    const options = p.locator('.wave-report .response-options button:enabled')
    const attack = options.filter({ hasText: '轨道拦截' }).first()
    if (await attack.count()) await attack.click()
    for (const [kind, plan] of [
      ['磁暴', '加固避难所'],
      ['碎星雨', '碎星拦截网'],
      ['通信风暴', '分布式通信'],
    ]) {
      const btn = p
        .locator('.wave-report')
        .filter({ hasText: '星际辐射潮 · ' + kind })
        .locator('button:enabled')
        .filter({ hasText: plan })
      if (await btn.count()) await btn.first().click()
    }
    await esc()
  }
  let chapters = 1,
    ignition = 0
  for (let turn = 0; turn < 45 && !ignition; turn++) {
    const year = parseInt(await p.locator('.year b').innerText())
    await defend()
    await p.keyboard.press('r')
    await p.locator('.front-tabs').waitFor()
    if (chapters < 4 && (await p.locator('.matrix').count())) {
      if (!(await p.locator('.trace-panel .alert').count())) {
        await solve()
        chapters++
        console.log(year, '复原遗迹', chapters)
      }
    }
    if (chapters === 4 && (await btn(/点燃灯塔/).isEnabled())) {
      await shot('lighthouse-ready')
      await click(/点燃灯塔/)
      ignition = year
      console.log(year, '点火')
      break
    }
    await esc()
    await panel('文明')
    const stats = await p.locator('.stats b').allInnerTexts()
    if (parseInt(stats[0]) < 1) await action(/建造能源设施/)
    if (parseInt(stats[1]) < 2) await action(/建造深空观测站/)
    await panel('情报')
    await action(/解析脉冲/)
    await panel('科研')
    for (const tech of ['基础物理', '文明工程']) {
      const branch = btn(tech)
      if (/[01]\s*\/3/.test(await branch.innerText())) {
        await branch.click()
        const confirm = p.locator('.tree-confirm')
        if (await confirm.isEnabled()) await confirm.click()
      }
    }
    await p.keyboard.press('c')
    await p.keyboard.press('Space')
  }
  assert(ignition)
  for (let i = 1; i <= 10; i++) {
    await defend()
    await p.keyboard.press('Space')
    if (i === 4 || i === 7) {
      await click(/临时提案/)
      assert.match(
        await p.locator('.event-heading').innerText(),
        i === 4 ? /光束里的盲区/ : /留给地球的最后一格/,
      )
      if (i === 4) await shot('lighthouse-mission')
      await click(i === 4 ? /招募民间观测员/ : /收录所有人的晚安/)
    }
  }
  assert.equal(await p.locator('h2').innerText(), '长夜灯塔')
  assert.match(await p.locator('article').innerText(), new RegExp(ignition + 100 + ' 年'))
  await shot('lighthouse-ending')
  assert.deepEqual(errors, [])
  console.log('灯塔路线通过', ignition + 100)
} finally {
  await browser.close()
}
