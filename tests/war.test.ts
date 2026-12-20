import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { advance, createGame, decide, issue, visible, type Game } from '../src/engine/simulation'
import { project, send } from '../src/engine/campaign'
import { prepare } from '../src/engine/defense'
import { warOrder, market, battlePlan, startWar, warAvailable } from '../src/engine/war'
import { course, eta } from '../src/navigation'
import { save, load } from '../src/storage'
import { distance, transit } from '../src/engine/galaxy'
const start = () => decide(createGame(702451, true), 'ignore')
function network() {
  const g = start()
  g.aliens = []
  Object.assign(g.stars[2], { x: 70, y: 0 })
  Object.assign(g.stars[3], { x: 82, y: 0 })
  g.world.colonies = [2]
  g.world.levels[5] = 1
  return g
}
function until(g: Game, year: number) {
  while (!g.ending && g.year < year) g = advance(g)
  return g
}
it('自动就近、手动指定和回传航程一致，禁止从外星港口出发', () => {
  const g = network()
  const p = visible(g)
  const a = course(p, 3, 'probe'),
    b = course(p, 3, 'probe', 0)
  expect(a).toMatchObject({ from: 2, d: 12, arrival: 2430, reply: 2442 })
  expect(b.arrival).toBe(2605)
  expect(visible(issue(g, 'probe', 3, 0)).routes[0]).toMatchObject({ from: 0, due: 2605 })
  expect(issue(g, 'probe', 3, 11)).toBe(g)
  expect(issue(g, 'signal', 3, 3)).toBe(g)
  const sent = issue(g, 'probe', 3)
  expect(eta(visible(sent), visible(sent).routes[0])).toBe('2442 年传回')
  const back = until(sent, 2440)
  expect(visible(back).routes).toEqual([{ kind: 'scan', from: 2, to: 3, sent: 2430, due: 2442 }])
  expect(back.known[3]).toBeUndefined()
  expect(advance(back).known[3]?.year).toBe(2430)
  expect(visible(issue(g, 'signal', 3)).routes[0]).toMatchObject({ from: 2, due: 2412 })
})
it('殖民港同时派出采矿船和殖民舰，回执到达前不泄露成败，同目标重复任务跨港拦截', () => {
  const g = network()
  g.known[3] = { tech: 0, origin: '探测', year: 2390 }
  expect(project(g, 'mine', 3, 99)).toBe(g)
  const depart = project(project(g, 'mine', 3, 2), 'colony', 3)
  expect(visible(depart).routes.map((r) => r.from)).toEqual([2, 2])
  const hidden = structuredClone(depart)
  const c = start().aliens[2]
  c.id = 3
  hidden.aliens = [c]
  const good = until(depart, 2430),
    bad = until(hidden, 2430)
  const routes = visible(good).routes
  expect(routes).toEqual(visible(bad).routes)
  expect(routes.map((r) => r.kind)).toEqual(['receipt', 'receipt'])
  expect(good.world.colonies).toEqual([2])
  expect(project(good, 'mine', 3, 0)).toBe(good)
  const done = until(good, 2450)
  expect(done.world.mines).toEqual([3])
  expect(done.world.colonies).toEqual([2, 3])
  expect(until(bad, 2450).world.colonies).toEqual([2])
})
it('敌方反击原出发港，防线区分同一年来自同一方向的不同目标', () => {
  const g = network()
  const enemy = start().aliens[1]
  enemy.id = 3
  enemy.tech = 80
  g.aliens = [enemy]
  g.world.levels[3] = 2
  g.known[3] = { year: 2380, tech: 2, origin: '信号' }
  const warned = until(project(g, 'attack', 3, 2), 2450)
  const wave = warned.world.warnings.find((r) => r.target === 2)!
  expect(wave).toMatchObject({ from: 3, target: 2, due: 2452 })
  warned.world.warnings.unshift({ from: 3, due: wave.due, tech: 1 })
  const ready = prepare(warned, { from: 3, due: wave.due, target: 2, plan: 'evacuate' })
  expect(ready.world.warnings.map((r) => r.plan)).toEqual([undefined, 'evacuate'])
  expect(advance(ready).log.some((e) => e.text.includes('疏散完毕'))).toBe(true)
})
it('中立观察仅在战报送达后获得科研，换边不能重复干预同一战场', () => {
  const g = until(start(), 2420),
    f = g.war.fronts[0]
  const obs = warOrder(g, { kind: 'sortie', port: 0, id: f.id })
  expect(warOrder(obs, { kind: 'sortie', port: null, id: f.id })).toBe(obs)
  const changed = warOrder(obs, { kind: 'pledge', side: 'red' })
  expect(warOrder(changed, { kind: 'sortie', port: 0, id: f.id })).toBe(changed)
  const early = until(obs, Math.floor((f.news - 1) / 10) * 10)
  expect(early.war.fronts[0].winner).toBeUndefined()
  const news = advance(early)
  expect(news.war.fronts[0].result).toContain('观测科研 +36')
  expect(news.human.science - until(g, f.news).human.science).toBe(36)
  expect(news.war.raids).toEqual([])
  expect(until(g, 2520).war.fronts).not.toEqual(g.war.fronts)
})
it('殖民港增援可以改变胜负，敌袭光速预警，护航跨读档有效且不能重复扣费', async () => {
  const g = until(start(), 2420)
  const f = g.war.fronts[0]
  const port = g.stars.find(
    (s) => s.id > 1 && !g.war.fronts.some((b) => b.id === s.id) && distance(g.stars[f.id], s) <= 15,
  )!.id
  g.world.colonies.push(port)
  f.blue = 6
  f.red = 12
  g.human.energy = g.human.matter = 500
  g.world.levels[3] = 3
  g.world.guards = 4
  const recruit = warOrder(g, { kind: 'pledge', side: 'blue' })
  const plan = battlePlan(visible(recruit), f, port)
  expect(plan.reason).toBeUndefined()
  const fleet = warOrder(recruit, { kind: 'sortie', id: f.id, port })
  const warning = plan.due + transit(distance(g.stars[port], g.stars[f.id]))
  expect(until(fleet, 10 * Math.floor((warning - 1) / 10)).war.raids).toEqual([])
  const alerted = until(fleet, warning),
    raid = alerted.war.raids[0]
  expect(raid).toMatchObject({ to: port, from: f.id, faction: 'red', guarded: false })
  const protect = { kind: 'defend', raid: raid.id } as const
  const guarded = warOrder(alerted, protect)
  expect(warOrder(guarded, protect)).toBe(guarded)
  await save('manual', guarded)
  const arrival = until((await load('manual'))!, raid.due)
  expect(arrival).toEqual(until(guarded, raid.due))
  expect(arrival.war.bulletins.join()).toContain('护航成功')
  expect(until(alerted, raid.due).war.bulletins.join()).toContain('遭劫掠')
  expect(until(fleet, f.news).war.fronts[0].winner).toBe('blue')
  expect(until(g, f.news).war.fronts[0].winner).toBe('red')
})
it('商队三十年轮换，物资每项一次，报告不可重复出售', () => {
  const g = start()
  const deal = warOrder(g, { kind: 'barter', item: 'fuel' })
  expect(deal.human.matter).toBe(g.human.matter - 30)
  expect(warOrder(deal, { kind: 'barter', item: 'fuel' })).toBe(deal)
  expect(warOrder(g, { kind: 'barter', item: 'sell', id: 1 })).toBe(g)
  g.world.scans = [2]
  g.human.energy = g.human.matter = g.human.science = 0
  expect(warAvailable(visible(g))).toBe(true)
  const sold = warOrder(g, { kind: 'barter', item: 'sell', id: 2 })
  expect(sold.human.science).toBe(26)
  const next = until(sold, 2430)
  expect(market(next).trader).not.toEqual(market(g).trader)
  expect(next.war.stock).toEqual([])
  expect(warOrder(next, { kind: 'barter', item: 'sell', id: 2 })).toBe(next)
})
it('商队侦察沿原路光速回报，内容无提前泄露、无亲自首测奖励', () => {
  const g = network()
  const order = { kind: 'barter', item: 'chart', id: 3 } as const
  const paid = warOrder(g, order)
  expect(visible(paid).routes[0]).toMatchObject({ kind: 'contract', from: 2, due: 2412 })
  const returning = until(paid, 2420)
  expect(visible(returning).routes[0]).toMatchObject({ kind: 'courier', from: 2, due: 2424 })
  expect(visible(returning).stars[3].report).toBeUndefined()
  const delivered = advance(returning)
  expect(delivered.known[3]).toMatchObject({ origin: '商报', year: 2412, tech: 0 })
  expect(delivered.world.scans).toEqual([])
  expect(warOrder(delivered, order)).toBe(delivered)
})
it('新战区与未送达的文明活动隔离，初次接触不启用阵营', () => {
  const g = start(),
    before = visible(g)
  g.aliens.reverse()
  g.stars.forEach((s) => (s.richness = 80))
  send(g, 'war', 1, 2, 12)
  expect(visible(g)).toEqual(before)
  const short = decide(createGame(27), 'ignore')
  expect(short.war.fronts).toEqual([])
  expect(warOrder(short, { kind: 'barter', item: 'fuel' })).toBe(short)
})
it('格式 6 存档按当前年份开启战局，原有飞行任务仍发自太阳系', async () => {
  const g = until(issue(start(), 'probe', 1), 2440)
  const { war, ...legacy } = g
  await save('manual', { ...legacy, version: 6 } as unknown as Game)
  const restored = (await load('manual'))!
  expect(restored.war).toEqual(startWar(g.seed, g.stars, 2440, true))
  expect(visible(restored).routes[0]).toMatchObject({ from: 0, to: 1 })
  expect(restored.version).toBe(10)
})

it('高暴露中立港的信号往返后才会收到追击警告，静默和阵营关系会影响追击', () => {
  const g = start()
  const seen = advance(g)
  seen.human.exposure = 35
  g.human.exposure = 35
  const f = g.war.fronts
    .slice()
    .sort((a, b) => distance(g.stars[a.id], g.stars[0]) - distance(g.stars[b.id], g.stars[0]))[0]
  const eta = g.year + 2 * transit(distance(g.stars[f.id], g.stars[0]))
  const sent = issue(g, 'signal', 1)
  expect(visible(sent).routes.map((p) => p.kind)).toEqual(['signal'])
  expect(until(sent, 10 * Math.floor((eta - 1) / 10)).war.raids).toEqual([])
  expect(until(sent, eta).war.raids[0]).toMatchObject({ faction: 'red', from: f.id, to: 0 })
  expect(until(issue(issue(g, 'silence'), 'signal', 1), eta).war.raids).toEqual([])
  expect(
    until(issue(warOrder(seen, { kind: 'pledge', side: 'red' }), 'signal', 1), eta + 10).war.raids,
  ).toEqual([])
})
it('新战区覆盖殖民星航道，战报受当地回传光程限制', () => {
  const g = network()
  const fresh = until(g, 2520)
  const f = fresh.war.fronts[2]
  expect(f.relay).toBe(2)
  expect(f.news - f.clash).toBe(transit(distance(g.stars[f.id], g.stars[2])))
  expect(f.news).toBeLessThan(2640)
})
