import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import {
  advance,
  decide,
  issue,
  visible,
  production,
  createGame,
  untilEvent,
  type Game,
} from '../src/engine/simulation'
import { send, project, finish } from '../src/engine/campaign'
import { prepare } from '../src/engine/defense'
import { resolveDecision } from '../src/engine/decisions'
import { battlePlan, warOrder } from '../src/engine/war'
import { domainOrder } from '../src/engine/domain'
import { bond, intent } from '../src/engine/life'
import { broadcastSOS, resolve, upkeep, newEra, impediment } from '../src/engine/assembly'
import { tickFilter } from '../src/engine/filter'
import { receiveSearch } from '../src/engine/hunt'
import { load, save } from '../src/storage'

function start(seed = 1) {
  const g = decide(createGame(seed, true), 'ignore')
  Object.assign(g.human, { energy: 5000, science: 5000, matter: 5000 })
  return g
}
function to(g: Game, year: number) {
  while (!g.ending && g.year < year) g = advance(g)
  return g
}
it('115 号星图 6 → 20 的真实航程在 2751 年暂停，读档拦截后只结算一次十年产出', async () => {
  const g = start(115)
  g.queue = []
  g.year = 2741
  g.world.colonies.push(20)
  expect(send(g, 'warn', 6, 20, 5, 1, 0, undefined, 20)).toBe(2751)
  expect(send(g, 'strike', 6, 20, 5, 0.56, 0, undefined, 20)).toBe(2759)
  g.year = 2750
  const p = untilEvent(g)
  expect(p.year).toBe(2751)
  expect(p.resumeYear).toBe(2760)
  expect(p.stats.firstAttack).toBeNull()
  expect(p.frames).toHaveLength(g.frames.length)
  await save('manual', p)
  const q = prepare((await load('manual'))!, { ...p.world.warnings[0], plan: 'intercept' })
  expect(q.human.energy).toBe(p.human.energy - 65)
  const r = advance(q)
  expect(r.year).toBe(2760)
  expect(r.stats.firstAttack).toBe(2759)
  expect(r.log.find((x) => x.year === 2759)?.text).toContain('拦截阵列已启用')
  expect(r.frames.length).toBe(g.frames.length + 1)
  expect(r.human.energy).toBe(advance(p).human.energy - 65)
  expect(r.world.warnings).toHaveLength(0)
  expect(r.resumeYear).toBeUndefined()
})
it('1 号星图储能井决策后快进到 2420，发出观测舰并在回报时获得 36 科研', () => {
  const g = resolveDecision(advance(decide(createGame(1, true), 'ignore')), 0)
  const stop = untilEvent(g)
  expect(stop).toEqual(advance(g))
  expect(stop.year).toBe(2420)
  const f = visible(stop).war.fronts.find(
    (x) => !battlePlan(stop, x, null).reason && battlePlan(advance(stop), x, null).reason,
  )!
  const obs = warOrder(stop, { kind: 'sortie', id: f.id, port: null })
  expect(to(obs, f.news).human.science - to(stop, f.news).human.science).toBe(36)
})
it('200 张星图快进都能停在首个可派舰的新战区', () => {
  let actionable = 0
  for (let seed = 1; seed <= 200; seed++) {
    const g = resolveDecision(advance(decide(createGame(seed, true), 'ignore')), 0),
      q = advance(g)
    if (visible(q).war.fronts.some((f) => f.detected! > g.year && !battlePlan(q, f, null).reason)) {
      actionable++
      expect(untilEvent(g).year).toBe(q.year)
    }
  }
  expect(actionable).toBeGreaterThan(100)
})
it('主动撤离与被迫撤离均关闭太阳系干扰，殖民地仍可干扰', () => {
  for (const forced of [false, true]) {
    let g = start()
    g.world.ark = true
    g.world.colonies.push(20)
    g.world.intruders = [0, 20].map((id) => ({ id, due: 2430, masked: false }))
    if (forced) {
      g.human.stability = 0
      finish(g)
    } else g = domainOrder(g, { kind: 'ark', op: 'depart' })
    expect(g.world.intruders.map((x) => x.id)).toEqual([20])
    receiveSearch(g, { kind: 'recon', from: 1, to: 0, tech: 0, threat: 0, sent: 2350, due: 2400 })
    expect(visible(g).world.intruders).toHaveLength(1)
    expect(warOrder(g, { kind: 'mask', id: 0, due: 2430 })).toBe(g)
    expect(warOrder(g, { kind: 'mask', id: 20, due: 2430 }).world.intruders[0].masked).toBe(true)
  }
})
function sos(trap = false) {
  const g = start(),
    a = g.aliens[0]
  a.intel[6] = { year: 2300, tech: 3, origin: '信号' }
  broadcastSOS(g, a)
  g.plots[0].trap = trap
  return g
}
it('求救真伪隔离，船籍往返 100 年才可核实，允许核实后拒绝', () => {
  const g = sos(true)
  expect(visible(g)).toEqual(visible(sos(false)))
  expect(visible(to(g, 2440)).world.era.appeals).toHaveLength(0)
  const p = to(g, 2450)
  expect(p.world.era.appeals[0].from).toBe(1)
  const q = resolve(p, { op: 'verify', id: 0 })
  expect(visible(q).routes).toHaveLength(0)
  expect(resolve(q, { op: 'rescue', id: 0 })).toBe(q)
  expect(to(q, 2540).world.era.appeals[0].proof).toBeUndefined()
  const end = to(q, 2550)
  expect(end.world.era.appeals[0].proof).toBe('trap')
  const refused = resolve(end, { op: 'deny', id: 0 })
  expect(resolve(refused, { op: 'rescue', id: 0 })).toBe(refused)
})
it('救援有真实船程，诱饵产生警报，代理战争按坐标发舰', () => {
  const q = resolve(to(sos(), 2450), { op: 'rescue', id: 0 })
  expect(to(q, 2570).world.era.rescued).toBe(0)
  expect(to(q, 2580).world.era.rescued).toBe(1)
  const b = to(resolve(to(sos(true), 2450), { op: 'rescue', id: 0 }), 2500)
  expect(b.queue.some((p) => p.kind === 'strike' && p.from === 1)).toBe(true)
  const p = to(resolve(to(sos(), 2450), { op: 'proxy', id: 0 }), 2500)
  expect(p.queue.some((x) => x.kind === 'war' && x.from === 1 && x.to === 6)).toBe(true)
})
it('协定要等回执，背叛立刻解除结盟，科技封锁在对方收到后生效', () => {
  const g = start(),
    c = g.aliens[0]
  g.contacts = [1]
  bond(c, 0).trust = 90
  const a = resolve(g, { op: 'shield', id: 1 })
  expect(to(a, 2490).world.allies).toHaveLength(0)
  const b = to(a, 2500)
  expect(b.world.allies).toEqual([1])
  const d = resolve(b, { op: 'betray', id: 1 })
  expect(d.world.allies).toHaveLength(0)
  expect(resolve(d, { op: 'betray', id: 1 })).toBe(d)
  expect(to(d, 2550).aliens[0].friends).not.toContain(0)
  const ban = resolve(g, { op: 'ban', id: 1 })
  expect(to(ban, 2440).aliens[0].life.embargo).toBe(0)
  const e = to(ban, 2450),
    target = e.aliens[0],
    before = target.life.budget
  expect(target.life.embargo).toBe(2550)
  intent(target, e.stars, 2460)
  expect(target.life.budget).toBe(before)
})
it('飞升不再立即结局，断供停工，异常广播不能暴露收件人', () => {
  const g = start()
  g.world.levels.fill(3)
  g.world.dyson = true
  g.world.traded = [1]
  const a = project(g, 'ascend', 0)
  expect(a.ending).toBeUndefined()
  a.human.science = 0
  const p = advance(a)
  expect(p.world.era.ascent).toEqual({ steps: 0, stalled: true })
  expect(p.queue.some((q) => q.message?.type === 'flare')).toBe(true)
  expect(visible(p).routes).toHaveLength(0)
  expect(resolve(p, { op: 'abort' }).world.era.ascent).toBeNull()
})
it('大过滤器只能在通牒抵达后应对，每回合一期，路线不能重选', () => {
  let g = start()
  g.year = 2639
  tickFilter(g)
  expect(g.world.era.crisis).toBeNull()
  g.year++
  tickFilter(g)
  g.world.dyson = true
  for (let n = 0; n < 3; n++) {
    g = resolve(g, { op: 'shade' })
    expect(resolve(g, { op: 'shade' })).toBe(g)
    expect(impediment(g, { op: 'break' })).toBeTruthy()
    g.year += 10
  }
  g.year = 2750
  tickFilter(g)
  expect(g.world.era.crisis?.loss).toBe(0)
  expect(g.world.dyson).toBe(false)
})
it('永夜城的专属科技减半隐匿维护，殖民扩张有持续代价', () => {
  let g = decide(createGame(4, true, 'veil'), 'ignore')
  expect(g.human.silent).toBe(true)
  g.human.tech = 4
  g.human.science = 100
  g.world.levels[4] = 2
  expect(upkeep(g.world)).toBe(6)
  g.world.colonies.push(20)
  g.world.mines.push(21)
  expect(upkeep(g.world)).toBe(16)
  const before = production(g.human, g.world)
  g = resolve(g, { op: 'unlock' })
  expect(upkeep(g.world)).toBe(8)
  expect(production(g.human, g.world).energy - before.energy).toBe(8)
})
it('格式 9 补齐议会和科研状态，保留现有战役', async () => {
  const g = issue(start(), 'silence')
  const old = JSON.parse(JSON.stringify(g))
  old.version = 9
  delete old.world.era
  delete old.plots
  for (const c of old.aliens) delete c.life.embargo
  await save('manual', old)
  const restored = (await load('manual'))!
  expect(restored.world.era).toEqual(newEra())
  expect(advance(restored)).toEqual(advance(g))
})
