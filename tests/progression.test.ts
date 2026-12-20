import { describe, expect, it } from 'vitest'
import { develop, project, researchCost } from '../src/engine/campaign'
import { createGame, decide, visible } from '../src/engine/simulation'
import { development, missing, nextFor, stateOf, technologies } from '../src/progression'
import { hullOf, chartPosition } from '../src/renderer/Ships'
import type { Route } from '../src/navigation'

const start = (full = true) => decide(createGame(702451, full), 'ignore')

describe('文明发展树', () => {
  it('只能从已知情报生成目标，保留初次接触的独立规则', () => {
    const g = start()
    const before = development(visible(g))
    expect(before).toHaveLength(8)
    expect(before.flatMap((row) => row.nodes)).toHaveLength(24)
    g.aliens[0].tech += 3
    g.stars[2].richness += 5
    expect(development(visible(g))).toEqual(before)
    const short = visible(start(false))
    expect(development(short).map((r) => r.key)).not.toContain('diplo')
    expect(technologies(short)).toEqual([])
  })
  it('按解锁顺序引导殖民，回执抵达前不能点亮', () => {
    const g = start()
    const goal = () => development(visible(g))[0].nodes[1]
    expect(nextFor(goal())).toMatchObject({ branch: 5, rank: 1 })
    g.world.levels[5] = 1
    expect(nextFor(goal())).toMatchObject({ sector: 'survey' })
    g.known[2] = { year: g.year, origin: '观测', tech: 0 }
    expect(stateOf(goal())).toBe('ready')
    expect(nextFor(goal())).toMatchObject({ sector: 'industry', id: 2, mission: 'colony' })
    const view = visible(project(g, 'colony', 2))
    const current = () => development(view)[0].nodes[1]
    expect(stateOf(current())).toBe('pending')
    expect(nextFor(current())).toMatchObject({ sector: 'flight', id: 2 })
    const ship = view.routes.find((r) => r.kind === 'colony')!
    Object.assign(ship, { kind: 'receipt', task: 'colony' })
    expect(current().pending).toBe('回传中')
    expect(current().done).toBe(false)
    view.routes = []
    view.world.colonies.push(2)
    expect(stateOf(current())).toBe('done')
  })
  it('按实际研究等级和科技跃迁更新价格与可研究节点', () => {
    const g = start()
    const tree = technologies(visible(g))
    expect(tree.flat()).toHaveLength(18)
    expect(tree[3].map(stateOf)).toEqual(['ready', 'locked', 'locked'])
    expect(nextFor(tree[3][2])).toMatchObject({ branch: 3, rank: 1 })
    const next = develop(g, 3)
    const level = next.world.levels[3]
    expect(level).toBeGreaterThan(0)
    const line = technologies(visible(next))[3]
    expect(line.filter((s) => s.done)).toHaveLength(level)
    expect(stateOf(line[level])).toBe('ready')
    const cost = researchCost(next.human.tech, level)
    expect(line[level].price).toEqual([20, 0, cost])
    expect(missing(visible(next), line[level].price!)).toEqual([cost - next.human.science + ' 科研'])
    expect(g.human.used).toHaveLength(0)
  })
})
describe('星舰航迹', () => {
  it('派遣使用舰体，通信和回传使用脉冲', () => {
    const route = { from: 0, to: 1, sent: 2400, due: 2450 }
    for (const kind of ['probe', 'mine', 'attack', 'colony', 'scout', 'settle'] as const)
      expect(hullOf({ ...route, kind })).toBe(kind)
    for (const kind of ['signal', 'scan', 'courier', 'trade', 'ally', 'receipt'] as const)
      expect(hullOf({ ...route, kind })).toBeUndefined()
    const receipt: Route = { ...route, kind: 'receipt', task: 'mine' }
    expect(hullOf(receipt)).toBeUndefined()
  })
  it('双向航行、刚离港、短航段、同航线并排行驶', () => {
    const a = { x: 0, y: 0 },
      b = { x: 200, y: 0 }
    expect(chartPosition(a, b, 0.25, 40, 0)).toEqual({ x: 50, y: 0 })
    expect(chartPosition(b, a, 0.25, 40, 0)).toEqual({ x: 150, y: 0 })
    expect(chartPosition(a, b, 0, 40, 0).x).toBeGreaterThan(20)
    expect(chartPosition(a, { x: 10, y: 0 }, 0.5, 40, 0).y).toBeGreaterThan(20)
    expect(new Set([0, 1, 2, 3].map((i) => chartPosition(a, b, 0.5, 40, i).y)).size).toBe(4)
  })
})
