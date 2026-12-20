import { resolve, type Origin } from '../src/engine/assembly'
import {
  advance,
  createGame,
  decide,
  issue,
  visible,
  type PublicGame,
  type Game,
} from '../src/engine/simulation'
import { develop, project, branches, projectBlock } from '../src/engine/campaign'
import { prepare, tideResponse } from '../src/engine/defense'
import { domainOrder } from '../src/engine/domain'
import { warOrder, type Banner } from '../src/engine/war'
import { resolveDecision } from '../src/engine/decisions'
import { distance } from '../src/engine/galaxy'
import { eligible, reconstruct, restore, chapters, hint, ignite } from '../src/engine/relics'

type Move = (game: Game) => Game
type Opening = 'ignore' | 'signal' | 'probe'
type Style = {
  name: string
  open?: Opening
  tech?: number[]
  active?: string
  voice?: boolean
  adaptive?: boolean
  delay?: boolean
  origin?: Origin
  policy?: 'shade' | 'break' | 'verify' | 'rescue' | 'sell' | 'proxy'
  mask?: boolean
  side?: Banner
}
const names = branches.map((b) => b[0])
const tech: Style[] = names.map((name, i) => ({ name, tech: [i] }))
for (let i = 0; i < 6; i++)
  for (let j = i + 1; j < 6; j++) tech.push({ name: names[i] + '＋' + names[j], tech: [i, j] })
export const strategies: Style[] = [
  { name: '完全不干预', voice: true },
  { name: '静默等待' },
  ...tech,
  { name: '回信双科', open: 'signal', tech: [0, 5] },
  { name: '探测双科', open: 'probe', tech: [0, 5] },
  { name: '定期广播', voice: true, active: 'broadcast' },
  { name: '静默避难', active: 'shelter' },
  { name: '双科避难', active: 'shelter', tech: [0, 5] },
  { name: '测绘避难', active: 'survey', tech: [0, 5, 1] },
  { name: '观测站飞升', active: 'ascend', tech: [2, 0, 5, 4, 1, 3] },
  { name: '殖民拓荒', active: 'expand', tech: [5, 1, 2, 0] },
  { name: '互市结盟', active: 'ally', open: 'signal', tech: [4, 2, 0, 5] },
  { name: '主动远征', active: 'attack', tech: [3, 1, 2, 0] },
  { name: '稳健提案', active: 'events', tech: [5, 0] },
  { name: '行星避难城', active: 'city', tech: [5, 0] },
  { name: '方舟流浪', active: 'nomad', tech: [5, 0] },
  { name: '方舟重建', active: 'reborn', tech: [5, 1, 0] },
  { name: '灯塔复原', active: 'lighthouse', tech: [0, 5] },
  ...(['blue', 'red', 'neutral'] as const).map((side, i) => ({
    name: ['联约增援', '军团增援', '中立观战'][i],
    active: 'front',
    tech: [3, 5, 0],
    side,
  })),
  { name: '轻舰拦截', active: 'screen', tech: [3, 5, 0], side: 'blue' },
  { name: '重舰齐射', active: 'heavy', tech: [3, 5, 0], side: 'blue' },
  { name: '侦察威慑', active: 'deter', open: 'signal', tech: [3, 2, 0, 5] },
  { name: '商队定居', active: 'trader', tech: [5, 1, 0] },
  { name: '风险提案', active: 'risk', tech: [5, 0] },
  { name: '暴露后拦截', active: 'guard', voice: true, tech: [3, 0, 5] },
  { name: '按预报双科', active: 'adaptive', tech: [0, 5] },
  { name: '按预报拓荒', adaptive: true, active: 'expand', tech: [5, 1, 2, 0] },
  { name: '按预报飞升', adaptive: true, active: 'ascend', tech: [2, 0, 5, 4, 1, 3] },
  { name: '互市飞升', adaptive: false, active: 'ascend', open: 'signal', tech: [2, 5, 0, 3, 4, 1] },
  { name: '预报避难城', adaptive: true, active: 'city', tech: [5, 0] },
  { name: '预报避难城＋干扰', adaptive: true, active: 'city', tech: [5, 0], mask: true },
  { name: '按预报双科＋干扰', active: 'adaptive', tech: [0, 5], mask: true },
  { name: '援助外交', active: 'relief', tech: [2, 4, 0, 5, 3], adaptive: true },
  { name: '隐匿优先双科', active: 'adaptive', tech: [4, 0, 5] },
  { name: '隐匿双科＋熄星', active: 'adaptive', tech: [4, 0, 5], policy: 'shade' },
  { name: '飞升＋击穿阵面', active: 'ascend', adaptive: true, tech: [2, 0, 5, 4, 1, 3], policy: 'break' },
  ...(['verify', 'rescue', 'sell', 'proxy'] as const).map((policy, i) => ({
    name: ['核验后救援', '直接接纳', '出卖航线', '代理战争'][i],
    active: 'adaptive',
    tech: [0, 5],
    policy,
  })),
  ...(['earth', 'fleet', 'echo', 'veil'] as const).map((origin, i) => ({
    name: ['地球联合体', '漂泊船团', '深空档案馆', '永夜城'][i] + '·专属科技',
    active: 'adaptive',
    tech: [0, 5],
    origin,
    policy: 'shade' as const,
  })),
  { name: '推迟百年飞升', active: 'ascend', adaptive: true, tech: [2, 0, 5, 4, 1, 3], delay: true },
]
// Plans are built from the public projection only. The executor later applies normal validation.
function plan(p: PublicGame, s: Style, t: number) {
  const a: Move[] = [],
    w = p.world,
    h = p.human,
    k = s.active
  if (p.resumeYear) {
    if (k && k !== 'broadcast')
      for (const wave of w.warnings) if (!wave.plan) a.push((g) => prepare(g, { ...wave, plan: 'intercept' }))
    return a
  }
  if (!t && !s.voice) a.push((g) => issue(g, 'silence'))
  if (k === 'broadcast' || k === 'guard') a.push((g) => issue(g, 'signal', 1 + t))
  if (k && k !== 'broadcast') {
    if (p.year % 100 >= 80 && !w.tidePlan)
      a.push((g) =>
        prepare(g, {
          from: 0,
          due: p.year + 100 - (p.year % 100),
          plan: k === 'adaptive' || s.adaptive ? tideResponse(w.domain.forecast.kind) : 'shelter',
        }),
      )
    if (s.mask)
      for (const v of w.intruders)
        if (!v.masked) a.push((g) => warOrder(g, { kind: 'mask', id: v.id, due: v.due }))
    for (const wave of w.warnings) if (!wave.plan) a.push((g) => prepare(g, { ...wave, plan: 'intercept' }))
    for (const r of p.war.raids) if (!r.guarded) a.push((g) => warOrder(g, { kind: 'defend', raid: r.id }))
  }
  if (s.origin && !w.era.unlocked && h.tech >= 4) a.push((g) => resolve(g, { op: 'unlock' }))
  if (s.policy === 'shade' || s.policy === 'break') {
    const op = s.policy
    if (w.era.crisis) a.push((g) => resolve(g, { op }))
  } else if (s.policy) {
    for (const x of w.era.appeals)
      if (!x.pending && !x.outcome) {
        const op = s.policy === 'verify' && x.proof ? (x.proof === 'real' ? 'rescue' : 'deny') : s.policy
        a.push((g) => resolve(g, { op, id: x.id }))
      }
  }
  if (k === 'relief') {
    if (h.plants < 2) a.push((g) => issue(g, 'plant'))
    if (h.stations < 3) a.push((g) => issue(g, 'station'))
    for (const star of p.stars) {
      const id = star.id
      if (!id || !star.report?.tech || w.allies.includes(id)) continue
      if (!p.contacts.includes(id)) {
        if (!w.domain.dispatches[id])
          a.push((g) => domainOrder(g, { kind: 'intrigue', id, op: 'aid', port: 0 }))
      } else a.push((g) => project(g, w.traded.includes(id) ? 'ally' : 'trade', id, 0))
    }
    if (!h.silent || h.exposure) a.push((g) => issue(g, 'silence'))
  }
  if (k === 'events' || k === 'risk')
    if (p.decisions.current !== null) a.push((g) => resolveDecision(g, k === 'risk' ? 1 : 0))
  if (k === 'city' && w.domain.sites.length < 3)
    a.push((g) => domainOrder(g, { kind: 'planet', id: 0, orbit: w.domain.sites.length, district: 'dome' }))
  if (s.side) {
    if (p.war.side !== s.side) a.push((g) => warOrder(g, { kind: 'pledge', side: s.side! }))
    const f = p.war.fronts.find((f) => !f.sorties.length && p.year < f.clash)
    if (f) {
      const fleet =
        k === 'screen'
          ? { light: 3, heavy: 0, tactic: 'screen' as const }
          : k === 'heavy'
            ? { light: 0, heavy: 3, tactic: 'line' as const }
            : undefined
      a.push((g) => warOrder(g, { kind: 'sortie', id: f.id, port: null, fleet }))
    }
  }
  if (k === 'guard' && w.guards < 4) a.push((g) => project(g, 'guard', 0))
  if (
    k &&
    ['expand', 'lighthouse', 'survey', 'trader', 'reborn', 'ascend', 'attack', 'ally', 'deter'].includes(k)
  ) {
    const all = p.stars.slice(1).sort((x, y) => distance(x, p.stars[0]) - distance(y, p.stars[0]))
    const target = all.find(
      (x) =>
        !x.report?.tech &&
        !w.scans.includes(x.id) &&
        !w.colonies.includes(x.id) &&
        !p.routes.some((r) => r.to === x.id),
    )
    const site = all.find((x) => x.report?.tech === 0 && !w.colonies.includes(x.id))
    if (target && (t === 0 || (t % 7 === 0 && ['expand', 'survey', 'trader'].includes(k))))
      a.push((g) =>
        k === 'trader'
          ? warOrder(g, { kind: 'barter', item: 'chart', id: target.id })
          : issue(g, 'probe', target.id),
      )
    if (k === 'lighthouse') {
      const n = w.relics.length
      const star =
        n < 4
          ? p.stars.find((x) => eligible(w, x.id, distance(x, p.stars[0]), x.report?.richness))
          : undefined
      if (star) {
        const b = reconstruct(p.seed, star.id, n),
          route = [b.start]
        while (route.at(-1) !== b.finish) {
          const next = hint(b, route, false)
          if (next === undefined || route.includes(next)) throw Error('谜题无解')
          route.push(next)
        }
        a.push((g) => restore(g, { id: star.id, route, module: chapters[n].options[0], boost: false }))
      }
      if (w.decode < 3) a.push((g) => project(g, 'decode', 0))
      a.push((g) => ignite(g))
    }
    if (k !== 'survey' && !w.nomad) {
      if (!h.plants) a.push((g) => issue(g, 'plant'))
      if (h.stations < 2) a.push((g) => issue(g, 'station'))
    }
    if (site && ['ascend', 'expand', 'trader'].includes(k) && w.colonies.length < (k === 'ascend' ? 1 : 4))
      a.push((g) => project(g, 'colony', site.id))
    if (site && k === 'reborn' && w.nomad) a.push((g) => project(g, 'settle', site.id))
    if (k === 'attack') {
      const enemy = all.find((x) => x.report?.tech && !w.defeated.includes(x.id))
      if (w.guards < 3) a.push((g) => project(g, 'guard', 0))
      if (enemy && w.guards >= 2) a.push((g) => project(g, 'attack', enemy.id))
    }
    if (k === 'ally' || k === 'deter' || s.open === 'signal') {
      const alien = all.find((x) => x.report?.tech && !p.contacts.includes(x.id))
      if (alien && t % 5 === 0) a.push((g) => issue(g, 'signal', alien.id))
      for (const id of p.contacts) {
        if (k === 'deter' && t % 9 === 0)
          a.push((g) => domainOrder(g, { kind: 'intrigue', op: 'warn', id, port: null }))
        if (!w.traded.includes(id) && t % 10 === 0) a.push((g) => project(g, 'trade', id))
        else if (k === 'ally' && t % 10 === 0) a.push((g) => project(g, 'ally', id))
      }
    }
  }
  if (k === 'nomad' || k === 'reborn') {
    if (!w.ark) a.push((g) => project(g, 'ark', 0))
    else if (!w.nomad) {
      if (!w.domain.ship.modules.includes('garden'))
        a.push((g) => domainOrder(g, { kind: 'ark', op: 'garden' }))
      else a.push((g) => domainOrder(g, { kind: 'ark', op: 'depart' }))
    }
    if (w.nomad && w.domain.ship.hull <= 40) a.push((g) => domainOrder(g, { kind: 'ark', op: 'repair' }))
  }
  for (const i of s.tech ?? []) if (w.levels[i] < (k === 'lighthouse' ? 2 : 3)) a.push((g) => develop(g, i))
  if (k === 'ascend') a.push((g) => project(g, 'dyson', 0))
  return a
}
export function play(seed: number, index: number) {
  const s = strategies[index]
  let g = decide(createGame(seed, true, s.origin), s.open ?? 'ignore'),
    actions = 1,
    active = 0,
    last = 2400,
    idle = 0,
    turns = 0
  let ready: number | undefined,
    activeTurn = -1
  while (g.year < 3000 && !g.ending) {
    const t = Math.floor((g.year - 2400) / 10)
    let acted = t === 0
    for (const apply of plan(visible(g), s, t)) {
      const next = apply(g)
      if (next !== g) {
        actions += Math.max(1, next.human.used.length - g.human.used.length)
        acted = true
      }
      g = next
      if (g.ending) break
    }
    if (!g.resumeYear && s.active === 'ascend' && !projectBlock(g, 'ascend', 0)) {
      ready ??= g.year
      if (!s.delay || g.year >= ready + 100) {
        g = project(g, 'ascend', 0)
        actions++
        acted = true
      }
    }
    if (acted) {
      last = g.year
      if (activeTurn !== t) {
        active++
        activeTurn = t
      }
    } else idle = Math.max(idle, g.year - last)
    if (!g.ending) {
      g = advance(g)
      if (!g.resumeYear) turns++
    }
    for (const v of Object.values(g.human))
      if (typeof v === 'number' && (!Number.isFinite(v) || v < 0)) throw Error('资源越界')
  }
  if (!g.ending) throw Error('未结算')
  const deaths = g.aliens.map((x) => x.life.death)
  return {
    seed,
    index,
    ending: g.ending,
    year: g.year,
    turns,
    actions,
    active,
    idle,
    ascended: g.ending === 'ascend',
    resolved: g.world.era.crisis?.loss === 0,
    rescued: g.world.era.rescued,
    scouts: g.log.filter((e) => e.text.includes('发现未知侦察器')).length,
    hunts: g.world.history.filter((e) => e.text.includes('派出猎杀舰队')).length,
    first: g.stats.firstAttack,
    wars: g.stats.wars,
    stability: g.human.stability,
    tech: g.human.tech,
    levels: g.world.levels,
    cause:
      g.ending !== 'lost'
        ? null
        : /大过滤器/.test(g.stats.cause)
          ? '大过滤器'
          : /辐射潮抵达/.test(g.stats.cause)
            ? '辐射潮'
            : /打击抵达/.test(g.stats.cause)
              ? '文明打击'
              : /劫掠/.test(g.stats.cause)
                ? '劫掠'
                : /能源短缺/.test(g.stats.cause)
                  ? '能源短缺'
                  : g.world.nomad
                    ? '方舟失守'
                    : '其他或复合损伤',
    deaths: deaths.map((d) => (d ? [d.year, d.cause] : null)),
  }
}
