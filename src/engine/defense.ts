import { linked } from './assembly'
import { copyGame } from './copy'
import type { Game } from './simulation'
import { record } from './campaign'
import { has } from './relics'

export const plans = {
  shelter: {
    title: '加固避难所',
    energy: 35,
    matter: 24,
    detail: '磁暴损伤 −18，其他潮汐 −7。',
  },
  shield: { title: '碎星拦截网', energy: 24, matter: 45, detail: '碎星雨损伤 −22，其他潮汐 −5。' },
  relay: { title: '分布式通信', energy: 56, matter: 16, detail: '通信风暴损伤 −22，其他潮汐 −5。' },
  harvest: {
    title: '展开集能帆',
    energy: 0,
    matter: 18,
    detail: '潮汐抵达时获得 100 能源，稳定度额外损失 10。',
  },
  decoy: { title: '释放诱饵', energy: 38, matter: 12, detail: '损伤减少 20，隐匿科技每级再减 8，最低 8。' },
  corridor: {
    title: '联合救援',
    energy: 30,
    matter: 24,
    detail: '损伤减少 18，每个盟友再减 9，最多计算 3 个，最低 8。',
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
export const tideResponse = (kind: string): Plan =>
  kind === '磁暴' ? 'shelter' : kind === '碎星雨' ? 'shield' : 'relay'
export function tideLoss(w: View['world'], roll: number, plan?: Plan) {
  const d = w.domain,
    f = d.forecast
  const science = f.kind === '通信风暴' ? w.levels[2] * 3 : 0
  const hardening = w.levels[0] * (f.kind === '磁暴' ? 3 : 1) + w.levels[5] * (f.kind === '碎星雨' ? 3 : 1)
  const support =
    Math.min(9, 3 * (w.colonies.filter((id) => !w.blockades[id]).length + w.allies.length)) +
    (f.due - d.lastScan <= 100 ? 5 : 0)
  const mitigation =
    plan === 'shelter'
      ? f.kind === '磁暴'
        ? 18
        : 7
      : plan === 'relay' || plan === 'shield'
        ? plan === tideResponse(f.kind)
          ? 22
          : 5
        : 0
  const domes = d.sites.filter(
    (s) => s.ready && !w.blockades[s.id] && s.kind === 'dome' && (!w.nomad || s.id),
  ).length
  return (
    Math.max(
      0,
      17 +
        (w.dyson && plan !== tideResponse(f.kind) ? 36 : 0) +
        f.intensity +
        roll -
        science -
        hardening -
        support -
        3 * domes -
        Math.min(6, w.guards * 2) -
        mitigation,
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
      linked(w, 'shield') * 18 -
      7 * h.stations -
      (has(w, 'anchor') ? 16 : 0) -
      (plan === 'decoy'
        ? 20 + 8 * w.levels[4]
        : plan === 'corridor'
          ? 18 + 9 * Math.min(3, w.allies.length)
          : plan === 'intercept'
            ? 44
            : plan === 'evacuate'
              ? 16
              : 0),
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
  if (
    (wave.from === 0) !==
    (plan === 'shelter' || plan === 'harvest' || plan === 'shield' || plan === 'relay')
  )
    return '不适用'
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
  const g = copyGame(game)
  g.world.achievements.window = g.world.achievements.deployed = true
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
