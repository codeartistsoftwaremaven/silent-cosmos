import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { distance, transit } from '../src/engine/galaxy'
import { advance, createGame, decide, issue, visible, type Game } from '../src/engine/simulation'
import { load, save } from '../src/storage'

function turns(g: Game, n: number) {
  for (let i = 0; i < n; i++) g = advance(g)
  return g
}
it('星图可复现且初始视图只有母星和旧信号', () => {
  const g = createGame(99),
    view = visible(g)
  expect(g).toEqual(createGame(99))
  expect(g.aliens).toHaveLength(5)
  expect(new Set(g.aliens.map((a) => a.id)).size).toBe(5)
  expect(view.stars).toHaveLength(100)
  expect(distance(g.stars[0], g.stars[1])).toBe(50)
  expect(view.stars.filter((s) => s.report)).toHaveLength(2)
  expect(view).not.toHaveProperty('aliens')
  expect(view.stars[1]).not.toHaveProperty('richness')
  expect(transit(50, 0.9)).toBe(56)
  expect(transit(50, 0.1)).toBe(500)
  expect(() => transit(50, 0)).toThrow()
})
it('静默不撤回已发出的信号，AI 不提前得知人类', () => {
  let g = issue(decide(createGame(88), 'signal'), 'silence')
  g = turns(g, 4)
  expect(g.aliens[0].intel[0]).toBeUndefined()
  g = advance(g)
  expect(g.aliens[0].intel[0]?.year).toBe(2400)
  expect(turns(g, 4).contacts).toHaveLength(0)
  expect(turns(g, 5).contacts).toContain(1)
  expect(turns(g, 5).known[1]?.year).toBe(2450)
})
it('探测器抵达后还需等光速回传', () => {
  const g = decide(createGame(123), 'probe')
  expect(turns(g, 17).known[1]?.richness).toBeUndefined()
  expect(turns(g, 18).known[1]?.richness).toBe(g.stars[1].richness)
})
it('IndexedDB 读写隔离，加载后随机状态和在途事件一致', async () => {
  const g = turns(decide(createGame(41), 'signal'), 2)
  await save('manual', g)
  await save('auto', advance(g))
  const saved = await load('manual')
  expect(saved).toEqual(g)
  expect(turns(saved!, 22)).toEqual(turns(g, 22))
  expect((await load('auto'))?.year).toBe(2430)
})
it('三个结局都可达，终局锁定', () => {
  const safe = turns(decide(createGame(1), 'ignore'), 30)
  expect(safe.ending).toBe('survive')
  expect(advance(safe)).toBe(safe)
  const contact = turns(issue(decide(createGame(88), 'signal'), 'silence'), 30)
  expect(contact.ending).toBe('contact')
  let g = decide(createGame(1), 'ignore')
  g = issue(g, 'signal', g.aliens[1].id)
  expect(turns(g, 30).ending).toBe('lost')
})
it('完成连续 1000 次十年结算并检查全部资源边界', () => {
  let g = decide(createGame(0), 'ignore'),
    runs = 0
  for (let i = 1; i <= 1000; i++) {
    if (g.ending) {
      g = decide(createGame(i), 'ignore')
      runs++
    }
    g = issue(
      g,
      (['signal', 'plant', 'probe', 'station', 'silence', 'research'] as const)[i % 6],
      1 + (i % 99),
    )
    g = advance(g)
    for (const value of Object.values(g.human))
      if (typeof value === 'number') {
        expect(Number.isFinite(value) && value >= 0).toBe(true)
      }
    expect(Math.max(g.human.stability, g.human.exposure)).toBeLessThanOrEqual(100)
  }
  expect(runs).toBeGreaterThan(30)
})
