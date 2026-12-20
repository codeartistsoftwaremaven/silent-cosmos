import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { load, save } from '../src/storage'
import { untilEvent, advance, createGame, decide, visible, type Game } from '../src/engine/simulation'
import { resolveDecision } from '../src/engine/decisions'
import { decodeManual, channel } from '../src/engine/receiver'

const start = () => decide(createGame(702451, true), 'ignore')
it('同一回合可以连续调谐三段，不收科研费用，错误调谐不扣费', () => {
  const g = start()
  expect(decodeManual(g, 0, 0)).toBe(g)
  const ch = channel(g.seed, 0)
  const next = decodeManual(g, ch.frequency, ch.phase)
  expect(next.human.science).toBe(g.human.science)
  expect(next.human.used).toEqual(['decode'])
  expect(next.world.decode).toBe(1)
  expect(decodeManual(next, ch.frequency, ch.phase)).toBe(next)
  const c2 = channel(g.seed, 1),
    c3 = channel(g.seed, 2)
  const second = decodeManual(next, c2.frequency, c2.phase)
  const complete = decodeManual(second, c3.frequency, c3.phase)
  expect(complete.human.used).toEqual(['decode', 'decode', 'decode'])
  expect(complete.world.decode).toBe(3)
  expect(decodeManual(complete, 0, 0)).toBe(complete)
})
it('一次性提案的延迟结果跨存档恰好结算一次', async () => {
  const g = advance(start())
  expect(g.decisions.current).toBe(0)
  const next = resolveDecision(g, 0)
  expect(next.human.energy).toBe(g.human.energy - 24)
  expect(resolveDecision(next, 0)).toBe(next)
  await save('manual', next)
  const loaded = (await load('manual'))!
  const one = advance(loaded)
  expect(one.decisions.followup?.due).toBe(2430)
  const two = advance(one)
  expect(two.decisions.followup).toBeNull()
  expect(two.human.science).toBe(advance(advance(g)).human.science + 48)
  expect(advance(two).log.filter((e) => e.text.includes('第二层解码'))).toHaveLength(1)
})
it('提案无资源无法执行，过期不扣费，未知情报仍隐藏', () => {
  const next = advance(start())
  next.human.energy = 0
  expect(resolveDecision(next, 0)).toBe(next)
  expect(advance(next).decisions.current).toBeNull()
  expect(visible(next).replay).toBeNull()
  expect(visible(next)).not.toHaveProperty('aliens')
})
it('旧存档可迁移并保留所有在途任务', async () => {
  const g = decide(createGame(2, true), 'signal')
  const legacy = JSON.parse(JSON.stringify(g))
  delete legacy.decisions
  legacy.version = 1
  await save('auto', legacy as Game)
  const loaded = await load('auto')
  expect(loaded).toEqual(g)
  expect(advance(loaded!)).toEqual(advance(g))
})

it('快进只跳过空闲回合，有待处理提案时停留', () => {
  const g = start()
  const proposal = untilEvent(g)
  expect(proposal).toEqual(advance(g))
  expect(untilEvent(proposal)).toBe(proposal)
  const chosen = resolveDecision(proposal, 0)
  expect(untilEvent(chosen)).toEqual(advance(chosen))
  expect(untilEvent(untilEvent(chosen))).toEqual(advance(advance(chosen)))
})
it('探测器抵达后显示回传进度，内容到达前保密', () => {
  let g = decide(createGame(123), 'probe')
  for (let i = 0; i < 13; i++) g = advance(g)
  expect(visible(g).routes).toEqual([{ kind: 'scan', from: 0, to: 1, sent: 2525, due: 2575 }])
  expect(visible(g).stars[1].report?.richness).toBeUndefined()
  for (let i = 0; i < 5; i++) g = advance(g)
  expect(visible(g).routes).toHaveLength(0)
  expect(visible(g).stars[1].report?.richness).toBe(g.stars[1].richness)
})
