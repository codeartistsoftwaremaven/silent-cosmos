import type { PublicGame } from './engine/simulation'
import { colonyName } from './engine/colony'
import { portsOf, baseFor } from './engine/ports'
import { useGame } from './store'
export const portName = (g: PublicGame, id: number) => (id ? colonyName(g, id) : g.stars[0].name)
export function PortPicker({ g, target }: { g: PublicGame; target?: number }) {
  const { port, setPort } = useGame()
  if (!g.world.colonies.length) return null
  return (
    <label className="mission-picker port-picker">
      出发港
      <select
        aria-label="出发港"
        value={port ?? ''}
        onChange={(e) => setPort(e.target.value === '' ? null : Number(e.target.value))}
      >
        <option value="">自动 · {target ? portName(g, baseFor(g, target)) : '最近港口'}</option>
        {portsOf(g).map((i) => (
          <option key={i} value={i} disabled={i === target}>
            {portName(g, i)}
          </option>
        ))}
      </select>
    </label>
  )
}
