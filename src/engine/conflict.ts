import type { Game } from './simulation'
import type { Front } from './war'

export const margin = 20
export type Blockade = { battle: number; damage: number }
export type Restricted = { blockades: Partial<Record<number, Blockade>> }
export function closure(w: Restricted, id: number) {
  const b = w.blockades[id]
  return b ? Math.max(b.battle, b.damage) : 0
}
export function restriction(w: Restricted, id: number) {
  const end = closure(w, id)
  if (end) return '航道封锁至 ' + end + ' 年'
}
export function damagePort(g: Game, id: number) {
  if (!id || !g.world.colonies.includes(id)) return ''
  const b = (g.world.blockades[id] ??= { battle: 0, damage: 0 })
  b.damage = Math.max(b.damage, g.year + margin)
  return '殖民港受损，停建、停航，产出减半至 ' + closure(g.world, id) + ' 年。'
}
export const reported = (f: Front, year: number) => f.detected !== undefined && f.detected <= year
// A reported danger closes the lane as soon as the disruption signal arrives,
// or proactively at the forecast clash if the relay is farther than 20 ly.
export const embargoStart = (f: Front) => Math.min(f.news - margin, f.clash)
export const inBattle = (f: Front, year: number) => year >= f.clash - margin && year < f.clash + margin
// Dispatch decisions see only delivered forecasts. Arrivals use actual local conditions.
export function flightBlock(g: Pick<Game, 'world' | 'war' | 'year'>, id: number, arrival: number) {
  const stop = restriction(g.world, id)
  if (stop) return stop
  const f = g.war.fronts.find(
    (f) => f.id === id && reported(f, g.year) && !relieved(f) && inBattle(f, arrival),
  )
  if (f) return '抵达时处于交战区，预计 ' + (f.clash + margin) + ' 年后可登陆'
}
export function hostileOrbit(g: Game, id: number) {
  return (
    g.war.fronts.some((f) => f.id === id && inBattle(f, g.year) && !relieved(f)) ||
    (g.world.blockades[id]?.damage ?? 0) > g.year
  )
}
export const relieved = (f: Front) =>
  !!f.winner && f.sorties.some((s) => s.side === f.winner && s.due <= f.clash)
