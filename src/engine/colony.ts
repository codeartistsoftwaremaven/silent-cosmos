import { restriction } from './conflict'
import { copyGame } from './copy'
import type { Game } from './simulation'
import { distance, transit } from './galaxy'
import { record } from './campaign'

export const facilities = {
  array: { name: '轨道电站', resource: '能源', yield: 10, price: [0, 28, 0] },
  refinery: { name: '精炼厂', resource: '物质', yield: 8, price: [24, 18, 0] },
  campus: { name: '研究院', resource: '科研', yield: 7, price: [20, 26, 10] },
} as const
export type Facility = keyof typeof facilities
export const facilityTypes = Object.keys(facilities) as Facility[]
export const maxLevel = 3
export type Settlement = {
  name?: string
  levels: Record<Facility, number>
  work: { kind: Facility; due: number }[]
}
type Territory = Pick<Game['world'], 'blockades' | 'colonies' | 'mines' | 'settlements'>
type View = Pick<Game, 'human' | 'first' | 'ending' | 'year'> & {
  world: Territory & { full: boolean }
  stars: { x: number; y: number }[]
}

function siteFor(g: Game, id: number): Settlement {
  return (g.world.settlements[id] ??= { levels: { array: 0, refinery: 0, campus: 0 }, work: [] })
}
export function colonyName(g: { world: Territory; stars: { name: string }[] }, id: number) {
  return g.world.settlements[id]?.name ?? g.stars[id].name + ' II'
}
export function renameColony(game: Game, id: number, text: string) {
  const name = text.trim()
  if (
    !game.world.full ||
    game.first ||
    game.ending ||
    !game.world.colonies.includes(id) ||
    !name ||
    name.length > 12 ||
    name === colonyName(game, id)
  )
    return game
  const g = copyGame(game)
  siteFor(g, id).name = name
  record(g, g.stars[id].name + '的殖民星更名为「' + name + '」。', true, 'info', id)
  return g
}
export function colonyOutput(w: Territory, id: number) {
  const levels = w.settlements[id]?.levels
  const locked = !!w.blockades[id]
  const mine = !locked && w.mines.includes(id) ? 6 : 0
  const actual = (v: number) => (locked ? Math.floor(v / 2) : v)
  return {
    energy: actual(5 + (levels?.array ?? 0) * facilities.array.yield),
    matter: actual(5 + mine + (levels?.refinery ?? 0) * facilities.refinery.yield),
    science: actual(5 + (levels?.campus ?? 0) * facilities.campus.yield),
  }
}
export function territoryOutput(w: Territory) {
  const sum = {
    energy: 0,
    matter: 6 * w.mines.filter((id) => !w.blockades[id] && !w.colonies.includes(id)).length,
    science: 0,
  }
  for (const id of w.colonies) {
    const income = colonyOutput(w, id)
    sum.energy += income.energy
    sum.matter += income.matter
    sum.science += income.science
  }
  return sum
}
export function construction(g: View, id: number, kind: Facility) {
  const site = g.world.settlements[id]
  const level = site?.levels[kind] ?? 0
  const pending = site?.work.filter((job) => job.kind === kind) ?? []
  const next = level + pending.length + 1
  const [energy, matter, science] = facilities[kind].price.map((n) => n * next)
  const due = g.year + 2 * transit(distance(g.stars[0], g.stars[id]))
  const reason =
    restriction(g.world, id) ??
    (next > maxLevel
      ? '已排满'
      : g.human.energy < energy || g.human.matter < matter || g.human.science < science
        ? '可用资源不足'
        : undefined)
  return { level, next, energy, matter, science, due, pending, reason }
}
export function commission(game: Game, id: number, kind: Facility) {
  if (
    game.ending ||
    game.first ||
    !game.world.full ||
    !game.world.colonies.includes(id) ||
    !Object.hasOwn(facilities, kind)
  )
    return game
  const job = construction(game, id, kind)
  if (job.reason) return game
  const g = copyGame(game)
  const site = siteFor(g, id)
  site.work.push({ kind, due: job.due })
  g.human.energy -= job.energy
  g.human.matter -= job.matter
  g.human.science -= job.science
  g.human.used.push(kind)
  record(
    g,
    colonyName(g, id) +
      '已安排' +
      facilities[kind].name +
      ' ' +
      job.next +
      ' 级，预计 ' +
      job.due +
      ' 年收到回执。',
    true,
    'info',
    id,
  )
  return g
}
// Orders and acknowledgements each travel at light speed. Only confirmed facilities contribute.
export function confirmConstruction(g: Game) {
  for (const id of g.world.colonies) {
    const site = g.world.settlements[id]
    if (!site?.work.length) continue
    for (const job of site.work) {
      if (g.world.blockades[id]) {
        job.due++
        continue
      }
      if (job.due !== g.year) continue
      const level = ++site.levels[job.kind]
      const f = facilities[job.kind]
      record(
        g,
        colonyName(g, id) +
          '的' +
          f.name +
          '升至 ' +
          level +
          ' 级，每回合' +
          f.resource +
          ' +' +
          f.yield +
          '。',
        true,
        'good',
        id,
      )
    }
    site.work = site.work.filter((job) => job.due > g.year)
  }
}
