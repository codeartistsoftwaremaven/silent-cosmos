import { distance, random, type Point } from './galaxy'
import { record } from './campaign'
import type { Game } from './simulation'

export const blueprints = {
  lens: ['折光透镜', '观测范围 +12 光年，更早收到近星光谱。'],
  sail: ['离子帆', '新发射的探测器与常规船只航速 +0.10c，最高 0.90c。'],
  veil: ['散热薄膜', '每回合额外消退 8 点暴露。'],
  lab: ['晶格计算', '每回合科研 +7。'],
  anchor: ['惯性锚', '每次袭击抵消 16 点损伤，最低仍受 8 点。'],
  garden: ['种子库', '能源充足时每回合额外恢复 2 点稳定度。'],
  solar: ['日冕收集器', '每回合能源 +20。'],
  forge: ['分子熔炉', '每回合物质 +14。'],
} as const
export type Blueprint = keyof typeof blueprints
export const chapters = [
  {
    title: '月背的门',
    brief: '月壤样本里藏着一条刻痕。把它放大一万倍，就能看见一座港口的灯。',
    options: ['lens', 'sail'],
  },
  {
    title: '玻璃潮汐',
    brief: '另一颗恒星的吸收线里，同一座港口正在退潮。两道光拼出了海床上的字。',
    options: ['veil', 'lab'],
  },
  {
    title: '一千个黎明',
    brief: '探测器送回的校准帧里，每隔一秒就有一颗太阳熄灭。有人在替它们记下最后的清晨。',
    options: ['anchor', 'garden'],
  },
  {
    title: '守灯人',
    brief: '最后一个坐标指向太阳系。港口还空着一个泊位，泊位上写着我们第一次发射无线电的年份。',
    options: ['solar', 'forge'],
  },
] as const
export type Discovery = { id: number; module: Blueprint; year: number }
export const has = (w: { relics: Discovery[] }, module: Blueprint) =>
  w.relics.some((r) => r.module === module)
export function eligible(
  w: { relics: Discovery[]; scans: number[] },
  id: number,
  d: number,
  richness?: number,
) {
  const stage = w.relics.length
  if (stage === 0) return id === 0
  return (
    stage < chapters.length &&
    !!richness &&
    !w.relics.some((r) => r.id === id) &&
    (stage < 2 || w.scans.length > 0) &&
    (stage < 3 || d >= 24)
  )
}
export const requirements = [
  '太阳系 · 月背样本',
  '另一个已测出资源丰度的星系',
  '至少收到一次探测器或侦察舰回传，再选一处新光谱',
  '选择距离 24 光年及以上的新光谱',
]
export const cols = 6,
  rows = 5
export type Tile = 'clear' | 'start' | 'finish' | 'wall' | 'storm' | 'battery' | 'ore' | 'data' | 'key'
export type Board = { tiles: Tile[]; keys: number[]; start: number; finish: number; capacity: number }
export const cellDistance = (a: number, b: number) =>
  Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols))

// Build one guaranteed corridor using a separate seed. The player can find
// shortcuts or spend spare charge on cells outside the corridor.
export function reconstruct(seed: number, id: number, stage: number): Board {
  const rng = { rng: seed ^ 0x57196e3 ^ Math.imul(id + 1, 0x45d9f3b) ^ Math.imul(stage + 1, 0x9e3779b9) }
  const roll = (n: number) => Math.floor(random(rng) * n)
  const tiles: Tile[] = Array(cols * rows).fill('clear')
  let y = 1 + roll(3)
  const start = y * cols,
    path = [start]
  for (let x = 1; x < cols; x++) {
    path.push(y * cols + x)
    if (x === cols - 1) break
    const choices = Array.from({ length: rows }, (_, i) => i).filter(
      (i) => y !== i && Math.abs(i - y) <= (stage === 0 ? 1 : 2),
    )
    const target = choices[roll(choices.length)]
    while (y !== target) {
      y += Math.sign(target - y)
      path.push(y * cols + x)
    }
  }
  const finish = path[path.length - 1]
  tiles[start] = 'start'
  tiles[finish] = 'finish'
  const count = [2, 2, 3, 4][stage]
  const keys = Array.from(
    { length: count },
    (_, i) => path[Math.floor(((i + 1) * path.length) / (count + 1))],
  )
  for (const i of keys) tiles[i] = 'key'
  const free = tiles.flatMap((_, i) => (path.includes(i) ? [] : [i]))
  const place = (tile: Tile) => {
    tiles[free.splice(roll(free.length), 1)[0]] = tile
  }
  // Put a bonus within one move of the guaranteed corridor.
  const border = free.filter((i) => path.some((p) => p !== finish && cellDistance(i, p) === 1))
  const bonus = border[roll(border.length)]
  tiles[bonus] = 'data'
  free.splice(free.indexOf(bonus), 1)
  place('battery')
  place('ore')
  place('data')
  for (let i = 0; i < 3 + stage; i++) place('storm')
  for (let i = 0; i < 3 + stage; i++) place('wall')
  return { tiles, keys, start, finish, capacity: path.length - 1 + Math.max(0, 2 - stage) }
}

export const energyCost = (stage: number) => 18 + stage * 8
export type Trace = { charge: number; progress: number; science: number; matter: number; complete: boolean }
export function trace(board: Board, route: number[], boost: boolean): Trace | null {
  if (route[0] !== board.start || route.length > board.tiles.length) return null
  let charge = board.capacity + (boost ? 3 : 0),
    progress = 0,
    science = 0,
    matter = 0
  for (let n = 1; n < route.length; n++) {
    const i = route[n],
      tile = board.tiles[i]
    if (
      !Number.isInteger(i) ||
      !tile ||
      tile === 'wall' ||
      cellDistance(i, route[n - 1]) !== 1 ||
      route.indexOf(i) !== n
    )
      return null
    charge -= tile === 'storm' ? 3 : 1
    if (charge < 0) return null
    if (tile === 'battery') charge += 3
    if (tile === 'key' && board.keys[progress++] !== i) return null
    if (tile === 'data') science += 16
    if (tile === 'ore') matter += 22
    if (tile === 'finish' && (progress !== board.keys.length || n !== route.length - 1)) return null
  }
  return { charge, progress, science, matter, complete: route.at(-1) === board.finish }
}

// Search the visible board only. Never inspect the simulation or the original corridor.
export function hint(board: Board, path: number[], boost: boolean): number | undefined {
  const search = (route: number[]): number | undefined => {
    const t = trace(board, route, boost)
    if (!t) return
    const p = route.at(-1)!
    if (t.complete) return p
    const goal = board.keys[t.progress] ?? board.finish
    const next = [p + 1, p + cols, p - 1, p - cols].sort(
      (a, b) => cellDistance(a, goal) - cellDistance(b, goal),
    )
    for (const cell of next) if (search([...route, cell]) !== undefined) return cell
  }
  return search(path)
}
type Field = {
  world: {
    relics: Discovery[]
    scans: number[]
    full: boolean
    nomad: number
    decode: number
    beacon: number
  }
  human: Game['human']
  first: boolean
  ending?: string
  year: number
}
export function relicBlock(g: Field, boost: boolean) {
  if (g.ending || g.first || g.world.relics.length >= chapters.length) return '当前不可用'
  if (g.human.used.length >= 2) return '本回合指令已用尽'
  if (g.human.used.includes('relic')) return '每回合可复原一处'
  if (g.human.energy < energyCost(g.world.relics.length)) return '能源不足'
  if (boost && g.human.matter < 25) return '超频需要 25 物质'
}
export type Sketch = { id: number; route: number[]; boost: boolean }
export type Solution = Sketch & { module: Blueprint }

// Drafts can survive a trip to another panel or turn, without reserving resources.
export function plot(game: Game, sketch: Sketch) {
  const { id, route, boost } = sketch
  if (
    game.ending ||
    game.first ||
    !game.stars[id] ||
    !eligible(game.world, id, rangeToHome(game.stars, id), game.known[id]?.richness)
  )
    return game
  const board = reconstruct(game.seed, id, game.world.relics.length)
  if (!trace(board, route, boost)) return game
  const sketches = { ...game.world.sketches, [id]: { id, route: [...route], boost } }
  return { ...game, world: { ...game.world, sketches } }
}
export function hasSite(g: Game) {
  return g.stars.some((s) => eligible(g.world, s.id, rangeToHome(g.stars, s.id), g.known[s.id]?.richness))
}
export function restore(game: Game, plan: Solution) {
  const { id, route, boost, module } = plan
  const w = game.world,
    stage = w.relics.length,
    site = game.stars[id]
  if (
    !site ||
    relicBlock(game, boost) ||
    !eligible(w, id, distance(game.stars[0], site), game.known[id]?.richness)
  )
    return game
  if (!chapters[stage].options.some((option) => option === module)) return game
  const t = trace(reconstruct(game.seed, id, stage), route, boost)
  if (!t?.complete) return game
  const g = structuredClone(game)
  g.world.sketches = {}
  g.human.used.push('relic')
  g.human.energy -= energyCost(stage)
  g.human.science += t.science
  g.human.matter += t.matter - (boost ? 25 : 0)
  g.world.relics.push({ id, module, year: g.year })
  record(
    g,
    site.name +
      '遗迹复原 · ' +
      chapters[stage].title +
      '。装配' +
      blueprints[module][0] +
      '，额外科研 +' +
      t.science +
      '、物质 +' +
      t.matter +
      '。',
    true,
    'good',
    id,
  )
  return g
}

export const beaconCost = { energy: 320, matter: 240, science: 200 }
export function beaconBlock(g: Field) {
  if (!g.world.full || g.first || g.ending || g.world.beacon || g.world.nomad) return '当前无法点火'
  if (g.year > 2900) return '剩余时间不足 100 年'
  if (g.world.relics.length < chapters.length || g.world.decode < 3 || g.human.stations < 2)
    return '尚未完成准备'
  if (g.human.used.includes('silence')) return '本回合已进入静默'
  if (g.human.used.length >= 2) return '本回合指令已用尽'
  if (
    g.human.energy < beaconCost.energy ||
    g.human.matter < beaconCost.matter ||
    g.human.science < beaconCost.science
  )
    return '储备不足'
}
export function ignite(game: Game) {
  if (beaconBlock(game)) return game
  const g = structuredClone(game)
  g.human.used.push('beacon')
  g.human.energy -= beaconCost.energy
  g.human.matter -= beaconCost.matter
  g.human.science -= beaconCost.science
  g.world.beacon = g.year + 100
  g.human.silent = false
  g.human.exposure = 100
  record(g, '长夜灯塔点火。广播持续至 ' + g.world.beacon + ' 年，期间无法静默。', true, 'alert')
  return g
}

export function rangeToHome(stars: Point[], id: number) {
  return distance(stars[0], stars[id])
}
