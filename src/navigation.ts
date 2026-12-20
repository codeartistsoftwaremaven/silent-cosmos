import { restriction } from './engine/conflict'
import { baseFor, type Port } from './engine/ports'
import { distance, transit } from './engine/galaxy'
import { projects } from './engine/campaign'
import { costs, orders, type PublicGame } from './engine/simulation'
import { surveyBonus } from './engine/survey'
import { eligible } from './engine/relics'

export type Sector = 'survey' | 'industry' | 'contact' | 'flight' | 'colonies'
export type Mission =
  | 'probe'
  | 'scout'
  | 'mine'
  | 'colony'
  | 'settle'
  | 'trade'
  | 'ally'
  | 'signal'
  | 'attack'
export type Route = PublicGame['routes'][number]
export const surveyInFlight = (g: PublicGame, id: number) =>
  g.routes.some((r) => r.to === id && ['probe', 'scan', 'scout'].includes(r.kind))
export function course(g: PublicGame, id: number, kind: Mission, port: Port = null) {
  const from = kind === 'settle' ? 0 : baseFor(g, id, port)
  const d = distance(g.stars[from], g.stars[id])
  const radio = ['signal', 'trade', 'ally'].includes(kind)
  const speed = radio ? 1 : kind === 'scout' ? 0.9 : g.speed
  const arrival = g.year + transit(d, speed)
  const reply = arrival + transit(d)
  const price = kind === 'signal' || kind === 'probe' ? costs[kind] : (projects[kind].slice(1, 4) as number[])
  const label = kind === 'signal' || kind === 'probe' ? orders[kind] : projects[kind][0]
  const exposure = kind === 'signal' ? 24 : kind === 'probe' ? 10 : kind === 'scout' ? 0 : radio ? 15 : 8
  const first = !g.world.scans.includes(id) && !surveyInFlight(g, id)
  const bonus =
    first && (kind === 'probe' || kind === 'scout')
      ? surveyBonus(distance(g.stars[0], g.stars[id]), g.world.scans.length).deep
      : 0
  return { from, d, arrival, reply, price, label, exposure, bonus, radio }
}
export function returning(r: Route) {
  return ['scan', 'receipt', 'courier'].includes(r.kind)
}
export function routeName(r: Route) {
  if (r.kind === 'receipt')
    return (r.task && r.task in projects ? projects[r.task as keyof typeof projects][0] : '任务') + '回执'
  if (r.kind === 'courier') return '商报回传'
  if (r.kind === 'contract') return '商队侦察'
  if (r.kind === 'envoy') return '外交特使'
  if (r.kind === 'scan') return '数据回传'
  if (r.kind === 'signal') return '定向信号'
  if (r.kind === 'probe') return '探测器'
  return r.kind in projects ? projects[r.kind as keyof typeof projects][0] : '航行'
}
export function eta(g: PublicGame, r: Route) {
  const d = distance(g.stars[r.from], g.stars[r.to])
  if (returning(r)) return r.due + ' 年传回'
  if (['probe', 'scout', 'contract', 'mine', 'colony', 'attack'].includes(r.kind))
    return r.due + transit(d) + ' 年传回'
  return r.due + ' 年抵达'
}
export function onMap(g: PublicGame, id: number) {
  const s = g.stars[id]
  return g.world.full && eligible(g.world, id, distance(s, g.stars[0]), s.report?.richness)
}
export function missionsAt(g: PublicGame, id: number, sector: Sector): Mission[] {
  const w = g.world
  const industry: Mission[] = [],
    comms: Mission[] = []
  if (w.full) {
    if (w.nomad && (w.colonies.includes(id) || g.stars[id].report?.tech === 0)) industry.push('settle')
    if (g.stars[id].report?.tech === 0) {
      if (!w.mines.includes(id)) industry.push('mine')
      if (w.levels[5] && !w.colonies.includes(id)) industry.push('colony')
    }
    if (g.contacts.includes(id)) {
      if (w.traded.includes(id) && !w.allies.includes(id)) comms.push('ally')
      comms.push('trade')
    }
  }
  comms.push('signal')
  if (w.full && w.levels[3] >= 2 && g.stars[id].report?.tech && !w.allies.includes(id)) comms.push('attack')
  const survey: Mission[] = w.full && w.levels[4] ? ['probe', 'scout'] : ['probe']
  if (sector === 'contact') return [...comms, ...industry, ...survey]
  if (sector === 'industry' || g.world.scans.includes(id)) return [...industry, ...survey, ...comms]
  return [...survey, ...industry, ...comms]
}
export function targets(g: PublicGame, sector: Sector, port: Port = null): number[] {
  if (sector === 'colonies') return g.world.colonies.slice()
  if (sector === 'flight') return [...new Set([...g.routes].sort((a, b) => a.due - b.due).map((r) => r.to))]
  const d = (id: number) => distance(g.stars[baseFor(g, id, port)], g.stars[id])
  const near = g.stars
    .slice(1)
    .filter((s) => !g.world.colonies.includes(s.id))
    .map((s) => s.id)
    .sort((a, b) => d(a) - d(b))
  if (sector === 'industry') return near.filter((i) => g.stars[i].report?.tech === 0 || onMap(g, i))
  if (sector === 'contact') return near.filter((i) => g.stars[i].report?.tech || g.contacts.includes(i))
  const unknown = near.filter(
    (i) => !g.world.scans.includes(i) && !surveyInFlight(g, i) && !g.stars[i].report?.tech,
  )
  // Offer different time / science tradeoffs. Do not use the hidden richness or population.
  const choices: number[] = []
  for (const min of [0, 24, 48]) {
    const id = unknown.find((i) => !choices.includes(i) && distance(g.stars[i], g.stars[0]) >= min)
    if (id !== undefined) choices.push(id)
  }
  return [...new Set([...choices, ...unknown])].slice(0, 3)
}
export function destinationSummary(g: PublicGame, id: number, sector: Sector, port: Port = null) {
  if ((sector === 'colonies' || sector === 'industry') && g.world.blockades[id])
    return restriction(g.world, id)!
  if (sector === 'colonies') {
    const n = g.world.settlements[id]?.work.length ?? 0
    return n ? n + ' 项在建' : '管理领地'
  }
  if (sector === 'flight') {
    const flight = g.routes.find((r) => r.to === id)
    return flight ? eta(g, flight) : '任务结束'
  }
  if (sector === 'industry') {
    const richness = g.stars[id].report?.richness
    return richness ? '丰度 ' + richness + '%' : '丰度未知'
  }
  if (sector === 'contact') return g.contacts.includes(id) ? '已接触' : '收到信号'
  return course(g, id, 'probe', port).reply + ' 年回传'
}
export function recentScan(g: PublicGame) {
  return g.log.find((e) => e.year > g.year - 10 && e.target !== undefined && e.text.includes('探测数据传回'))
}
