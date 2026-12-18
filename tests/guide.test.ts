import { test, expect } from 'vitest'
import { guide, threat, type Goal } from '../src/guide'
import {
  createGame,
  decide,
  visible,
  issue,
  blocked,
  advance,
  type Game,
  type Order,
} from '../src/engine/simulation'
import { projects, projectBlock, type Project } from '../src/engine/campaign'
import { prepare } from '../src/engine/defense'

const start = () => decide(createGame(702451, true), 'ignore')
const hint = (g: Game, goal: Goal = 'survive') =>
  guide(visible(g), goal, (id, target = 1) =>
    id in projects ? projectBlock(g, id as Project, target) : blocked(g, id as Order, target),
  )

test('指挥台在同一回合更新建议和花费，指令用尽后只提示推进', () => {
  const g = start()
  expect(hint(g)).toMatchObject({ id: 'plant', cost: [15, 35, 0] })
  const next = issue(g, 'plant')
  expect(hint(next)).toMatchObject({ id: 'station', cost: [30, 40, 12] })
  const done = issue(next, 'station')
  expect(hint(done).kind).toBe('wait')
  expect(hint(advance(done))).toMatchObject({ kind: 'study', index: 0 })
  expect(hint(decide(createGame(702451, true), 'signal'))).toMatchObject({ id: 'silence' })
})
test('指挥台跳过储备不足的指令，目标切换不改动局面', () => {
  const g = start(),
    original = structuredClone(g)
  expect(hint(g, 'lighthouse')).toMatchObject({ kind: 'open', id: 'relic' })
  expect(g).toEqual(original)
  Object.assign(g.human, { energy: 0, matter: 0, science: 0 })
  expect(hint(g).kind).toBe('wait')
  expect(hint(g, 'lighthouse')).toMatchObject({ id: 'tune' })
})
test('指挥台只使用已送达的报告，飞升不会提前泄露无人星系或敌方行动', () => {
  const g = start()
  g.human.plants = 1
  g.human.stations = 1
  g.world.levels[5] = 1
  const first = hint(g, 'ascend')
  expect(first).toMatchObject({ id: 'probe' })
  const other = structuredClone(g)
  other.aliens = []
  other.queue.push({ kind: 'strike', from: 1, to: 0, sent: 2390, due: 2470, tech: 3, threat: 88 })
  expect(hint(other, 'ascend')).toEqual(first)
  expect(threat(visible(other))).toBeUndefined()
  g.known[23] = { year: 2390, origin: '观测', tech: 0, richness: 70 }
  expect(hint(g, 'ascend')).toMatchObject({ id: 'colony', target: 23 })
})
test('迫近的辐射潮优先，部署完回到建设建议', () => {
  const g = start()
  g.year = 2480
  expect(hint(g)).toMatchObject({ id: 'defense' })
  const safe = prepare(g, { from: 0, due: 2500, plan: 'shelter' })
  expect(threat(visible(safe))).toBeUndefined()
  expect(hint(safe)).toMatchObject({ id: 'plant' })
})
