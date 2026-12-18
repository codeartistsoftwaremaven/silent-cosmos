import { it, expect } from 'vitest'
import { advance, createGame, decide, issue, visible, production } from '../src/engine/simulation'
import { project, send } from '../src/engine/campaign'
import { surveyBonus } from '../src/engine/survey'
import { course, eta, missionsAt, recentScan, targets } from '../src/navigation'

const start = () => decide(createGame(702451, true), 'ignore')

it('只用已送达情报规划三条不同距离的航线，隐藏资源与文明不影响预览', () => {
  const g = start()
  const preview = () => {
    const p = visible(g)
    return (['survey', 'industry', 'contact', 'flight'] as const).map((k) =>
      targets(p, k).map((i) => [i, course(p, i, 'probe'), missionsAt(p, i, k)]),
    )
  }
  const before = preview()
  const p = visible(g),
    ids = targets(p, 'survey')
  expect(new Set(ids).size).toBe(3)
  expect(ids.map((i) => course(p, i, 'probe').bonus)).toEqual([0, 12, 25])
  g.stars[ids[0]].richness = 99
  g.aliens[1].outposts.push(ids[0])
  send(g, 'warn', ids[1], 0, 9)
  expect(preview()).toEqual(before)
  expect(missionsAt(visible(g), ids[0], 'industry')).not.toContain('mine')
})

it('按预览的年份抵达和传回，抵达前后都排除在途目标，收到报告才发放物质并解锁采矿', () => {
  const p = visible(start())
  const id = targets(p, 'survey')[0]
  const data = course(p, id, 'probe')
  let g = issue(start(), 'probe', id)
  expect(visible(g).routes[0].due).toBe(data.arrival)
  expect(eta(visible(g), visible(g).routes[0])).toBe(data.reply + ' 年传回')
  const initial = g.human.matter
  const rate = production(g.human, g.world).matter
  while (g.year < data.reply) {
    expect(targets(visible(g), 'survey')).not.toContain(id)
    expect(g.world.scans).toEqual([])
    expect(g.human.matter).toBe(initial + rate * ((g.year - 2400) / 10))
    if (g.year >= data.arrival) {
      expect(visible(g).routes).toContainEqual({ kind: 'scan', to: id, sent: data.arrival, due: data.reply })
    }
    g = advance(g)
  }
  expect(recentScan(visible(g))).toMatchObject({ target: id, year: data.reply })
  expect(g.human.matter).toBe(initial + rate * ((g.year - 2400) / 10) + 20)
  expect(g.world.scans).toEqual([id])
  expect(targets(visible(g), 'industry')).toContain(id)
  expect(missionsAt(visible(g), id, 'industry')[0]).toBe('mine')
  expect(recentScan(visible(advance(g)))).toBeUndefined()
})

it('24 和 48 光年分别计算首测奖励，同年重复回传仅结算一次里程碑', () => {
  expect([23.99, 24, 47.99, 48].map((d) => surveyBonus(d, 0).deep)).toEqual([0, 12, 12, 25])
  for (const [count, science, matter] of [
    [0, 0, 20],
    [1, 0, 0],
    [2, 45, 0],
    [3, 0, 0],
    [4, 60, 45],
    [5, 0, 0],
  ]) {
    const g = start()
    g.world.scans = Array.from({ length: count }, (_, i) => i + 2)
    const base = advance(g)
    for (let i = 0; i < 2; i++)
      g.queue.push({ kind: 'scan', from: 1, to: 0, tech: 3, sent: g.year - 49, due: g.year + 1, threat: 0 })
    const next = advance(g)
    expect(next.world.scans).toEqual([...g.world.scans, 1])
    expect(next.human.science - base.human.science).toBe(
      2 * Math.ceil(g.stars[1].richness / 2) + 25 + science,
    )
    expect(next.human.matter - base.human.matter).toBe(matter)
    expect(course(visible(next), 1, 'probe').bonus).toBe(0)
  }
})

it('侦察与定向通信的预计时间、资源和暴露与真实派遣一致', () => {
  const g = start()
  g.world.levels[4] = 1
  for (const k of ['scout', 'signal'] as const) {
    const info = course(visible(g), 1, k)
    const out = k === 'signal' ? issue(g, k, 1) : project(g, k, 1)
    expect(visible(out).routes[0].due).toBe(info.arrival)
    expect(info.reply).toBe(info.arrival + 50)
    expect(out.human.exposure - g.human.exposure).toBe(info.exposure)
    expect((['energy', 'matter', 'science'] as const).map((r) => g.human[r] - out.human[r])).toEqual(
      info.price,
    )
  }
})
