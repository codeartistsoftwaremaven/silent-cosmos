import { test, expect } from 'vitest'
import { adviceForTurn, adviceId, resourceShortage } from '../src/advice'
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

test('指挥台在同一回合更新建议和花费，两次行动后仍可研究', () => {
  const g = start()
  expect(hint(g)).toMatchObject({ id: 'plant', cost: [15, 35, 0] })
  const next = issue(g, 'plant')
  expect(hint(next)).toMatchObject({ id: 'station', cost: [30, 40, 12] })
  const done = issue(next, 'station')
  expect(hint(done)).toMatchObject({ kind: 'study', index: 0 })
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

const check =
  (g: Game) =>
  (id: Order | Project, target = 1) =>
    id in projects ? projectBlock(g, id as Project, target) : blocked(g, id as Order, target)
const short = (g: Game) => resourceShortage(visible(g), check(g))
const list = (g: Game) => adviceForTurn(visible(g), 'survive', check(g))
function emptyBudget() {
  const g = start()
  g.world.decode = 3
  Object.assign(g.human, { energy: 0, matter: 0, science: 0, silent: true })
  return g
}
test('只在付不起任何合法操作时提示，免费静默和调谐都算行动', () => {
  const g = emptyBudget()
  expect(short(g)).toBe(true)
  expect(list(g)).toHaveLength(0)
  g.human.silent = false
  expect(short(g)).toBe(false)
  g.human.silent = true
  g.world.decode = 2
  expect(short(g)).toBe(false)
  g.world.decode = 3
  g.human.used = ['plant', 'station']
  expect(short(g)).toBe(true)
  expect(list(g)).toHaveLength(0)
})
test('一颗星系的指令在途，其他星系仍可发信，只要有任一可执行操作就不提示', () => {
  const g = emptyBudget()
  g.human.energy = 12
  g.queue.push({ kind: 'signal', from: 0, to: 1, sent: 2390, due: 2440, tech: 1, threat: 0 })
  expect(blocked(g, 'signal', 1)).toBeTruthy()
  expect(short(g)).toBe(false)
  g.human.used = ['silence']
  expect(short(g)).toBe(false)
  expect(issue(g, 'signal', 2).human.silent).toBe(false)
  for (const star of g.stars.slice(2)) g.queue.push({ ...g.queue[0], kind: 'signal', to: star.id, from: 0 })
  expect(short(g)).toBe(true)
  g.human.energy = 18
  expect(short(g)).toBe(false) // 月背遗迹仍可复原
})
test('临时提案、可用防线和研究路线也参与资源判断', () => {
  const g = emptyBudget()
  g.decisions.current = 0
  expect(short(g)).toBe(false)
  expect(list(g)[0]).toMatchObject({ kind: 'decision', choice: 1 })
  g.decisions.current = null
  g.human.matter = 18
  expect(short(g)).toBe(true)
  g.year = 2480
  expect(short(g)).toBe(false) // 只有集能帆可用
  g.year = 2420
  g.human.matter = 0
  g.human.used = ['silence']
  g.human.energy = 20
  for (const star of g.stars.slice(1))
    g.queue.push({ kind: 'signal', to: star.id, from: 0, tech: 1, threat: 0, sent: 2419, due: 2450 })
  g.world.relics.push({ id: 0, year: g.year, module: 'lens' })
  expect(short(g)).toBe(true)
  g.human.science = 30
  expect(short(g)).toBe(false)
})
test('建议之间不重复，翻看不会改变数据或泄露未送达的警告', () => {
  const g = start()
  const snapshot = structuredClone(g),
    a = list(g)
  expect(a[0]).toMatchObject({ kind: 'order', id: 'plant' })
  expect(a.length).toBeGreaterThan(1)
  expect(new Set(a.map(adviceId)).size).toBe(a.length)
  expect(g).toEqual(snapshot)
  g.aliens = []
  g.queue.push({ kind: 'strike', from: 1, to: 0, sent: 2390, due: 2470, tech: 3, threat: 88 })
  expect(list(g)).toEqual(a)
  g.year = 2480
  expect(list(g)[0]).toMatchObject({ kind: 'deploy', deployment: { due: 2500, plan: 'shelter' } })
})
