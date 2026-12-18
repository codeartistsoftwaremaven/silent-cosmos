import type { Game } from './simulation'
import { record } from './campaign'
import { has } from './relics'

export const plans = {
  shelter: {
    title: '加固避难所',
    energy: 35,
    matter: 24,
    detail: '本次辐射潮对稳定度的损伤减少 18，最低为 0。',
  },
  harvest: {
    title: '展开集能帆',
    energy: 0,
    matter: 18,
    detail: '潮汐抵达时获得 100 能源，稳定度额外损失 10。',
  },
  intercept: { title: '轨道拦截', energy: 65, matter: 42, detail: '削减 44 点来袭损伤，最低仍受 8 点。' },
  evacuate: {
    title: '疏散居民',
    energy: 20,
    matter: 18,
    detail: '人口免受本次袭击，稳定度损伤减少 16，最低 8。',
  },
} as const
export type Plan = keyof typeof plans
export type Warning = { target?: number; from: number; due: number; tech: number; plan?: Plan }
type View = {
  year: number
  ending?: string
  first: boolean
  world: Omit<Game['world'], 'history'>
  human: Game['human']
}
export const nextTide = (year: number) => year + 100 - (year % 100)
export function tideLoss(w: View['world'], roll: number, plan?: Plan) {
  return (
    Math.max(
      0,
      24 + roll - w.levels[0] * 6 - w.levels[5] * 4 - w.guards * 2 - (plan === 'shelter' ? 18 : 0),
    ) + (plan === 'harvest' ? 10 : 0)
  )
}
export function attackLoss(g: View, tech: number, plan?: Plan) {
  const w = g.world,
    h = g.human
  const defense = w.full ? 4 * h.tech + 10 * w.levels[3] + 18 * w.guards : 10 * h.tech
  return Math.max(
    8,
    106 +
      5 * tech -
      defense -
      7 * h.stations -
      (has(w, 'anchor') ? 16 : 0) -
      (plan === 'intercept' ? 44 : plan === 'evacuate' ? 16 : 0),
  )
}
export function outlook(g: View): Warning[] {
  const waves = [...g.world.warnings]
  if (g.world.full)
    waves.push({ from: 0, tech: 0, due: nextTide(g.year), plan: g.world.tidePlan ?? undefined })
  return waves.sort((a, b) => a.due - b.due)
}
export function urgent(g: View) {
  return g.world.warnings.length > 0 || (g.world.full && nextTide(g.year) - g.year <= 20)
}
export function planBlock(g: View, wave: Warning, plan: Plan) {
  if (g.first || g.ending || !Object.hasOwn(plans, plan)) return '当前不可用'
  if (wave.plan) return '已有预案'
  if ((wave.from === 0) !== (plan === 'shelter' || plan === 'harvest')) return '不适用'
  if (!wave.from && wave.due - g.year > 20) return '提前 20 年可部署'
  if (g.human.energy < plans[plan].energy || g.human.matter < plans[plan].matter) return '储备不足'
}
export type Deployment = { target?: number; from: number; due: number; plan: Plan }
export function prepare(game: Game, { from, due, plan, target }: Deployment) {
  // Every threat on this list was announced by an arrived packet, or is a predictable tide.
  const wave = outlook(game).find(
    (w) => w.from === from && w.due === due && (w.target ?? 0) === (target ?? 0) && !w.plan,
  )
  if (!wave || planBlock(game, wave, plan)) return game
  const g = structuredClone(game)
  g.human.used.push('prepare')
  g.human.energy -= plans[plan].energy
  g.human.matter -= plans[plan].matter
  if (!from) g.world.tidePlan = plan
  else
    g.world.warnings.find(
      (w) => w.from === from && w.due === due && (w.target ?? 0) === (target ?? 0) && !w.plan,
    )!.plan = plan
  record(
    g,
    '已部署' +
      plans[plan].title +
      '，应对 ' +
      due +
      ' 年的' +
      (from ? g.stars[from].name + '来袭' : '辐射潮') +
      '。',
    true,
  )
  return g
}
