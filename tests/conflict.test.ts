import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { advance, createGame, decide, issue, visible, type Game } from '../src/engine/simulation'
import { project, projectBlock, send } from '../src/engine/campaign'
import { baseFor, portsOf } from '../src/engine/ports'
import { commission, territoryOutput } from '../src/engine/colony'
import { domainOrder, income } from '../src/engine/domain'
import { prepare, tideResponse } from '../src/engine/defense'
import { warOrder, interceptRisk } from '../src/engine/war'
import { fall } from '../src/engine/life'
import { development } from '../src/progression'
import { situations } from '../src/situation'
import { load, save } from '../src/storage'
const begin = (seed = 702451) => decide(createGame(seed, true), 'ignore')
function until(g: Game, year: number) {
  while (!g.ending && g.year < year) g = advance(g)
  expect(g.year).toBe(year)
  return g
}
it('开局不透露战线、阵营风险或拦截状态，不能通过猜测编号下达命令', () => {
  const g = begin(),
    f = g.war.fronts[2],
    before = visible(g)
  expect(before.war.fronts).toEqual([])
  expect(interceptRisk(before, 0, 100)).toBeUndefined()
  expect(warOrder(g, { kind: 'pledge', side: 'red' })).toBe(g)
  expect(warOrder(g, { kind: 'sortie', port: 0, id: f.id })).toBe(g)
  const altered = structuredClone(g)
  altered.war.fronts = []
  altered.war.broadcastSent = true
  expect(visible(altered)).toEqual(before)
  const first = advance(g)
  expect(visible(first).war.fronts.map((f) => f.detected)).toEqual([2409])
  expect(visible(advance(first)).war.fronts.map((f) => f.id)).toEqual([27, 29])
  const far = g.war.fronts[1]
  expect(visible(until(g, 2490)).war.fronts.some((f) => f.id === far.id)).toBe(false)
  expect(visible(until(g, 2500)).war.fronts.find((f) => f.id === far.id)).toMatchObject({ detected: 2498 })
  expect(visible(until(g, 2520)).war.fronts).toEqual([])
})
it('商队侦察只有回传时才能揭露远方战线', () => {
  const g = begin()
  const f = g.war.fronts[1]
  const bought = warOrder(g, { kind: 'barter', item: 'chart', id: f.id })
  expect(visible(until(bought, 2480)).war.fronts.some((v) => v.id === f.id)).toBe(false)
  expect(visible(until(bought, 2490)).war.fronts.find((v) => v.id === f.id)?.detected).toBe(2482)
})
it('作战影响港口、矿场、行星、施工和自动选港，胜方提前解封', () => {
  const g = until(begin(), 2420),
    id = 27
  const f = g.war.fronts[0]
  g.world.colonies = [id]
  g.world.mines = [id]
  g.world.guards = 5
  g.world.levels[3] = 3
  Object.assign(g.human, { energy: 500, matter: 500, science: 500 })
  g.world.domain.sites.push(
    { kind: 'grid', orbit: 0, id, due: 2400, ready: true, yield: 12 },
    { kind: 'lab', orbit: 1, id, due: 2441, ready: false, yield: 6 },
  )
  f.blue = 20
  f.red = 1
  const workers = commission(g, id, 'array')
  const locked = until(workers, 2440)
  expect(territoryOutput(workers.world)).toEqual({ energy: 5, matter: 11, science: 5 })
  expect(territoryOutput(locked.world)).toEqual({ energy: 2, matter: 2, science: 2 })
  expect(income(locked.world).energy).toBe(6)
  expect(portsOf(locked)).not.toContain(id)
  expect(baseFor(locked, 3)).toBe(0)
  expect(issue(locked, 'probe', 3, id)).toBe(locked)
  expect(commission(locked, id, 'array')).toBe(locked)
  expect(domainOrder(locked, { kind: 'planet', id, orbit: 2, district: 'lab' })).toBe(locked)
  const late = until(workers, 2470)
  expect(late.world.settlements[id]?.levels.array).toBe(0)
  expect(late.world.domain.sites[1].ready).toBe(false)
  const normal = until(workers, 2480)
  expect(portsOf(normal)).toContain(id)
  expect(territoryOutput(normal.world).matter).toBe(11)
  expect(until(normal, 2500).world.settlements[id]?.levels.array).toBe(1)
  const allied = warOrder(workers, { kind: 'pledge', side: 'blue' })
  const rescue = warOrder(allied, {
    kind: 'sortie',
    id,
    port: 0,
    fleet: { tactic: 'screen', light: 3, heavy: 0 },
  })
  expect(portsOf(until(rescue, 2450))).not.toContain(id)
  expect(portsOf(until(rescue, 2460))).toContain(id)
  expect(until(rescue, 2480).world.settlements[id]?.levels.array).toBe(1)
})
it('民船出发只依据已到情报，抵达时遭遇未知战火，撤离结果随光速回执送达', () => {
  const g = begin(),
    id = 27
  g.world.levels[5] = 1
  g.known[id] = { year: 2390, tech: 0, origin: '观测' }
  const open = structuredClone(g)
  open.war.fronts = []
  const launch = (g: Game) => project(project(g, 'mine', id), 'colony', id)
  const flight = launch(g)
  expect(visible(flight)).toEqual(visible(launch(open)))
  const receipt = until(flight, 2440)
  expect(visible(receipt).routes).toEqual(visible(until(launch(open), 2440)).routes)
  expect(receipt.log.some((e) => e.text.includes('撤离'))).toBe(false)
  const returned = until(flight, 2460),
    reference = until(g, 2460)
  expect(returned.world.mines).toEqual([])
  expect(returned.world.colonies).toEqual([])
  expect(returned.log.filter((e) => e.text.includes('已撤离'))).toHaveLength(2)
  expect(reference.human.energy - returned.human.energy).toBe(34)
  expect(reference.human.matter - returned.human.matter).toBe(41)
  const warned = until(g, 2420)
  for (const k of ['mine', 'colony', 'settle'] as const) {
    expect(projectBlock(warned, k, id)).toContain('交战区')
    expect(project(warned, k, id)).toBe(warned)
  }
})
it('天苑四覆灭，殖民港的更新探测先到仍清理外交，旧条约不能复活盟友', () => {
  const g = begin(5)
  g.world.colonies = [2]
  Object.assign(g.stars[2], { x: 27.25, y: -30 })
  g.contacts = [1]
  g.world.allies = [1, 6]
  g.world.traded = [1]
  g.delegates[1] = { trait: '探索者', sent: 2390 }
  fall(g, g.aliens[0], 3, '文明战争')
  const launched = issue(g, 'probe', 1, 2)
  expect(until(launched, 2440).world.allies).toContain(1)
  const done = until(launched, 2450)
  expect(done.known[1]).toMatchObject({ year: 2432, tech: 0, origin: '探测' })
  expect(done.world.allies).toEqual([6])
  expect(done.contacts).toEqual([])
  expect(done.delegates[1]).toBeUndefined()
  expect(project(done, 'trade', 1)).toBe(done)
  expect(project(done, 'ally', 1)).toBe(done)
  done.world.allies.push(9)
  done.queue.push({ kind: 'pact', from: 1, to: 0, sent: 2390, due: 2451, tech: 3, threat: 0 })
  expect(until(done, 2480).world.allianceTurns).toBe(0)
})
it('防线首次部署为永久成就，每次危机单独战备', async () => {
  const g = until(begin(), 2480)
  const n = (g: Game) =>
    development(visible(g))
      .flatMap((t) => t.nodes)
      .filter((t) => t.done).length
  const ready = prepare(g, { from: 0, due: 2500, plan: tideResponse(g.world.domain.forecast.kind) })
  expect(n(ready)).toBe(n(g) + 1)
  const cleared = until(ready, 2500)
  expect(cleared.world.tidePlan).toBeNull()
  expect(n(cleared)).toBeGreaterThanOrEqual(n(ready))
  const old = structuredClone(cleared)
  Object.assign(old, { version: 8 })
  Object.assign(old.world, { achievements: undefined, blockades: undefined, intruders: undefined })
  old.world.allies = [1]
  old.contacts = [1]
  old.stats.confirmed = [{ id: 1, trait: '探索者' }]
  await save('manual', old)
  const migrated = (await load('manual'))!
  expect(migrated.world.achievements.deployed).toBe(true)
  expect(migrated.world.allies).toEqual([])
  expect(migrated.contacts).toEqual([])
})
it('猎手需两次观测、实际航行和回传才能出兵，匿名侦察可干扰，跨存档一致', async () => {
  const g = issue(begin(), 'silence')
  const hunter = g.aliens[1]
  g.aliens = [hunter]
  hunter.intel = {}
  g.queue = []
  Object.assign(g.stars[hunter.id], { x: 30, y: 0 })
  Object.assign(g.human, { plants: 2, energy: 500, science: 200 })
  expect(until(g, 2420).aliens[0].life.search.traces).toEqual({})
  const one = until(g, 2430)
  expect(one.aliens[0].life.search.traces[0]?.samples).toBe(1)
  expect(one.queue.some((p) => p.kind === 'recon')).toBe(false)
  const flight = until(g, 2470)
  expect(flight.queue.find((p) => p.kind === 'recon')).toMatchObject({ due: 2508 })
  expect(visible(flight).routes).toEqual([])
  expect(until(flight, 2500).world.intruders).toEqual([])
  const here = until(flight, 2510)
  expect(here.world.intruders).toEqual([{ id: 0, due: 2538, masked: false }])
  expect(situations(visible(here)).find((s) => s.kind === 'recon')?.source).toBeUndefined()
  const mask = { kind: 'mask', due: 2538, id: 0 } as const
  const safe = warOrder(here, mask)
  expect(warOrder(safe, mask)).toBe(safe)
  expect(safe.human.exposure).toBe(30)
  const crowded = structuredClone(here)
  crowded.human.exposure = 80
  crowded.aliens.push(begin().aliens[0])
  const pulse = warOrder(crowded, mask)
  expect(pulse.queue.filter((p) => p.kind === 'leak')).toMatchObject([{ to: 1, sent: 2510, due: 2560 }])
  expect(visible(pulse).routes).toEqual([])
  expect(pulse.human.exposure).toBe(100)
  await save('manual', safe)
  const saved = until((await load('manual'))!, 2570)
  expect(saved).toEqual(until(safe, 2570))
  expect(saved.queue.some((p) => p.kind === 'strike')).toBe(false)
  expect(until(here, 2560).queue.some((p) => p.kind === 'strike')).toBe(false)
  const hostile = until(here, 2570)
  expect(hostile.queue.find((p) => p.kind === 'strike')).toMatchObject({ sent: 2570, due: 2624 })
  expect(hostile.world.warnings).toEqual([])
  expect(until(hostile, 2600).world.warnings[0]).toMatchObject({ due: 2624 })
})

it('殖民港遭打击会停工，提前拦截可保全港口，未防护时二十年后恢复', () => {
  const g = begin()
  g.world.colonies = [2]
  g.world.mines = [2]
  g.world.guards = 2
  Object.assign(g.stars[2], { x: 26, y: -30 })
  send(g, 'warn', 1, 2, 1, 1, 0, undefined, 2)
  send(g, 'strike', 1, 2, 1, 0.56, 0, undefined, 2)
  const warned = until(g, 2420)
  const ready = prepare(warned, { from: 1, target: 2, due: 2425, plan: 'intercept' })
  expect(portsOf(advance(ready))).toContain(2)
  const hit = advance(warned)
  expect(hit.world.blockades[2]?.damage).toBe(2445)
  expect(portsOf(hit)).not.toContain(2)
  expect(territoryOutput(hit.world).matter).toBe(2)
  expect(portsOf(until(hit, 2450))).toContain(2)
})

it('战区轮换会瞄准已建成的采矿殖民地，开战前须先收到当地预警', () => {
  const g = begin()
  g.world.colonies = [29]
  g.world.mines = [29]
  const next = until(g, 2520)
  expect(next.war.fronts[2].id).toBe(29)
  expect(visible(next).war.fronts).toEqual([])
  expect(visible(advance(next)).war.fronts.map((f) => f.id)).toContain(29)
  expect(portsOf(until(next, 2580))).not.toContain(29)
})
