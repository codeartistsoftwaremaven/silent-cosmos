import { resolve } from '../src/engine/assembly'
import { domainOrder } from '../src/engine/domain'
import { prepare, tideResponse } from '../src/engine/defense'
import { it, expect } from 'vitest'
import { advance, createGame, decide, issue, visible, type Game } from '../src/engine/simulation'
import { project, develop, send, finish, projectBlock } from '../src/engine/campaign'
import { transit, distance } from '../src/engine/galaxy'

const start = () => decide(createGame(702451, true), 'ignore')
function step(g: Game, times: number) {
  for (let i = 0; i < times; i++) g = advance(g)
  return g
}
function supply(seed = 702451) {
  const g = decide(createGame(seed, true), 'ignore')
  Object.assign(g.human, { energy: 5000, matter: 5000, science: 5000 })
  return g
}
it('历史广播截获方的坐标不会显示为己方任务', () => {
  const g = decide(createGame(702451, true), 'signal')
  expect(g.queue.some((p) => p.kind === 'leak')).toBe(true)
  expect(visible(g).routes.map((p) => p.to)).toEqual([1])
  expect(visible(g).replay).toBeNull()
})
it('全战役真实开局，依靠生产完成六条技术线和飞升', () => {
  let g = start()
  for (let t = 0; t < 60 && !g.ending; t++) {
    if (g.year % 100 === 80)
      g = prepare(g, { from: 0, due: g.year + 20, plan: tideResponse(g.world.domain.forecast.kind) })
    if (!g.human.plants) g = issue(g, 'plant')
    const target = g.stars.find((s) => s.id && g.known[s.id]?.tech === 0)
    if (target && !g.world.colonies.length) g = project(g, 'colony', target.id)
    if (g.human.stations < 2) g = issue(g, 'station')
    for (const i of [2, 0, 5, 4, 1, 3]) g = develop(g, i)
    g = project(g, 'dyson', 0)
    g = project(g, 'ascend', 0)
    g = advance(g)
  }
  expect(g.ending).toBe('ascend')
  expect(visible(g).replay?.truth).toHaveLength(5)
})
it('三级工程解锁方舟，覆灭时可选择新家园或流浪', () => {
  let g = supply()
  expect(projectBlock(g, 'ark', 0)).toBeTruthy()
  g.world.levels[5] = 3
  g = project(g, 'ark', 0)
  g.human.stability = 0
  finish(g)
  expect(g.world.nomad).toBe(1)
  expect(g.ending).toBeUndefined()
  expect(step(g, 10).ending).not.toBe('nomad')
  expect(step(domainOrder(g, { kind: 'ark', op: 'garden' }), 10).ending).toBe('nomad')
  const target = g.stars.find((s) => s.id && distance(s, g.stars[0]) < 23)!
  g.known[target.id] = { tech: 0, year: 2400, origin: '探测' }
  expect(step(project(g, 'settle', target.id), 8).ending).toBe('reborn')
})
it('采矿和殖民在船只抵达并回传后生效', () => {
  const g = supply()
  const target = g.stars.find((s) => s.id && distance(s, g.stars[0]) < 23)!
  g.known[target.id] = { tech: 0, year: 2400, origin: '探测' }
  g.world.levels[5] = 1
  const d = distance(target, g.stars[0])
  for (const k of ['mine', 'colony'] as const) {
    const next = project(g, k, target.id)
    const key = k === 'mine' ? 'mines' : 'colonies'
    const turns = Math.ceil((transit(d, 0.4) + transit(d)) / 10)
    expect(step(next, turns - 1).world[key]).toHaveLength(0)
    expect(step(next, turns).world[key]).toContain(target.id)
  }
})
it('双向通信、技术互换和同盟条约依次完成', () => {
  // On 702451 the recipient now falls in 2568, before a pact could arrive.
  let g = supply(1)
  g.human.silent = true
  g.world.levels[4] = 3
  g = step(issue(g, 'signal', 1), 10)
  expect(g.contacts).toContain(1)
  g = step(project(g, 'trade', 1), 8)
  g = step(prepare(g, { from: 0, due: 2600, plan: 'shelter' }), 2)
  expect(g.world.traded).toContain(1)
  g = step(project(g, 'ally', 1), 8)
  g = step(prepare(g, { from: 0, due: 2700, plan: 'shelter' }), 2)
  expect(g.world.allies).toContain(1)
  g.world.allies.push(22, 25)
  expect(step(g, 3).ending).toBe('alliance')
})
it('两个敌对文明消亡后收到胜报才能结束战役', () => {
  let g = supply()
  g.world.levels[3] = 3
  g.world.guards = 30
  const id = g.aliens[1].id
  g.aliens[2].alive = false
  g.stats.confirmed.push({ id: g.aliens[2].id, trait: g.aliens[2].trait })
  g.known[id] = { year: 2400, tech: 2, origin: '观测' }
  const d = distance(g.stars[0], g.stars[id])
  const n = Math.ceil((transit(d, 0.4) + transit(d)) / 10)
  g = project(g, 'attack', id)
  g = step(g, n - 1)
  expect(g.ending).toBeUndefined()
  expect(g.world.defeated).toHaveLength(0)
  expect(advance(g).ending).toBe('dominate')
})
it('AI 只收到历史快照，且种子固定时演化可复现', () => {
  const g = start(),
    c = g.aliens[0]
  send(g, 'signal', 0, 1, 1)
  g.human.tech = 9
  expect(step(g, 4).aliens[0].intel[0]).toBeUndefined()
  expect(step(g, 5).aliens[0].intel[0]?.tech).toBe(1)
  expect(step(g, 30)).toEqual(step(g, 30))
  expect(c.intel[0]).toBeUndefined()
})
it('双科技挂机失守，主动避难可寂静存活，终局复盘解密，资源和结局不再改变', () => {
  const g = start()
  g.world.levels[0] = 3
  g.world.levels[5] = 3
  expect(step(g, 60).ending).toBe('lost')
  let end = g
  for (let i = 0; i < 60; i++) {
    if (end.year % 100 === 80)
      end = prepare(end, { from: 0, due: end.year + 20, plan: tideResponse(end.world.domain.forecast.kind) })
    if (end.world.era.crisis) end = resolve(end, { op: 'shade' })
    end = advance(end)
  }
  expect(end.ending).toBe('survive')
  expect(visible(end).replay!.history[0].year).toBe(2300)
  expect(project(end, 'ark', 0)).toBe(end)
  expect(advance(end)).toBe(end)
})
