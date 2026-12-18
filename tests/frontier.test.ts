import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import {
  createGame,
  advance,
  visible,
  decide,
  issue,
  untilEvent,
  production,
  type Game,
} from '../src/engine/simulation'
import { attackLoss, outlook, prepare } from '../src/engine/defense'
import { develop, send, project, finish } from '../src/engine/campaign'
import {
  eligible,
  plot,
  trace,
  reconstruct,
  hint,
  restore,
  ignite,
  chapters,
  rangeToHome,
  type Board,
} from '../src/engine/relics'
import { load, save } from '../src/storage'

const start = () => decide(createGame(702451, true), 'ignore')
function walk(board: Board) {
  const path = [board.start]
  while (path.at(-1) !== board.finish) {
    const next = hint(board, path, false)
    if (next === undefined || path.includes(next)) throw Error('无解路径')
    path.push(next)
  }
  return path
}
function step(g: Game, n: number) {
  for (let i = 0; i < n; i++) g = advance(g)
  return g
}
it('四章的 400 份光谱可以不超频复原，按种子重建，配件位置有效', () => {
  for (let seed = 0; seed < 100; seed++)
    for (let chapter = 0; chapter < 4; chapter++) {
      const b = reconstruct(seed, chapter, chapter)
      expect(b.tiles).toHaveLength(30)
      expect(b.tiles.filter((t) => t === 'data')).toHaveLength(2)
      expect(b).toEqual(reconstruct(seed, chapter, chapter))
      expect(trace(b, walk(b), false)?.complete).toBe(true)
    }
})
it('禁止越界、斜走、跨行、乱序、重复收集、穿墙、提前退出和透支', () => {
  const board: Board = {
    tiles: ['start', 'data', 'battery', 'key', 'storm', 'finish', 'wall', 'ore', 'key'],
    keys: [3],
    start: 0,
    finish: 5,
    capacity: 4,
  }
  for (const path of [
    [0, 7],
    [1],
    [0, 1, 8],
    [0, 1, 7, 8],
    [0, 1, 0],
    [0, 6],
    [0, 1, 2, 3, 4, 5, 4],
    [0, 5],
    [0, -1],
  ])
    expect(trace(board, path, false)).toBeNull()
  expect(trace({ ...board, start: 5 }, [5, 6], false)).toBeNull()
  expect(trace({ ...board, keys: [8] }, [0, 1, 2, 3, 4, 5], true)).toBeNull()
  expect(trace({ ...board, capacity: 1 }, [0, 1, 2], false)).toBeNull()
  expect(trace({ ...board, capacity: 3 }, [0, 1, 2, 3, 4, 5], false)).toBeNull()
  expect(trace(board, [0, 1, 2, 3, 4, 5], true)).toEqual({
    charge: 3,
    science: 16,
    matter: 0,
    progress: 1,
    complete: true,
  })
})
it('复原验证实际路径、资源、已到达情报、章节与指令，同一光谱只结算一次', () => {
  const g = start(),
    board = reconstruct(g.seed, 0, 0)
  const first = { id: 0, route: walk(board), module: 'lens' as const, boost: false }
  expect(restore(g, { ...first, module: 'forge' })).toBe(g)
  expect(restore(g, { ...first, route: [board.start] })).toBe(g)
  const done = restore(g, first)
  expect(done.world.relics).toHaveLength(1)
  expect(restore(done, first)).toBe(done)
  expect(done.rng).toBe(g.rng)
  expect(visible(done).radius - visible(g).radius).toBe(12)
  expect(g.human.used).toHaveLength(0)
  expect(done.human.used).toEqual(['relic'])
  expect(done.human.energy).toBe(g.human.energy - 18)
  const hidden = advance(done)
  const id = 1,
    second = { id, route: walk(reconstruct(g.seed, id, 1)), module: 'lab' as const, boost: false }
  expect(restore(hidden, second)).toBe(hidden)
  hidden.known[id]!.richness = 50
  const next = restore(hidden, second)
  expect(next.world.relics).toHaveLength(2)
  expect(production(next.human, next.world).science).toBe(production(hidden.human, hidden.world).science + 7)
  expect(eligible(next.world, 4, 50, 43)).toBe(false)
  next.world.scans.push(1)
  expect(eligible(next.world, 4, 50, 43)).toBe(true)
  expect(eligible(next.world, 1, 50, 43)).toBe(false)
  const low = start()
  low.human.matter = 24
  expect(restore(low, { ...first, boost: true })).toBe(low)
  low.human.energy = 17
  expect(restore(low, first)).toBe(low)
  const busy = issue(issue(start(), 'plant'), 'station')
  expect(restore(busy, first).human.used).toEqual(['plant', 'station', 'relic'])
})
it('警告送达前无法查看或下令，部署后仅拦截一次，同年复数目标彼此独立', () => {
  let g = start()
  send(g, 'warn', 1, 0, 2)
  const due = send(g, 'strike', 1, 0, 2, 0.56)
  const deploy = { from: 1, due, plan: 'intercept' as const }
  g = step(g, 4)
  expect(visible(g).world.warnings).toEqual([])
  expect(prepare(g, deploy)).toBe(g)
  g = advance(g)
  const warning = visible(g).world.warnings[0]
  expect(warning).toEqual({ from: 1, due, tech: 2 })
  expect(prepare(g, { ...deploy, plan: 'harvest' })).toBe(g)
  const inter = prepare(g, deploy)
  expect(prepare(inter, deploy)).toBe(inter)
  expect(inter.human.energy).toBe(g.human.energy - 65)
  const a = step(inter, 4)
  expect(a.world.warnings).toHaveLength(0)
  expect(a.human.stability).toBe(100 - attackLoss(g, 2, 'intercept'))
  const b = step(prepare(g, { ...deploy, plan: 'evacuate' }), 4)
  expect(b.human.population).toBeGreaterThan(a.human.population)
  expect(b.human.stability).toBeLessThan(a.human.stability)
  g.world.warnings.push({ ...warning, from: 3 })
  expect(prepare(g, deploy).world.warnings[1].plan).toBeUndefined()
})
it('辐射潮预案按日期限时、互斥、只兑现一次，快进在末次准备窗口停止', () => {
  const choice = { from: 0, due: 2500, plan: 'shelter' as const }
  const early = start()
  expect(prepare(early, choice)).toBe(early)
  const g = step(start(), 8)
  g.decisions.current = null
  expect(untilEvent(g).year).toBe(2490)
  const s = prepare(g, choice)
  expect(s.human.matter).toBe(g.human.matter - 24)
  expect(prepare(s, { ...choice, plan: 'harvest' })).toBe(s)
  const control = step(g, 2),
    covered = step(s, 2)
  expect(covered.human.stability - control.human.stability).toBe(18)
  expect(covered.world.tidePlan).toBeNull()
  const other = step(prepare(g, { ...choice, plan: 'harvest' }), 2)
  expect(other.human.energy - control.human.energy).toBe(100)
  expect(other.human.stability - control.human.stability).toBe(-10)
  expect(outlook(visible(other))[0].due).toBe(2600)
  const demo = decide(createGame(1), 'ignore')
  expect(outlook(demo)).toEqual([])
  expect(prepare(demo, choice)).toBe(demo)
})
it('初始资源完整战役，从近星回传、四次复原到广播一百年，不绕过前置科技与成本', async () => {
  let g = start()
  expect(ignite(g)).toBe(g)
  const near = g.stars
    .filter((s) => s.id)
    .sort((a, b) => rangeToHome(g.stars, a.id) - rangeToHome(g.stars, b.id))[0]
  g = issue(g, 'probe', near.id)
  const received: number[] = []
  let ignited = 0
  for (let turn = 0; turn < 60 && !g.ending; turn++) {
    const stage = g.world.relics.length
    if (stage < 4) {
      const site = visible(g).stars.find((s) =>
        eligible(g.world, s.id, rangeToHome(g.stars, s.id), s.report?.richness),
      )
      if (site)
        g = restore(g, {
          id: site.id,
          route: walk(reconstruct(g.seed, site.id, stage)),
          module: chapters[stage].options[0],
          boost: false,
        })
    }
    if (!g.human.plants) g = issue(g, 'plant')
    if (g.human.stations < 2) g = issue(g, 'station')
    if (g.world.decode < 3) g = project(g, 'decode', 0)
    if (g.world.levels[0] < 2) g = develop(g, 0)
    if (g.world.levels[5] < 2) g = develop(g, 5)
    const warning = g.world.warnings.find((w) => !w.plan)
    if (warning) g = prepare(g, { ...warning, plan: 'intercept' })
    if (g.year % 100 === 80) g = prepare(g, { from: 0, due: g.year + 20, plan: 'shelter' })
    const next = ignite(g)
    if (next !== g) {
      ignited = g.year
      expect(next.world.relics).toHaveLength(4)
      expect(next.world.scans).toContain(near.id)
      expect(issue(next, 'silence')).toBe(next)
      expect(next.human.energy).toBe(g.human.energy - 320)
      const lost = structuredClone(next)
      lost.human.stability = 0
      lost.year = lost.world.beacon
      finish(lost)
      expect(lost.ending).toBe('lost')
      await save('manual', next)
      expect(await load('manual')).toEqual(next)
    }
    if (ignited) {
      expect(next.human.exposure).toBe(100)
      if ((next.decisions.current ?? -1) >= 26) received.push(next.decisions.current!)
    }
    g = advance(next)
  }
  expect(received).toEqual([26, 27])
  expect(g.year).toBe(ignited + 100)
  expect(g.ending).toBe('lighthouse')
  console.log('灯塔点火 / 完成', ignited, g.year)
})
it('路线草稿跨回合存取，不耗费指令或资源，无法保存未知或非法路径', async () => {
  const g = start(),
    b = reconstruct(g.seed, 0, 0)
  const route = walk(b)
  expect(plot(g, { id: 55, route, boost: false })).toBe(g)
  expect(plot(g, { id: 0, route: [b.start, b.finish], boost: false })).toBe(g)
  const draft = plot(g, { id: 0, route, boost: false })
  expect(draft.human).toEqual(g.human)
  expect(draft.world.sketches[0]?.route).toEqual(route)
  expect(g.world.sketches).toEqual({})
  await save('manual', advance(draft))
  const loaded = (await load('manual'))!
  const done = restore(loaded, { ...loaded.world.sketches[0]!, module: 'sail' })
  expect(visible(done).speed).toBe(0.5)
  expect(done.world.sketches).toEqual({})
})
it('版本 4 迁移只恢复已送达的探测与警告，并保留在途任务和旧随机状态', async () => {
  const game = start()
  send(game, 'warn', 1, 0, 2)
  send(game, 'scan', 1, 0, 2)
  send(game, 'strike', 1, 0, 2, 0.56)
  for (const t of [3, 6]) {
    const old = step(game, t)
    const legacy = JSON.parse(JSON.stringify(old))
    legacy.version = 4
    for (const k of ['relics', 'sketches', 'scans', 'warnings', 'beacon', 'tidePlan']) delete legacy.world[k]
    await save('manual', legacy)
    expect(await load('manual')).toEqual(old)
  }
})
