import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import {
  advance,
  createGame,
  decide,
  issue,
  visible,
  production,
  blocked,
  type Game,
  type Order,
} from '../src/engine/simulation'
import { projectBlock, projects, type Project, project, develop } from '../src/engine/campaign'
import { commission, construction, colonyOutput } from '../src/engine/colony'
import { resourceShortage } from '../src/advice'
import { targets } from '../src/navigation'
import { save, load } from '../src/storage'

const start = () => decide(createGame(702451, true), 'ignore')
const shortage = (g: Game) =>
  resourceShortage(visible(g), (k, i = 1) =>
    k in projects ? projectBlock(g, k as Project, i) : blocked(g, k as Order, i),
  )
it('资源决定行动次数，同一回合可以重复建设、研究与派遣，拒绝透支和重复在途任务', () => {
  let g = start()
  Object.assign(g.human, { energy: 500, matter: 500, science: 500 })
  for (let i = 0; i < 4; i++) g = issue(g, 'plant')
  g = develop(develop(g, 0), 5)
  g = issue(issue(g, 'probe', 2), 'probe', 3)
  expect(g.year).toBe(2400)
  expect(g.human.plants).toBe(4)
  expect(g.human.used).toHaveLength(8)
  expect(issue(g, 'probe', 2)).toBe(g)
  g.human.matter = 35
  const last = issue(g, 'plant')
  expect(last.human.matter).toBe(0)
  expect(issue(last, 'plant')).toBe(last)
  expect(advance(last).human.used).toEqual([])
  expect(advance(last).human.plants).toBe(5)
})
it('收到殖民成功回执前无法建设，收到后星图按人类领地处理', () => {
  let g = decide(createGame(702461, true), 'ignore')
  const id = targets(visible(g), 'survey')[0]
  g = issue(g, 'probe', id)
  for (let i = 0; i < 3; i++) g = advance(g)
  g = project(develop(g, 5), 'colony', id)
  expect(g.human.used).toContain('colony')
  while (!g.world.colonies.length && g.year < 2490) {
    expect(commission(g, id, 'array')).toBe(g)
    expect(targets(visible(g), 'colonies')).toEqual([])
    g = advance(g)
  }
  expect(targets(visible(g), 'colonies')).toEqual([id])
  expect(targets(visible(g), 'industry')).not.toContain(id)
  expect(issue(g, 'signal', id)).toBe(g)
  expect(project(g, 'attack', id)).toBe(g)
  expect(commission(g, id, 'array')).not.toBe(g)
})
it('不同殖民地的建设与矿场收益分开计算，回执跨存档按年结算且不重复', async () => {
  let g = start()
  const [a, b] = targets(visible(g), 'survey')
  g.world.colonies = [a, b]
  g.world.mines = [a, 1]
  Object.assign(g.human, { energy: 500, matter: 500, science: 500 })
  const base = production(g.human, g.world)
  const due = construction(g, a, 'array').due
  expect(due).toBe(2418)
  const original = g
  g = commission(commission(commission(commission(g, a, 'array'), a, 'refinery'), a, 'campus'), a, 'array')
  expect(original.world.settlements).toEqual({})
  expect(g.human).toMatchObject({ energy: 456, matter: 372, science: 490 })
  expect(g.human.used).toHaveLength(4)
  expect(production(g.human, g.world)).toEqual(base)
  expect(colonyOutput(g.world, b)).toEqual({ energy: 5, matter: 5, science: 5 })
  expect(colonyOutput(g.world, a).matter).toBe(11)
  const first = advance(g)
  expect(first.world.settlements[a]?.work).toHaveLength(4)
  await save('manual', first)
  const complete = advance((await load('manual'))!)
  expect(complete).toEqual(advance(first))
  expect(complete.world.settlements[a]?.work).toEqual([])
  expect(complete.log.filter((e) => e.year === due && e.text.includes('每回合'))).toHaveLength(4)
  expect(colonyOutput(complete.world, a)).toEqual({ energy: 25, matter: 19, science: 12 })
  const updated = production(g.human, complete.world)
  expect(updated).toEqual({ energy: base.energy + 20, matter: base.matter + 8, science: base.science + 7 })
  expect(advance(complete).world.settlements).toEqual(complete.world.settlements)
})
it('等级上限计入在建队列，最后一笔资源可以用于领地，无可负担行动才提醒', () => {
  let g = start()
  g.world.decode = 3
  Object.assign(g.human, { energy: 0, matter: 28, science: 0, silent: true })
  expect(shortage(g)).toBe(true)
  g.world.colonies = [3]
  expect(shortage(g)).toBe(false)
  g = commission(g, 3, 'array')
  expect(shortage(g)).toBe(true)
  expect(commission(g, 3, 'array')).toBe(g)
  g.human.matter = 500
  g = commission(commission(g, 3, 'array'), 3, 'array')
  expect(g.world.settlements[3]?.work).toHaveLength(3)
  expect(commission(g, 3, 'array')).toBe(g)
})
it('格式 5 的老殖民地保留矿场、科研和原有产出，可直接开始建设', async () => {
  const g = start()
  g.world.colonies = [3]
  g.world.mines = [3]
  const { settlements, ...world } = g.world
  const legacy = { ...g, version: 5, world }
  await save('manual', legacy as unknown as Game)
  const loaded = (await load('manual'))!
  expect(loaded).toEqual(g)
  expect(loaded.version).toBe(10)
  expect(commission(loaded, 3, 'array').world.settlements[3]?.work).toHaveLength(1)
})
