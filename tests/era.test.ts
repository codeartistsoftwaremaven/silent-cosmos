import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { project } from '../src/engine/campaign'
import { advance, issue, createGame, decide, visible, type Game } from '../src/engine/simulation'
import { distance, transit } from '../src/engine/galaxy'
import { domainOrder, income } from '../src/engine/domain'
import { fall, witness, intent } from '../src/engine/life'
import { attackLoss, prepare, tideLoss, tideResponse } from '../src/engine/defense'
import { battlePlan, type Tactic } from '../src/engine/war'
import { load, save } from '../src/storage'
import { adviceForTurn } from '../src/advice'

const start = (seed = 5) => decide(createGame(seed, true), 'ignore')
function turns(g: Game, n: number) {
  for (let i = 0; i < n; i++) g = advance(g)
  return g
}
it('种子 5 的历史信号到 2418、2422 年才能用于文明间的往来', () => {
  const g = start()
  const letters = g.queue.filter((p) => p.kind === 'ancient')
  expect(letters.map((p) => p.due)).toEqual(expect.arrayContaining([2418, 2422]))
  expect(visible(g).routes).toHaveLength(0)
  for (const p of letters) {
    expect(p.due).toBe(2300 + transit(distance(g.stars[p.from], g.stars[p.to])))
    const before = turns(g, Math.floor((p.due - 2401) / 10))
    expect(before.aliens.find((a) => a.id === p.to)?.intel[p.from]).toBeUndefined()
    expect(
      before.queue.some(
        (q) => q.from === p.to && q.to === p.from && ['hail', 'war', 'exchange'].includes(q.kind),
      ),
    ).toBe(false)
    expect(advance(before).aliens.find((a) => a.id === p.to)?.intel[p.from]?.year).toBe(2300)
  }
})
it('存档 7 迁移会撤销未送达的初始情报和据此发出的在途信件', async () => {
  const g = start(),
    p = g.queue.find((q) => q.kind === 'ancient')!
  const old = structuredClone(g)
  Object.assign(old, { version: 7, stats: undefined, frames: undefined })
  Object.assign(old.world, { domain: undefined })
  for (const a of old.aliens) Object.assign(a, { life: undefined })
  old.aliens.find((c) => c.id === p.to)!.intel[p.from] = { year: 2300, tech: 1, origin: '信号' }
  old.queue = [{ ...p, kind: 'hail', from: p.to, to: p.from, sent: 2400, due: p.due + 100 }]
  await save('manual', old)
  const after = (await load('manual'))!
  expect(after.version).toBe(10)
  expect(after.frames).toHaveLength(1)
  expect(after.aliens.find((c) => c.id === p.to)!.intel[p.from]).toBeUndefined()
  expect(after.queue).toContainEqual(p)
  expect(after.queue.some((q) => q.kind === 'hail')).toBe(false)
  await save('manual', after)
  expect(turns((await load('manual'))!, 8)).toEqual(turns(after, 8))
})
it('战略仅依据己方状态与已知坐标，三个旧识遇难后探索者转向隐遁', () => {
  const g = start(),
    c = g.aliens[0]
  const fear = c.mind.fear
  for (const a of g.aliens.slice(1, 4)) {
    c.intel[a.id] = { year: 2400, origin: '信号', tech: 3 }
    expect(witness(c, a.id)).toBe(true)
    expect(witness(c, a.id)).toBe(false)
  }
  expect(c.mind.fear).toBeGreaterThan(fear)
  const stored = structuredClone(c)
  for (let y = 2410; y <= 2510; y += 10) {
    const next = intent(c, g.stars, y)
    expect(next).toEqual(
      intent(
        stored,
        g.stars.map(({ x, y }) => ({ x, y })),
        y,
      ),
    )
    expect(next).not.toHaveProperty('order')
  }
  expect(c.life.policy).toBe('隐遁')
  expect(c.life.industry[2]).toBeGreaterThan(0)
})
it('陷落消息及胜利判定必须等待光速送达，复盘之前不公开文明历史', () => {
  const g = start()
  g.world.defeated.push(g.aliens[1].id)
  const before = visible(g)
  for (const a of g.aliens.slice(1, 3)) fall(g, a, 0, '人类远征')
  expect(visible(g)).toEqual(before)
  const last = Math.max(...g.queue.filter((p) => p.kind === 'ruin' && !p.to).map((p) => p.due))
  const early = turns(g, Math.ceil((last - 2400) / 10) - 1)
  expect(early.ending).toBeUndefined()
  expect(visible(early).replay).toBeNull()
  const end = advance(early)
  expect(end.ending).toBe('dominate')
  const frames = visible(end).replay!.frames
  expect(frames.at(-1)!.peoples[1].fall?.year).toBe(2400)
  expect(frames[0].peoples[1].alive).toBe(true)
})
it('行星项目独占轨道，按地形投产，殖民地等待光速往返回执', () => {
  const g = start()
  const order = { kind: 'planet', id: 0, orbit: 0, district: 'grid' } as const
  const next = domainOrder(g, order)
  expect(domainOrder(next, order)).toBe(next)
  expect(next.human.matter).toBe(g.human.matter - 42)
  expect(income(next.world).energy).toBe(0)
  expect(income(advance(next).world).energy).toBeGreaterThan(8)
  expect(domainOrder(g, { ...order, id: 2 })).toBe(g)
  g.world.colonies.push(2)
  const site = domainOrder(g, { ...order, id: 2 }).world.domain.sites[0]
  expect(site.due).toBe(2410 + 2 * transit(distance(g.stars[0], g.stars[2])))
})
it('核验和识破伪装都按往返光程回报，盟约只在回执抵达后解除', () => {
  for (const op of ['verify', 'bluff'] as const) {
    const g = start(702451)
    g.contacts = [1]
    g.world.allies = [1]
    g.aliens[0].friends = [0]
    g.aliens[0].intel[0] = { origin: '信号', year: 2400, tech: g.human.tech, human: true }
    const order = { kind: 'intrigue', id: 1, op, port: null } as const
    const sent = domainOrder(g, order)
    expect(sent).not.toBe(g)
    expect(domainOrder(sent, order)).toBe(sent)
    const early = turns(sent, 9)
    expect(visible(early).world.domain.dispatches[1]).toBeUndefined()
    expect(early.world.allies).toContain(1)
    const end = advance(early)
    expect(end.world.domain.dispatches[1].sent).toBe(2450)
    expect(end.world.domain.awaiting).toHaveLength(0)
    expect(end.world.allies.includes(1)).toBe(op === 'verify')
  }
})
it('仅向已知信号源派遣援助，收到署名才开放贸易', () => {
  const g = start(702451)
  const order = { kind: 'intrigue', id: 1, op: 'aid', port: null } as const
  expect(domainOrder(g, { ...order, id: 8 })).toBe(g)
  const before = turns(domainOrder(g, order), 9)
  expect(before.contacts).not.toContain(1)
  const after = advance(before)
  expect(after.contacts).toContain(1)
  expect(after.delegates[1]?.sent).toBe(2450)
})
it('同一来袭可选择四位顾问的不同方案，不能重复扣款', () => {
  const g = start()
  const wave = { from: 1, tech: 3, due: 2450 }
  g.world.warnings.push(wave)
  Object.assign(g.human, { energy: 300, matter: 300 })
  const options = adviceForTurn(visible(g), 'survive', () => undefined).filter((a) => a.kind === 'deploy')
  expect(new Set(options.map((a) => a.by)).size).toBe(4)
  const after = prepare(g, { ...wave, plan: 'decoy' })
  expect(prepare(after, { ...wave, plan: 'intercept' })).toBe(after)
  expect(attackLoss(g, 3, 'decoy')).toBeLessThan(attackLoss(g, 3))
})
it('采能环错配预案过载，匹配预案不额外受损', () => {
  const w = start().world,
    plan = tideResponse(w.domain.forecast.kind)
  const right = tideLoss(w, 5, plan),
    unprepared = tideLoss(w, 5)
  w.dyson = true
  expect(tideLoss(w, 5, plan)).toBe(right)
  expect(tideLoss(w, 5)).toBe(unprepared + 36)
})
it('舰队航速与战术相克都影响出发计划，空编组不可出击', () => {
  const g = start()
  g.war.side = 'blue'
  const plan = (tactic: Tactic, light = 2, heavy = 1) =>
    battlePlan(g, g.war.fronts[0], null, { light, heavy, tactic })
  expect((['line', 'screen', 'flank'] as const).map((t) => plan(t).bonus).sort()).toEqual([-2, 0, 3])
  expect(plan('line', 3, 0).speed).toBeGreaterThan(plan('line', 0, 3).speed)
  expect(plan('flank', 0, 0).reason).toBeTruthy()
})
it('方舟启航放弃地面设施，舱段影响消耗，维修补给受上限约束', () => {
  const g = start()
  g.world.ark = true
  Object.assign(g.human, { plants: 3, stations: 1, energy: 400, matter: 400, science: 200 })
  const ship = (game: Game, op: 'garden' | 'drive' | 'depart' | 'repair' | 'stocks') =>
    domainOrder(game, { kind: 'ark', op })
  const a = advance(ship(ship(ship(g, 'garden'), 'drive'), 'depart'))
  expect(a.human.plants).toBe(0)
  expect(issue(a, 'plant')).toBe(a)
  expect(issue(a, 'station')).toBe(a)
  a.world.levels[5] = 3
  expect(project(a, 'dyson', 0)).toBe(a)
  expect(a.world.domain.ship).toMatchObject({ food: 69, hull: 97 })
  expect(ship(ship(a, 'repair'), 'stocks').world.domain.ship).toMatchObject({ food: 100, hull: 100 })
  expect(g.world.nomad).toBe(0)
})
