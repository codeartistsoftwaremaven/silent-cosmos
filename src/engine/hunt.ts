import { adapted } from './assembly'
import type { Civil, Game, Packet } from './simulation'
import { distance, transit, type Point } from './galaxy'
import { record, send } from './campaign'

type Trace = { year: number; heat: number; samples: number; growth: number; verified: number }
export const searchState = () => ({ traces: {} as Partial<Record<number, Trace>>, next: 0 })
export type Intruder = { id: number; due: number; masked: boolean }
export const maskExposure = 30
export const maskCost = (level: number) => ({ energy: 60 - 10 * level, science: 32 - 6 * level })

// Passive infrared observations reveal neither an identity nor a technology level.
export function radiate(g: Game) {
  if (!g.world.full || g.year % 40) return
  const h = g.human,
    w = g.world
  for (const id of [0, ...w.colonies]) {
    if (w.blockades[id] || (!id && w.nomad)) continue
    const industry = id
      ? Object.values(w.settlements[id]?.levels ?? {}).reduce((a, b) => a + b, 0) +
        (w.mines.includes(id) ? 2 : 0)
      : h.plants + h.stations + Math.floor(h.tech / 3) + (w.dyson ? 5 : 0)
    const heat = Math.max(
      0,
      4 +
        industry +
        w.domain.sites.filter((s) => s.id === id && s.ready).length +
        (h.silent ? -1 : 2) +
        Math.floor(h.exposure / 20) -
        2 * w.levels[4] -
        (adapted(w, 'veil') ? 2 : 0),
    )
    if (!heat) continue
    for (const c of g.aliens) send(g, 'heat', id, c.id, 0, 1, heat)
  }
}
function wary(c: Civil, id: number, year: number) {
  const r = c.life.relations[id]
  return (
    c.life.policy === '隐遁' ||
    c.cooldown > year ||
    c.friends.includes(id) ||
    c.friends.includes(0) ||
    (!!r && (r.truce > year || (r.trust >= 60 && r.hate < 40)))
  )
}
// Invoked by intent. Nothing except the listener's own archive and public geometry.
export function pursuit(c: Civil, chart: Point[], year: number) {
  const l = c.life,
    search = l.search
  if (
    l.capital < 16 ||
    year < search.next ||
    !(c.trait === '清除者' || c.trait === '守望者' || l.policy === '复仇')
  )
    return
  const targets = Object.entries(search.traces)
    .flatMap(([key, t]) => {
      const id = Number(key)
      if (!t || year - t.year > 140 || wary(c, id, year)) return []
      const verified = t.verified > 0 && year - t.verified <= 120
      const rising = t.growth > 0 || t.heat >= 7
      if (c.trait === '守望者' && !rising && !verified) return []
      if (!verified && t.samples < 2) return []
      return [{ id, verified, priority: (verified ? 100 : 0) + t.heat + t.growth * 2 }]
    })
    .sort((a, b) => b.priority - a.priority || a.id - b.id)
  const best = targets[0]
  if (!best) return
  const to = best.id,
    t = search.traces[to]!
  if (best.verified) {
    if (l.capital < 32) return
    const tech = c.intel[to]?.tech ?? 0
    t.verified = 0
    search.next = year + 100
    if (c.trait === '守望者' && tech <= c.tech && t.heat < 9 && t.growth <= 0) return
    l.capital -= 32
    c.cooldown = year + 90
    return { order: 'hunt' as const, to }
  }
  l.capital -= 16
  const d = distance(chart[c.id], chart[to])
  search.next = year + transit(d, 0.8) + 30 + transit(d)
  return { order: 'recon' as const, to }
}
export function receiveSearch(g: Game, p: Packet, c?: Civil) {
  const w = g.world
  if (p.kind === 'heat' || p.kind === 'sample') {
    if (!c || c.id !== p.to) return true
    const traces = c.life.search.traces,
      t = traces[p.from]
    if (p.kind === 'heat') {
      const d = distance(g.stars[p.from], g.stars[p.to])
      if (p.threat + Math.min(2, c.life.industry[2]) < 2 + Math.floor(d / 30) || (t && p.sent <= t.year))
        return true
      traces[p.from] = {
        year: p.sent,
        heat: p.threat,
        growth: t ? p.threat - t.heat : 0,
        samples: t && p.sent - t.year <= 80 ? t.samples + 1 : 1,
        verified: t?.verified ?? 0,
      }
    } else if (t) {
      if (!p.tech) {
        delete traces[p.from]
        c.life.search.next = Math.max(c.life.search.next, g.year + 80)
      } else {
        t.verified = p.sent
        if ((c.intel[p.from]?.year ?? 0) <= p.sent)
          c.intel[p.from] = { year: p.sent, tech: p.tech, human: true, origin: '探测' }
      }
    }
    return true
  }
  if (p.kind === 'recon') {
    if (!p.to && w.nomad) {
      g.queue.push({ ...p, kind: 'watch', sent: g.year, due: g.year + 30 })
      return true
    }
    const due = g.year + 30,
      id = p.to
    if (!w.intruders.some((s) => s.id === id && s.due === due)) {
      w.intruders.push({ id, due, masked: false })
      record(
        g,
        g.stars[id].name + '发现未知侦察器。可在 ' + due + ' 年前从星区态势干扰扫描。',
        true,
        'alert',
        id,
      )
    }
    g.queue.push({ ...p, kind: 'watch', sent: g.year, due })
    return true
  }
  if (p.kind === 'watch') {
    const site = w.intruders.find((s) => s.id === p.to && s.due === g.year)
    if (!site && (p.to || !w.nomad)) return true
    send(g, 'sample', p.to, p.from, site?.masked || (!p.to && w.nomad) ? 0 : g.human.tech)
    return true
  }
  return false
}
export function vacateHome(g: Game) {
  g.world.intruders = g.world.intruders.filter((s) => s.id !== 0)
  g.world.warnings = g.world.warnings.filter((s) => !!s.target)
  g.world.era.ascent = null
}
export function finishSearch(g: Game) {
  const remaining = g.world.intruders.filter((s) => s.due > g.year)
  for (const s of g.world.intruders)
    if (s.due === g.year)
      record(
        g,
        g.stars[s.id].name +
          (s.masked ? '的干扰生效，侦察器未取得有效读数。' : '的侦察器已发回数据。留意后续舰队预警。'),
        true,
        s.masked ? 'good' : 'alert',
        s.id,
      )
  g.world.intruders = remaining
}
