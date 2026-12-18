import { fragments, record } from './campaign'
import type { Game } from './simulation'

export function channel(seed: number, stage: number) {
  return {
    frequency: 25 + ((seed + stage * 37) % 54),
    phase: stage === 0 ? 0 : 18 + ((seed + stage * 11) % 62),
  }
}
export function match(seed: number, stage: number, frequency: number, phase: number) {
  if (![frequency, phase].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) return 0
  const target = channel(seed, stage)
  return Math.max(0, 100 - Math.abs(target.frequency - frequency) * 2 - Math.abs(target.phase - phase) * 2)
}
export function decodeManual(game: Game, frequency: number, phase: number) {
  const stage = game.world.decode
  if (
    !game.world.full ||
    stage >= fragments.length ||
    game.first ||
    game.ending ||
    game.human.used.length >= 2 ||
    match(game.seed, stage, frequency, phase) < 94
  )
    return game
  const g = structuredClone(game)
  g.human.used.push('decode')
  record(g, '锁定第 ' + (stage + 1) + ' 段脉冲。' + fragments[g.world.decode++], true, 'good', 1)
  return g
}
