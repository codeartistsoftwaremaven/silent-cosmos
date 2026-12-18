import type { Civil, Packet } from './simulation'
import { random } from './galaxy'

// The first five characters coexist in this sector. Each has its own preferences.
const baselines = {
  探索者: [0.08, 0.98, 0.74, 0.18, 0.58, 0.74, 0.64],
  清除者: [0.98, 0.52, 0.02, 0.91, 0.42, 0.65, 0.91],
  守望者: [0.35, 0.45, 0.43, 0.72, 0.25, 0.96, 0.38],
  贸易者: [0.12, 0.83, 0.91, 0.23, 0.82, 0.77, 0.66],
  隐匿者: [0.14, 0.08, 0.08, 0.92, 0.16, 0.8, 0.24],
}
export function personality(trait: keyof typeof baselines, seed: number) {
  const state = { rng: seed }
  const [aggression, curiosity, trust, fear, expansion, rationality, ambition] = baselines[trait].map(
    (v) => v + (random(state) - 0.5) * 0.04,
  )
  return { aggression, curiosity, trust, fear, expansion, rationality, ambition }
}

export function reaction(c: Civil, p: Packet, year = p.due) {
  const r = c.life.relations[p.from]
  if (r?.truce > year || c.life.policy === '隐遁') return 'silence'
  if (r?.hate >= 60) return 'strike'
  if (r?.trust >= 60 && c.trait !== '清除者') return p.kind === 'leak' ? 'silence' : 'reply'
  const a = c.mind
  if (c.friends.includes(p.from)) return p.kind === 'leak' ? 'silence' : 'reply'
  const suspicion =
    (a.fear * p.threat) / 100 + 0.08 * Math.max(-2, Math.min(2, p.tech - c.tech)) * a.rationality
  const fight = a.aggression * 1.4 + suspicion
  const share = (p.kind === 'leak' ? 0 : a.curiosity * 0.7 + a.trust) - 0.25 * suspicion
  const hide = 0.25 + 0.56 * a.fear
  if (fight > Math.max(hide, share)) return 'strike'
  return share >= hide ? 'reply' : 'silence'
}
