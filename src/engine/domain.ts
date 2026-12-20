import { vacateHome } from './hunt'
import { restriction } from './conflict'
import { copyGame } from './copy'
import type { Game, PublicGame, Packet } from './simulation'
import { distance, transit, random } from './galaxy'
import { record, send } from './campaign'
import { baseFor, portBlock, type Port } from './ports'
import { retire, bond } from './life'

export const biomes = ['熔岩', '岩质', '冰封', '气态'] as const
export const districts = {
  grid: { name: '聚变阵列', cost: [14, 42, 0], effect: '每回合能源 +8' },
  yard: { name: '轨道船坞', cost: [40, 28, 10], effect: '每回合物质 +7' },
  lab: { name: '深空研究所', cost: [36, 38, 20], effect: '每回合科研 +6' },
  dome: { name: '地下避难城', cost: [60, 65, 18], effect: '辐射潮损伤 −3，最多计 3 座' },
} as const
export type District = keyof typeof districts
type Site = { id: number; orbit: number; kind: District; due: number; ready: boolean; yield: number }
export const shipOrders = {
  garden: { name: '水培舱', cost: [20, 42, 0], effect: '每回合节省 6 补给' },
  drive: { name: '冲压引擎', cost: [44, 32, 12], effect: '每回合能源 +12，船体损耗减半' },
  archive: { name: '记忆库', cost: [28, 20, 45], effect: '每回合科研 +9、稳定度 +1' },
  stocks: { name: '合成补给', cost: [26, 12, 0], effect: '补给 +40' },
  repair: { name: '维修船体', cost: [15, 25, 0], effect: '船体 +38' },
  depart: { name: '启航流浪', cost: [30, 25, 0], effect: '放弃太阳系地表设施，立即进入流浪' },
} as const
export type ShipOrder = keyof typeof shipOrders
export const schemes = {
  verify: { name: '试探核验', cost: [22, 0, 12], effect: '交叉核对原始读数与对方自报科技' },
  aid: { name: '赠送物资', cost: [14, 32, 0], effect: '改善互信与互市意愿' },
  bluff: { name: '伪装舰队', cost: [20, 12, 10], effect: '虚报高三级军力。识破会破坏互信与盟约' },
  warn: { name: '实力威慑', cost: [30, 0, 8], effect: '展示真实军力，弱势时可能招致反击' },
} as const
export type Scheme = keyof typeof schemes
export const domains = (seed: number, year: number) => ({
  awaiting: [] as number[],
  sites: [] as Site[],
  ship: { food: 72, hull: 100, modules: [] as ShipOrder[] },
  dispatches: {} as Record<
    number,
    { sent: number; text: string; trust: number; fear: number; hate: number; profit: number }
  >,
  forecast: forecast(seed, year),
  lastScan: 0,
})
export function forecast(seed: number, year: number) {
  const due = year + 100 - (year % 100)
  const state = { rng: seed ^ Math.imul(due, 73856093) }
  return {
    due,
    kind: ['磁暴', '碎星雨', '通信风暴'][Math.floor(random(state) * 3)],
    intensity: Math.floor(random(state) * 22) + Math.max(0, (due - 2500) / 20),
  }
}
type View = Pick<PublicGame, 'world' | 'human' | 'year' | 'contacts'> & {
  known?: Game['known']
  stars: { x: number; y: number; type: number; report?: { tech: number } }[]
}
export function orbits(id: number) {
  return 3 + (id % 5)
}
export function biome(g: View, id: number, orbit: number) {
  return biomes[(id + orbit + g.stars[id].type) % 4]
}
export function planetYield(site: Site, starsClass: number) {
  const terrain = biomes[(site.id + site.orbit + starsClass) % 4]
  return {
    grid: terrain === '气态' || terrain === '熔岩' ? 12 : 8,
    yard: terrain === '岩质' ? 11 : 7,
    lab: terrain === '冰封' ? 10 : 6,
    dome: 3,
  }[site.kind]
}
export function income(w: View['world']) {
  const out = { energy: 0, matter: 0, science: 0 }
  for (const s of w.domain.sites)
    if (s.ready && (!w.nomad || s.id)) {
      const v = w.blockades[s.id] ? Math.floor(s.yield / 2) : s.yield
      if (s.kind === 'grid') out.energy += v
      if (s.kind === 'yard') out.matter += v
      if (s.kind === 'lab') out.science += v
    }
  if (w.nomad) {
    if (w.domain.ship.modules.includes('drive')) out.energy += 12
    if (w.domain.ship.modules.includes('archive')) out.science += 9
  }
  return out
}
export type Order2 =
  | { kind: 'planet'; id: number; orbit: number; district: District }
  | { kind: 'ark'; op: ShipOrder }
  | { kind: 'intrigue'; id: number; op: Scheme; port: Port }
export function price(o: Order2) {
  return (o.kind === 'planet' ? districts[o.district] : o.kind === 'ark' ? shipOrders[o.op] : schemes[o.op])
    ?.cost
}
export function domainBlock(g: View, o: Order2) {
  const w = g.world,
    d = w.domain,
    h = g.human,
    cost = price(o)
  if (!w.full || !cost) return '当前不可用'
  if (o.kind === 'planet') {
    if (
      !g.stars[o.id] ||
      !(o.id === 0 ? !w.nomad : w.colonies.includes(o.id)) ||
      !Number.isInteger(o.orbit) ||
      o.orbit < 0 ||
      o.orbit >= orbits(o.id)
    )
      return '请选择己方行星'
    if (w.blockades[o.id]) return restriction(w, o.id)
    if (d.sites.some((s) => s.id === o.id && s.orbit === o.orbit)) return '该行星已有项目'
    if (o.orbit > 1 && !w.levels[5]) return '需文明工程 1 级'
    if (o.district === 'dome' && d.sites.filter((s) => s.kind === 'dome' && (!w.nomad || s.id)).length >= 3)
      return '已有三处避难城'
  } else if (o.kind === 'ark') {
    if (!w.ark) return '请先建造方舟'
    if (d.ship.modules.includes(o.op)) return '已安装'
    if (o.op === 'depart' && (w.nomad || w.beacon)) return '已经启航或灯塔运行中'
    if ((o.op === 'repair' && d.ship.hull >= 100) || (o.op === 'stocks' && d.ship.food >= 100)) return '已满'
  } else {
    if (!o.id || !g.stars[o.id] || w.colonies.includes(o.id)) return '请选择对方星系'
    if (!g.contacts.includes(o.id)) {
      const report = g.known?.[o.id] ?? g.stars[o.id].report
      if (o.op !== 'aid' || !report?.tech) return '需要双向接触'
    }
    const reason = portBlock(g, o.id, o.port)
    if (reason) return reason
    if (d.awaiting.includes(o.id)) return '等待回信'
  }
  if (h.energy < cost[0] || h.matter < cost[1] || h.science < cost[2]) return '可用资源不足'
}
export function domainAvailable(g: PublicGame) {
  if (!g.world.full) return false
  const can = (o: Order2) => !domainBlock(g, o)
  return (
    (Object.keys(shipOrders) as ShipOrder[]).some((op) => can({ kind: 'ark', op })) ||
    g.stars.some(({ id }) =>
      (Object.keys(schemes) as Scheme[]).some((op) => can({ kind: 'intrigue', op, id, port: null })),
    ) ||
    [0, ...g.world.colonies].some((id) =>
      Array.from({ length: orbits(id) }, (_, orbit) => orbit).some((orbit) =>
        (Object.keys(districts) as District[]).some((district) =>
          can({ kind: 'planet', id, orbit, district }),
        ),
      ),
    )
  )
}
export function domainOrder(game: Game, o: Order2) {
  if (game.first || game.ending || domainBlock(game, o)) return game
  const g = copyGame(game),
    w = g.world,
    d = w.domain,
    h = g.human
  const [e, m, s] = price(o)
  h.energy -= e
  h.matter -= m
  h.science -= s
  h.used.push(o.kind === 'ark' ? 'voyage' : o.kind)
  if (o.kind === 'planet') {
    const due = g.year + 10 + 2 * transit(distance(g.stars[0], g.stars[o.id]))
    const site = { id: o.id, orbit: o.orbit, kind: o.district, due, ready: false, yield: 0 }
    site.yield = planetYield(site, g.stars[o.id].type)
    d.sites.push(site)
    record(
      g,
      g.stars[o.id].name +
        ' · ' +
        (o.orbit + 1) +
        ' 号行星开始建设' +
        districts[o.district].name +
        '，预计 ' +
        due +
        ' 年完工回报。',
      true,
      'info',
      o.id,
    )
  } else if (o.kind === 'ark') {
    const ship = d.ship
    if (o.op === 'stocks') ship.food = Math.min(100, ship.food + 40)
    else if (o.op === 'repair') ship.hull = Math.min(100, ship.hull + 38)
    else if (o.op === 'depart') {
      w.nomad = 1
      vacateHome(g)
      w.dyson = false
      h.plants = 0
      h.stations = 0
    } else ship.modules.push(o.op)
    record(g, '方舟 · ' + shipOrders[o.op].name + '。', true, 'good')
  } else {
    const from = baseFor(g, o.id, o.port)
    const due = send(g, 'envoy', from, o.id, h.tech, 1, 0, undefined, from)
    g.queue[g.queue.length - 1].scheme = o.op
    d.awaiting.push(o.id)
    h.silent = false
    h.exposure = Math.min(100, h.exposure + 10)
    record(
      g,
      schemes[o.op].name + '指令已发出，预计 ' + (2 * due - g.year) + ' 年收到回报。',
      true,
      'info',
      o.id,
    )
  }
  return g
}
export function receiveEnvoy(g: Game, p: Packet, c?: Game['aliens'][number]) {
  if (p.kind === 'dispatch') {
    const d = g.world.domain
    d.awaiting = d.awaiting.filter((i) => i !== p.from)
    if (
      !p.verdict ||
      g.stats.confirmed.some((c) => c.id === p.from) ||
      (g.known[p.from]?.tech === 0 && g.known[p.from]!.year >= p.sent)
    )
      return
    d.dispatches[p.from] = p.verdict
    if (p.signature && !g.stats.confirmed.some((c) => c.id === p.from)) {
      g.world.achievements.contact = true
      if (!g.contacts.includes(p.from)) g.contacts.push(p.from)
      g.delegates[p.from] = { trait: p.signature, sent: p.sent }
    }
    if (p.verdict.broken) {
      g.world.allies = g.world.allies.filter((i) => i !== p.from)
      g.world.era.accords = g.world.era.accords.filter((a) => a.id !== p.from || a.pending)
      if (g.world.allies.length < 3) g.world.allianceTurns = 0
    }
    const old = g.known[p.from]
    if (p.scheme === 'verify' && (!old || old.year <= p.sent))
      g.known[p.from] = { ...old, year: p.sent, tech: p.tech, origin: '核验' }
    if (p.scheme === 'verify' && !p.tech && (!old || old.year <= p.sent)) retire(g, p.from)
    record(
      g,
      g.stars[p.from].name + ' · ' + p.verdict.text,
      true,
      p.verdict.broken ? 'alert' : 'info',
      p.from,
    )
    return
  }
  const op = p.scheme!
  let signature: Packet['signature']
  let text = '未收到有效回音。',
    broken = false,
    trust = 0,
    fear = 0,
    hate = 0,
    profit = 0
  if (c && c.id === p.to) {
    const r = bond(c, p.from)
    if (op === 'verify') {
      text = '实测科技 ' + c.tech + ' 级，核验已完成。'
      r.trust += 4
    }
    if (op === 'aid') {
      r.profit += 30
      r.trust += 24
      r.hate -= 18
      if (c.trait !== '清除者' && c.life.policy !== '隐遁' && r.trust >= 40 && r.hate < 40) {
        signature = c.trait
        text = '援助已签收。对方签署回执，开放外交与贸易频道。'
      } else text = '未收到署名回执，对方拒绝开放新的频道。'
    }
    if (op === 'warn' || op === 'bluff') {
      const fake = op === 'bluff'
      const caught =
        fake && (random(c.life) < 0.28 + 0.4 * c.mind.rationality || c.intel[p.from]?.tech === p.tech)
      if (!caught && p.tech + (fake ? 3 : 0) >= c.tech) {
        r.fear += 40
        r.truce = g.year + 120
        text = '对方撤下武器锁定，停火至 ' + r.truce + ' 年。'
      } else {
        r.hate += 45
        r.trust -= 40
        text = caught ? '虚假编队被识破。' : '威慑失败。'
        if (c.friends.includes(p.from)) {
          broken = true
          c.friends = c.friends.filter((i) => i !== p.from && i !== 0)
          text += '对方宣布退出同盟。'
        }
        if (c.mind.aggression > 0.3 || r.hate >= 75) {
          send(g, 'warn', c.id, p.from, c.tech, 1, 0, undefined, p.from)
          send(g, 'strike', c.id, p.from, c.tech, 0.56, 0, undefined, p.from)
          text += '远征舰队已出动。'
        }
      }
    }
    for (const k of ['trust', 'fear', 'hate', 'profit'] as const) r[k] = Math.min(100, Math.max(0, r[k]))
    ;({ trust, fear, hate, profit } = r)
  }
  send(g, 'dispatch', p.to, p.from, c?.tech ?? 0, 1, 0, undefined, p.from)
  const reply = g.queue[g.queue.length - 1]
  if (signature) reply.signature = signature
  reply.scheme = op
  reply.verdict = { sent: g.year, text, trust, fear, hate, profit, broken }
}
export function settleSites(g: Game) {
  for (const s of g.world.domain.sites)
    if (!s.ready && g.world.blockades[s.id]) s.due++
    else if (!s.ready && s.due <= g.year) {
      s.ready = true
      record(
        g,
        g.stars[s.id].name + ' · ' + (s.orbit + 1) + ' 号行星的' + districts[s.kind].name + '已投产。',
        true,
        'good',
        s.id,
      )
    }
}
export function sail(g: Game) {
  const a = g.world.domain.ship,
    h = g.human
  a.hull = Math.max(0, a.hull - (a.modules.includes('drive') ? 3 : 6))
  a.food = Math.max(0, a.food - (a.modules.includes('garden') ? 3 : 9))
  if (a.modules.includes('archive')) h.stability = Math.min(100, h.stability + 1)
  if (!a.food || !a.hull) {
    h.stability = Math.max(0, h.stability - 24)
    record(g, '方舟失去维生保障，稳定度 −24。请补给或维修。', true, 'alert')
  } else if (a.food <= 18 || a.hull <= 18) record(g, '方舟储备告急，可在文明面板维修或补给。', true, 'alert')
}
