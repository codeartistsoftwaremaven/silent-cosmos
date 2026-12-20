import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { load, save } from '../src/storage'
import { advance, createGame, decide, visible, untilEvent, type Game } from '../src/engine/simulation'
import { incidents, resolveDecision, stepDecisions, settleDecision } from '../src/engine/decisions'

function begin(seed: number) {
  return decide(createGame(seed, true), 'ignore')
}

it('随机起始、种子复现、间隔三至五回合且避开最近五项', () => {
  const seen = new Set<number>(),
    gaps = new Set<number>(),
    first = new Set<number>()
  for (let seed = 0; seed < 40; seed++) {
    const g = begin(seed)
    const history: number[] = []
    let last = 0
    for (g.year = 2410; g.year < 2990; g.year += 10) {
      const before = g.rng
      settleDecision(g)
      stepDecisions(g)
      expect(g.rng).toBe(before)
      const id = g.decisions.current
      if (id === null) continue
      if (!last) first.add(id)
      else gaps.add(g.year - last)
      expect(history.slice(-5)).not.toContain(id)
      expect(incidents[id].sequel).not.toBe(true)
      expect(incidents[id].when).toBeUndefined()
      last = g.year
      seen.add(id)
      history.push(id)
    }
  }
  expect(first.size).toBeGreaterThan(3)
  expect(seen.size).toBeGreaterThan(10)
  expect([...gaps].sort()).toEqual([30, 40, 50])
  expect(untilEvent(begin(100009))).toEqual(untilEvent(begin(100009)))
})
it('黑匣子有命中与失败两条路径，重载不改变结果，界面不泄露随机状态', async () => {
  for (const [seed, success] of [
    [100009, true],
    [100001, false],
  ] as const) {
    const start = untilEvent(begin(seed))
    expect(start.decisions.current).toBe(8)
    const action = resolveDecision(start, 0)
    expect(visible(action).decisions).not.toHaveProperty('rng')
    expect(visible(action).decisions).not.toHaveProperty('nextYear')
    await save('manual', action)
    const stop = untilEvent((await load('manual'))!)
    expect(stop).toEqual(untilEvent(action))
    const end = stop.year < 2430 ? untilEvent(stop) : stop
    expect(end.decisions.followup).toBeNull()
    expect(end.decisions.current).toBe(success ? 9 : null)
    expect(end.year).toBe(2430)
    expect(end.log.some((e) => e.text.includes(success ? '海湾的轮廓' : '存储晶片'))).toBe(true)
    if (success) {
      const next = resolveDecision(end, 0)
      const result = advance(advance(next))
      expect(result.human.stations).toBe(1)
      expect(advance(result).human.stations).toBe(1)
    }
  }
})
it('存档格式 2 迁移时保留待选项和已承诺的延迟结果', async () => {
  const start = untilEvent(begin(702451))
  for (const original of [start, resolveDecision(start, 0)]) {
    const { current, followup } = original.decisions
    const legacy = { ...original, version: 2, decisions: { current, followup } }
    await save('manual', legacy as Game)
    const migrated = (await load('manual'))!
    expect(migrated.version).toBe(10)
    expect(migrated.decisions.current).toBe(current)
    expect(migrated.decisions.followup).toEqual(followup)
    if (followup) expect(untilEvent(untilEvent(migrated)).log[0].text).toContain('第二层解码')
  }
})
it('方舟只出现流浪事件，条件事件看已知状态，全事件均可触发', () => {
  const found = new Set<number>()
  for (const nomad of [0, 1]) {
    const g = begin(239)
    g.world.nomad = nomad
    g.world.guards = 1
    g.world.colonies.push(4)
    g.world.dyson = true
    g.human.exposure = 50
    g.human.silent = true
    g.contacts.push(1)
    g.queue.push({ kind: 'probe', sent: 2400, due: 2600, from: 0, to: 1, tech: 1, threat: 0 })
    g.year = 2550
    for (let i = 0; i < 400; i++) {
      g.decisions.nextYear = g.year
      stepDecisions(g)
      const id = g.decisions.current!
      expect(incidents[id].when === 'nomad').toBe(!!nomad)
      found.add(id)
      for (const choice of incidents[id].choices) if (choice.next != null) found.add(choice.next)
      settleDecision(g)
    }
  }
  const beacon = begin(239)
  beacon.world.beacon = 2500
  for (const year of [2440, 2470]) {
    beacon.year = year
    stepDecisions(beacon)
    expect(incidents[beacon.decisions.current!].tag).toBe('守灯')
    found.add(beacon.decisions.current!)
    settleDecision(beacon)
  }
  expect(found.size).toBe(incidents.length)
})
it('所有分支可以结算一次，暴露与稳定度保持边界，设施满级折算为物质', () => {
  for (const [id, item] of incidents.entries()) {
    for (const [index, c] of item.choices.entries()) {
      const g = begin(3)
      g.year = 2500
      Object.assign(g.human, {
        stations: 6,
        plants: 6,
        energy: 100,
        matter: 100,
        science: 100,
        exposure: 97,
        stability: 98,
      })
      g.decisions.current = id
      const after = resolveDecision(g, index)
      expect(after.decisions.current).toBeNull()
      expect(resolveDecision(after, index)).toBe(after)
      if (c.later) {
        expect(after.decisions.followup?.due).toBe(2520)
        after.year = 2520
        const sequel = settleDecision(after)
        if (sequel != null) expect(incidents[sequel].sequel).toBe(true)
        expect(after.decisions.followup).toBeNull()
        if (id === 9 && index === 0) expect(after.log[0].text).toContain('回收 35 物质')
      }
      for (const k of ['exposure', 'stability'] as const) {
        expect(after.human[k]).toBeLessThanOrEqual(100)
        expect(after.human[k]).toBeGreaterThanOrEqual(0)
      }
    }
  }
})
