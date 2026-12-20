import { pursuit, searchState } from './hunt'
import { distance, random, transit, type Point } from './galaxy'
import { record, send } from './campaign'
import type { Civil, Game, Packet } from './simulation'

export const paths = ['防卫', '航运', '学术'] as const
export type Policy = '勘探' | '互市' | '封锁' | '复仇' | '隐遁'
export type Bond = { trust: number; fear: number; hate: number; profit: number; truce: number; last: number }
export const freshLife = (seed: number) => ({
  rng: seed >>> 0,
  search: searchState(),
  capital: 22,
  embargo: 0,
  shelter: undefined as number | undefined,
  budget: 0,
  industry: [0, 0, 0],
  policy: '勘探' as Policy,
  relations: {} as Record<number, Bond>,
  witnessed: [] as number[],
  pending: [] as number[],
  territory: {} as Record<number, number>,
  losses: 0,
  death: null as null | { year: number; cause: '人类远征' | '文明战争' | '大过滤器'; by: number },
})
export type Life = ReturnType<typeof freshLife>
export const clocks = () => ({
  confirmed: [] as { id: number; trait: Civil['trait'] }[],
  wars: 0,
  firstAttack: null as number | null,
  cause: '',
})
export function frame(g: Game) {
  return {
    year: g.year,
    human: {
      population: g.human.population,
      stability: g.human.stability,
      tech: g.human.tech,
      colonies: g.world.colonies.slice(),
      nomad: g.world.nomad,
    },
    peoples: g.aliens.map((c) => ({
      id: c.id,
      alive: c.alive,
      policy: c.life.policy,
      tech: c.tech,
      posts: c.outposts.slice(),
      research: c.life.industry.slice(),
      losses: c.life.losses,
      fall: c.life.death,
    })),
  }
}
export type Frame = ReturnType<typeof frame>
export function seedSignals(g: Game) {
  if (!g.world.full) return
  for (const a of g.aliens)
    for (const b of g.aliens) {
      if (a.id === b.id) continue
      const due = 2300 + transit(distance(g.stars[a.id], g.stars[b.id]))
      const report = b.intel[a.id]
      if (report && report.year > 2300) continue
      if (due <= g.year) {
        b.intel[a.id] ??= { year: 2300, tech: 1, origin: '信号' }
      } else {
        delete b.intel[a.id]
        if (!g.queue.some((p) => p.kind === 'ancient' && p.from === a.id && p.to === b.id))
          g.queue.push({ kind: 'ancient', from: a.id, to: b.id, sent: 2300, due, tech: 1, threat: 0 })
      }
    }
}
export function upgradeLife(g: Game) {
  // Keep later reports, but discard pending orders based on impossible opening intel.
  for (const c of g.aliens) c.life ??= freshLife(g.seed ^ Math.imul(c.id, 982451653))
  g.queue = g.queue.filter(
    (p) =>
      !['hail', 'war', 'exchange'].includes(p.kind) ||
      p.sent >= 2300 + transit(distance(g.stars[p.from], g.stars[p.to])),
  )
  seedSignals(g)
  g.stats ??= clocks()
  g.frames ??= [frame(g)]
}
const clamp = (n: number) => Math.max(0, Math.min(100, n))
export function bond(c: Civil, id: number) {
  return (c.life.relations[id] ??= {
    trust: Math.round(50 * c.mind.trust),
    fear: 0,
    hate: 0,
    profit: 0,
    truce: 0,
    last: 0,
  })
}
export function witness(c: Civil, id: number) {
  if (!c.intel[id]?.tech || c.life.witnessed.includes(id)) return false
  c.life.witnessed.push(id)
  c.intel[id]!.tech = 0
  c.friends = c.friends.filter((i) => i !== id)
  c.mind.fear = Math.min(1, c.mind.fear + 0.27)
  c.mind.trust *= 0.7
  c.mind.curiosity *= 0.7
  if (c.life.witnessed.length >= 3) c.life.policy = '隐遁'
  return true
}
export function fall(g: Game, c: Civil, by: number, cause: '人类远征' | '文明战争' | '大过滤器') {
  if (!c.alive) return
  c.alive = false
  c.life.death = { year: g.year, cause, by }
  record(g, g.stars[c.id].name + '母星在' + cause + '中陷落，最后一段载波正在远行。')
  for (const target of [0, ...g.aliens.map((a) => a.id)])
    if (target !== c.id) send(g, 'ruin', c.id, target, 0, 1, 0, c.trait)
}
function learn(c: Civil, p: Packet) {
  if ((c.intel[p.from]?.year ?? 0) <= p.sent) c.intel[p.from] = { year: p.sent, tech: p.tech, origin: '信号' }
}
// The decision maker has no access to other civilizations or hidden richness.
export function intent(
  c: Civil,
  chart: Point[],
  year: number,
): { change: boolean; branch: number | null } & (
  | { order?: undefined }
  | { order: 'recon' | 'hunt' | 'expand' | 'war' | 'hail'; to: number }
) {
  const l = c.life,
    m = c.mind
  l.capital = Math.min(
    120,
    l.capital + (c.trait === '贸易者' ? 7 : 5) + Object.values(l.territory).reduce((a, b) => a + b, 0),
  )
  const before = l.policy
  const enemies = Object.keys(c.intel)
    .map(Number)
    .filter((i) => i !== 0 && i !== c.id && c.intel[i]?.tech && !c.intel[i]?.human)
  const score = (i: number) => {
    const r = bond(c, i)
    return (
      r.hate * 2 +
      r.profit +
      r.trust * m.trust -
      r.fear * m.fear +
      (c.tech - c.intel[i]!.tech) * m.aggression * 6 -
      (r.truce > year ? 200 : 0) -
      Math.max(0, 60 - year + r.last)
    )
  }
  for (const i of enemies) bond(c, i)
  enemies.sort((a, b) => score(b) - score(a) || a - b)
  const target = enemies[0],
    r = target === undefined ? undefined : bond(c, target)
  const updated: Policy =
    l.witnessed.length >= 3 || (m.fear > 0.94 && m.aggression < 0.5) || c.trait === '隐匿者'
      ? '隐遁'
      : r && r.hate > 45
        ? '复仇'
        : m.aggression > 0.68
          ? '封锁'
          : m.trust > 0.8 || (r && r.profit > 12)
            ? '互市'
            : '勘探'
  l.policy = updated
  const branch =
    updated === '封锁' || updated === '复仇'
      ? 0
      : updated === '互市' || (updated === '勘探' && l.industry[1] < 2)
        ? 1
        : 2
  const research = l.industry[branch] >= 4 ? l.industry.indexOf(Math.min(...l.industry)) : branch
  const invest = l.embargo > year ? 0 : Math.min(l.capital, 2 + Math.floor(3 * m.rationality))
  l.capital -= invest
  if (!(l.embargo > year)) l.budget += invest + l.industry[2] + (c.trait === '隐匿者' ? 2 : 0)
  const price = 26 + 6 * l.industry[research]
  const upgrade = !(l.embargo > year) && l.budget >= price
  if (upgrade) {
    l.industry[research]++
    c.tech++
    l.budget -= price
  }
  const change = before !== updated
  const idle = { change, branch: upgrade ? research : null }
  if (updated === '隐遁') return idle
  const hunt = pursuit(c, chart, year)
  if (hunt) return { ...idle, ...hunt }
  if (
    l.capital >= 20 &&
    Object.keys(l.territory).length + l.pending.length < 3 &&
    random(l) < 0.07 + 0.12 * m.expansion
  ) {
    const candidates = chart
      .map((s, id) => ({ id, d: distance(s, chart[c.id]) }))
      .filter(
        (s) =>
          s.id &&
          s.id !== c.id &&
          !c.intel[s.id]?.tech &&
          !(s.id in l.territory) &&
          !l.pending.includes(s.id),
      )
      .sort((a, b) => a.d - b.d)
    const site = candidates[Math.floor(random(l) * Math.min(4, candidates.length))]
    if (site) {
      l.capital -= 20
      l.pending.push(site.id)
      return { ...idle, order: 'expand' as const, to: site.id }
    }
  }
  if (!target || !r || r.truce > year || year - r.last < 70 || random(l) > 0.12 + 0.2 * m.ambition)
    return idle
  const hostile =
    updated === '复仇' || updated === '封锁' || (c.trait === '守望者' && c.intel[target]!.tech > c.tech)
  if (hostile && l.capital >= 28) {
    r.last = year
    l.capital -= 28
    return { ...idle, order: 'war' as const, to: target }
  }
  if (l.capital >= 8) {
    l.capital -= 8
    r.last = year
    return { ...idle, order: 'hail' as const, to: target }
  }
  return idle
}
export function pulse(g: Game, c: Civil) {
  const next = intent(c, g.stars, g.year),
    name = g.stars[c.id].name
  if (next.change) record(g, name + '转向' + c.life.policy + '战略。')
  if (next.branch !== null)
    record(g, name + '投入' + paths[next.branch] + '研究，科技达到 ' + c.tech + ' 级。')
  if (!next.order) return
  const { to, order } = next
  if (order === 'recon') {
    send(g, 'recon', c.id, to, 0, 0.8)
    record(g, name + '追踪工业余热，向' + g.stars[to].name + '派出侦察器。')
  } else if (order === 'hunt') {
    send(g, 'warn', c.id, to, c.tech, 1, 0, undefined, to)
    send(g, 'strike', c.id, to, c.tech, 0.56, 0, undefined, to)
    record(g, name + '收到侦察回传，向' + g.stars[to].name + '派出猎杀舰队。')
  } else if (order === 'expand')
    send(
      g,
      order,
      c.id,
      to,
      c.tech,
      Math.min(0.84, (c.trait === '探索者' ? 0.54 : 0.44) + 0.06 * c.life.industry[1]),
    )
  else if (order === 'war') {
    send(g, order, c.id, to, c.tech, 0.6, c.life.industry[0] + (c.trait === '清除者' ? 2 : 0))
    record(
      g,
      name +
        '向' +
        g.stars[to].name +
        '派出远征军，目标为' +
        (c.life.policy === '复仇' ? '报复' : '封锁航道') +
        '。',
    )
  } else send(g, order, c.id, to, c.trait === '清除者' ? 1 : c.tech)
}
export function retire(g: Game, id: number) {
  const w = g.world
  w.achievements.pact ||= w.allies.includes(id)
  w.achievements.contact ||= g.contacts.includes(id)
  w.allies = w.allies.filter((i) => i !== id)
  if (w.allies.length < 3) w.allianceTurns = 0
  g.contacts = g.contacts.filter((i) => i !== id)
  if (w.era) {
    w.era.accords = w.era.accords.filter((a) => a.id !== id)
    for (const a of w.era.appeals)
      if (!a.pending && !a.outcome && a.from === id) a.outcome = '母星已失联，航线关闭。'
  }
  delete g.delegates[id]
  w.domain.awaiting = w.domain.awaiting.filter((i) => i !== id)
  delete w.domain.dispatches[id]
}
export function receiveLife(g: Game, p: Packet, c?: Civil) {
  const k = p.kind,
    name = g.stars[p.to].name,
    source = g.stars[p.from].name
  if (k === 'ruin') {
    if (!p.to) {
      if (p.signature && !g.stats.confirmed.some((r) => r.id === p.from))
        g.stats.confirmed.push({ id: p.from, trait: p.signature })
      const old = g.known[p.from]
      const known =
        g.world.era.appeals.some((a) => a.from === p.from) ||
        !!old?.tech ||
        g.contacts.includes(p.from) ||
        g.world.allies.includes(p.from) ||
        !!g.delegates[p.from]
      retire(g, p.from)
      if (!known) return true
      if (old && old.year <= p.sent) g.known[p.from] = { ...old, year: p.sent, tech: 0, origin: '观测' }
      record(
        g,
        source + '的最后一束信号抵达。' + p.sent + ' 年母星辐射骤升，此后再无回音。',
        true,
        'alert',
        p.from,
      )
    } else if (c && c.id === p.to && witness(c, p.from)) {
      c.intel[p.from]!.year = p.sent
      record(g, name + '目睹' + source + '覆灭，已失去 ' + c.life.witnessed.length + ' 个已知文明。')
    }
    return true
  }
  if (k === 'settledAI') {
    if (c && c.id === p.to) {
      c.life.pending = c.life.pending.filter((i) => i !== p.from)
      if (p.tech) c.life.territory[p.from] = p.tech
      else c.intel[p.from] = { year: p.sent, tech: 1, origin: '观测' }
    }
    return true
  }
  if (!['ancient', 'war', 'exchange', 'hail', 'armistice'].includes(k)) return false
  if (!c || c.id !== p.to) return true
  if (k === 'ancient') {
    learn(c, p)
    return true
  }
  if (c.life.witnessed.includes(p.from) && k !== 'war') return true
  const r = bond(c, p.from)
  if (k === 'armistice') {
    r.truce = g.year + 60
    r.fear = clamp(r.fear + 25)
    r.hate = clamp(r.hate + 15)
    c.life.losses++
    record(g, name + '收到战损报告，与' + source + '停火至 ' + r.truce + ' 年。')
    return true
  }
  learn(c, p)
  if (k === 'war') {
    g.stats.wars++
    const defense =
      c.tech +
      (c.trait === '守望者' ? 2 : 0) +
      c.life.industry[0] +
      Math.min(3, Math.floor(c.life.capital / 32))
    const offense = p.tech + Math.min(6, p.threat) + Math.floor(random(c.life) * 4)
    c.life.capital = Math.max(0, c.life.capital - 22)
    c.life.losses++
    r.hate = clamp(r.hate + 58)
    r.trust = 0
    r.truce = g.year + 40
    c.mind.aggression = Math.min(1, c.mind.aggression + 0.16)
    c.friends = c.friends.filter((i) => i !== p.from)
    if (offense > defense + 2) fall(g, c, p.from, '文明战争')
    else {
      record(g, name + '击退' + source + '。损失舰队后暂时停火。')
      send(g, 'armistice', p.to, p.from, c.tech)
    }
  } else if (k === 'exchange') {
    c.life.budget += 16
    r.profit = clamp(r.profit + 22)
    r.trust = clamp(r.trust + 15)
    record(g, name + '收到' + source + '的科研档案。')
  } else if (c.life.policy !== '隐遁') {
    if (c.trait === '清除者' || (c.trait === '守望者' && p.tech > c.tech)) {
      r.hate = clamp(r.hate + 30)
    } else if (r.hate < 40 && !c.friends.includes(p.from)) {
      c.friends.push(p.from)
      r.trust = clamp(r.trust + 25)
      r.profit = clamp(r.profit + 20)
      send(g, 'exchange', c.id, p.from, c.tech)
      record(g, name + '接受' + source + '的互市邀请。')
    }
  }
  return true
}
