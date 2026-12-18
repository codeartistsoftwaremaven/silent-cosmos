import { distance, type Point } from './galaxy'
import type { Packet } from './simulation'
type Network = { stars: Point[]; world: { colonies: number[] } }
export type Port = number | null
export const portsOf = (g: Network) => [0, ...g.world.colonies]
export function baseFor(g: Network, id: number, choice: Port = null) {
  if (choice !== null) return choice
  return g.world.colonies.reduce(
    (best, port) =>
      port !== id && distance(g.stars[port], g.stars[id]) < distance(g.stars[best], g.stars[id])
        ? port
        : best,
    0,
  )
}
export function portBlock(g: Network, id: number, port: Port) {
  if (port !== null && !portsOf(g).includes(port)) return '请选择己方出发港'
  if (port === id) return '请更换出发港或目标'
}
export const outbound = (p: Packet) => p.from === (p.port ?? 0) && p.kind !== 'leak' && p.kind !== 'broadcast'
export const sameTask = (queue: Packet[], kind: Packet['kind'], id: number) =>
  queue.some((p) => (outbound(p) ? p.kind === kind && p.to === id : p.task === kind && p.from === id))
