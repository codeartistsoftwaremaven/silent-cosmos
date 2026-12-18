import type { Game } from './simulation'
// History entries and completed frames are immutable. Only the append lists need a new owner.
export function copyGame(game: Game): Game {
  const { frames, log, world, ...rest } = game
  const { history, ...w } = world
  const next = structuredClone({ ...rest, world: w })
  return {
    ...next,
    frames: frames.slice(),
    log: log.slice(),
    world: { ...next.world, history: history.slice() },
  }
}
