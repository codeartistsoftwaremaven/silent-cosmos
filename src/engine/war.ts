import { copyGame } from './copy'
import type { Game, PublicGame } from './simulation'
import { distance, transit, random, type Point } from './galaxy'
import { baseFor, portBlock, type Port } from './ports'
import { record, send } from './campaign'

export const banners = { blue: '星环联约', red: '赤潮军团', neutral: '中立旁观' } as const
export type Banner = keyof typeof banners
export type Side = Exclude<Banner, 'neutral'>
export const tactics = { line: '齐射', flank: '包抄', screen: '拦截' } as const
export type Tactic = keyof typeof tactics
export type Fleet = { light: number; heavy: number; tactic: Tactic }
export const defaultFleet: Fleet = { light: 2, heavy: 1, tactic: 'line' }
export const counters: Record<Tactic, Tactic> = { line: 'flank', flank: 'screen', screen: 'line' }
export const doctrine = (f: Front, side: Side): Tactic =>
  (['line', 'flank', 'screen'] as const)[(f.clash + f.id + f[side]) % 3]
export type Sortie = { fleet?: Fleet; from: number; sent: number; due: number; power: number; side: Banner }
export type Front = {
  id: number
  relay: number
  clash: number
  news: number
  blue: number
  red: number
  sorties: Sortie[]
  winner?: Side
  result?: string
}
export type Raid = {
  id: string
  from: number
  to: number
  faction: Side
  sent: number
  due: number
  guarded: boolean
}
export const goods = { fuel: '燃料舱', ore: '合金货箱', chart: '委托侦察', sell: '出售测绘情报' } as const
export type Offer = keyof typeof goods
export type WarOrder =
  | { kind: 'pledge'; side: Banner }
  | { kind: 'sortie'; fleet?: Fleet; id: number; port: Port }
  | { kind: 'defend'; raid: string }
  | { kind: 'barter'; item: Offer; id?: number; port?: Port }
export type War = {
  start: number
  broadcastSent?: boolean
  side: Banner
  score: Record<Side, number>
  fronts: Front[]
  raids: Raid[]
  stock: Offer[]
  sold: number[]
  bulletins: string[]
}
type View = Pick<PublicGame, 'year' | 'world' | 'war' | 'human'> & {
  known?: Game['known']
  stars: (Point & { report?: Game['known'][number] })[]
}
export const cycle = 120
// These are open fleet manoeuvres around catalogued stars, never a census of their inhabitants.
function theatres(
  seed: number,
  stars: Point[],
  start: number,
  score: War['score'],
  colonies: number[],
): Front[] {
  const rng = { rng: seed ^ (start * 73856093) }
  const used = new Set([0, ...colonies])
  // The third engagement follows the newest human shipping lane.
  return [0, 1, 2].flatMap((n) => {
    const near = (relay: number) =>
      stars
        .map((s, id) => ({ id, d: distance(s, stars[relay]), relay }))
        .filter((s) => !used.has(s.id) && s.d <= 46)
        .sort((a, b) => a.d - b.d)
    let choices = near(n === 2 ? (colonies.at(-1) ?? 0) : 0)
    if (!choices.length) choices = near(0)
    if (!choices.length) return []
    const index =
      n === 0
        ? Math.floor(random(rng) * Math.min(3, choices.length))
        : Math.floor(random(rng) * choices.length)
    const { id, d, relay } = choices[index]
    used.add(id)
    const clash = start + 44 + n * 13
    return [
      {
        id,
        relay,
        clash,
        news: clash + transit(d),
        blue: 7 + Math.floor(random(rng) * 7) + Math.min(3, score.blue),
        red: 8 + Math.floor(random(rng) * 7) + Math.min(3, score.red),
        sorties: [],
      },
    ]
  })
}
export function startWar(
  seed: number,
  stars: Point[],
  year: number,
  full: boolean,
  colonies: number[] = [],
): War {
  const score = { blue: 0, red: 0 }
  return {
    start: year,
    side: 'neutral',
    score,
    fronts: full ? theatres(seed, stars, year, score, colonies) : [],
    raids: [],
    stock: [],
    sold: [],
    bulletins: [],
  }
}
export function battlePlan(g: View, f: Front, port: Port, fleet: Fleet = defaultFleet) {
  const from = baseFor(g, f.id, portBlock(g, f.id, port) ? null : port),
    side = g.war.side
  const observer = side === 'neutral'
  const { light, heavy, tactic } = fleet
  const enemy = doctrine(f, side === 'red' ? 'blue' : 'red')
  const bonus = observer ? 0 : counters[tactic] === enemy ? 3 : counters[enemy] === tactic ? -2 : 0
  const speed = observer
    ? 0.9
    : Math.min(
        0.94,
        0.66 + g.world.levels[1] * 0.08 + light * 0.035 - heavy * 0.09 + (tactic === 'flank' ? 0.06 : 0),
      )
  const due = g.year + transit(distance(g.stars[from], g.stars[f.id]), speed)
  const power = observer
    ? 0
    : Math.max(1, light + 3 * heavy + 2 * g.world.levels[3] + Math.min(4, g.world.guards) + bonus)
  const energy = observer ? 12 : 8 + 6 * light + 10 * heavy,
    matter = observer ? 10 : 4 + 4 * light + 16 * heavy
  const invalid =
    !Number.isInteger(light) ||
    !Number.isInteger(heavy) ||
    light < 0 ||
    light > 4 ||
    heavy < 0 ||
    heavy > 3 ||
    light + heavy < 1 ||
    !Object.hasOwn(tactics, tactic)
  const reason =
    !observer && invalid
      ? '请编入 1 至 4 艘轻舰或 1 至 3 艘重舰'
      : (portBlock(g, f.id, port) ??
        (g.year >= f.clash
          ? '交战窗口已关闭'
          : f.sorties.some((s) => s.side !== side)
            ? '此战已选定立场'
            : observer && f.sorties.length
              ? '观测舰已出发'
              : due > f.clash
                ? '无法及时抵达'
                : g.human.energy < energy || g.human.matter < matter
                  ? '可用资源不足'
                  : undefined))
  return { from, side, due, power, energy, matter, reason, bonus, enemy, speed }
}
export const raidCost = { energy: 26, matter: 20 }
export function canDefend(g: View, r: Raid) {
  return (
    !r.guarded && g.year < r.due && g.human.energy >= raidCost.energy && g.human.matter >= raidCost.matter
  )
}
export const raidLoss = (g: View) => Math.max(8, 36 - 4 * g.world.guards - 3 * g.world.levels[3])
export function market(g: View) {
  const turn = Math.floor((g.year - 2400) / 30)
  const trader = ['浮灯商队', '渡鸦行商', '雾港联合社'][turn % 3]
  const discount =
    g.war.side !== 'neutral' && g.war.score[g.war.side] > g.war.score[g.war.side === 'red' ? 'blue' : 'red']
      ? 5
      : 0
  const ore = 42 + (turn % 3) * 6 + discount,
    fuel = 48 + ((turn + 1) % 3) * 6 + discount
  const prices = {
    fuel: [fuel, -30, 0],
    ore: [-35, ore, 0],
    chart: [-18, 0, -12],
    sell: [0, 32, 26],
  } as const
  return { trader, prices, next: 2400 + 30 * (turn + 1), discount }
}
export const unsold = (g: View) => g.world.scans.filter((i) => !g.war.sold.includes(i))
export function offerBlock(g: View, item: Offer, id?: number, port: Port = null) {
  if (g.war.stock.includes(item)) return '本次已交易'
  if (item === 'sell' && (!id || !unsold(g).includes(id))) return '需要未出售的测绘报告'
  if (
    item === 'chart' &&
    (!id ||
      !g.stars[id] ||
      g.world.colonies.includes(id) ||
      (g.known?.[id] ?? g.stars[id].report)?.richness !== undefined ||
      portBlock(g, id, port))
  )
    return '请选择未探明的目标'
  const [e, m, s] = market(g).prices[item]
  if (g.human.energy + e < 0 || g.human.matter + m < 0 || g.human.science + s < 0) return '可用资源不足'
}
export function warAvailable(g: PublicGame) {
  if (!g.world.full) return false
  if (
    g.war.raids.some((r) => canDefend(g, r)) ||
    g.war.fronts.some((f) => !battlePlan(g, f, null, { light: 1, heavy: 0, tactic: 'flank' }).reason)
  )
    return true
  return (
    !offerBlock(g, 'fuel') ||
    !offerBlock(g, 'ore') ||
    !offerBlock(g, 'sell', unsold(g)[0]) ||
    (!g.war.stock.includes('chart') &&
      g.stars.some(
        (s) =>
          !offerBlock(g, 'chart', s.id) &&
          !g.routes.some((r) => r.to === s.id && ['contract', 'courier'].includes(r.kind)),
      ))
  )
}
function announce(g: Game, text: string, target?: number, alert = false) {
  g.war.bulletins.unshift(g.year + ' · ' + text)
  g.war.bulletins.length = Math.min(6, g.war.bulletins.length)
  record(g, text, true, alert ? 'alert' : 'good', target)
}
export function warOrder(game: Game, order: WarOrder) {
  if (!game.world.full || game.first || game.ending) return game
  const g = copyGame(game),
    w = g.war,
    h = g.human
  switch (order.kind) {
    case 'pledge':
      if (!Object.hasOwn(banners, order.side) || order.side === w.side) return game
      w.side = order.side
      record(g, '人类立场变更为「' + banners[w.side] + '」。已派出的舰队继续原有任务。', true)
      break
    case 'sortie': {
      const f = w.fronts.find((x) => x.id === order.id)
      if (!f || !g.stars[order.port ?? 0]) return game
      const plan = battlePlan(g, f, order.port, order.fleet)
      if (plan.reason) return game
      h.energy -= plan.energy
      h.matter -= plan.matter
      h.used.push('sortie')
      const { from, side, power, due } = plan
      f.sorties.push({
        from,
        side,
        power,
        due,
        sent: g.year,
        ...(side !== 'neutral' ? { fleet: { ...(order.fleet ?? defaultFleet) } } : {}),
      })
      if (side !== 'neutral') h.exposure = Math.min(100, h.exposure + 8)
      record(
        g,
        g.stars[from].name +
          '派出' +
          (power ? '增援舰队' : '观测舰') +
          '，预计 ' +
          due +
          ' 年抵达' +
          g.stars[f.id].name +
          '。',
        true,
        'info',
        f.id,
      )
      break
    }
    case 'defend': {
      const r = w.raids.find((x) => x.id === order.raid)
      if (!r || !canDefend(g, r)) return game
      h.energy -= raidCost.energy
      h.matter -= raidCost.matter
      r.guarded = true
      h.used.push('escort')
      record(g, g.stars[r.to].name + '已部署护航舰队。', true, 'good', r.to)
      break
    }
    case 'barter': {
      const { item, id, port = null } = order
      if (!Object.hasOwn(goods, item) || offerBlock(g, item, id, port)) return game
      const [e, m, s] = market(g).prices[item]
      if (item === 'chart' && id) {
        if (
          g.queue.some(
            (p) => (p.kind === 'contract' && p.to === id) || (p.kind === 'courier' && p.from === id),
          )
        )
          return game
        const from = baseFor(g, id, port)
        send(g, 'contract', from, id, 0, 1, 0, undefined, from)
      }
      if (item === 'sell' && id) w.sold.push(id)
      h.energy += e
      h.matter += m
      h.science += s
      h.used.push('barter')
      w.stock.push(item)
      record(
        g,
        market(g).trader +
          ' · ' +
          goods[item] +
          (item === 'chart' && id ? '已发往' + g.stars[id].name + '，等待实测回报。' : '交易完成。'),
        true,
        'good',
        id,
      )
      break
    }
  }
  return g
}
// An exposed broadcast travels outward before a raider can learn where it came from.
export function interceptRisk(g: View, port: number, exposure: number) {
  if (!g.world.full || g.war.broadcastSent || g.war.side === 'red' || exposure < 50) return
  const range = (f: Front) => transit(distance(g.stars[f.id], g.stars[port]))
  return g.war.fronts
    .filter((f) => f.id !== port && g.year + range(f) <= f.clash)
    .sort((a, b) => range(a) - range(b))[0]
}
export function broadcast(g: Game, port: number) {
  const front = interceptRisk(g, port, g.human.exposure)
  if (!front) return
  g.war.broadcastSent = true
  send(g, 'broadcast', port, front.id, 0, 1, 0, undefined, port)
}
export function warnRaid(g: Game, from: number, to: number, faction: Side, sent: number) {
  const due = sent + Math.max(transit(distance(g.stars[from], g.stars[to]), 0.28), g.year - sent + 10)
  if (g.war.raids.some((r) => r.from === from && r.to === to && r.sent === sent)) return
  g.war.raids.push({ from, to, faction, sent, due, guarded: false, id: [sent, from, to].join('-') })
  announce(
    g,
    banners[faction] +
      '从' +
      g.stars[from].name +
      '派出袭击舰队，预计 ' +
      due +
      ' 年袭击' +
      g.stars[to].name +
      '。',
    to,
    true,
  )
}
export function tickWar(g: Game) {
  if (!g.world.full) return
  const w = g.war,
    y = g.year
  if ((y - 2400) % 30 === 0) w.stock = []
  if (y >= w.start + cycle) {
    w.start = y
    w.fronts = theatres(g.seed, g.stars, y, w.score, g.world.colonies)
    delete w.broadcastSent
    announce(g, '航道争夺进入新战区，双方舰队重新集结。')
  }
  for (const f of w.fronts) {
    // The opposing force can locate a port only after its reinforcement arrives.
    // The defending port receives the warning at light speed, before the slower raiders.
    const attacked = new Set<number>()
    for (const s of f.sorties) {
      if (s.side === 'neutral' || attacked.has(s.from)) continue
      attacked.add(s.from)
      if (y === s.due && s.fleet?.tactic === 'screen' && s.fleet.light >= 3) continue
      if (y === s.due) send(g, 'raidAlert', f.id, s.from, 0, 1, s.side === 'red' ? 1 : 2)
    }
    if (f.news === y && !f.winner) {
      const rng = { rng: g.seed ^ f.clash ^ Math.imul(f.id, 7919) }
      const power = (side: Side) =>
        f[side] +
        Math.floor(random(rng) * 5) +
        f.sorties.filter((s) => s.side === side && s.due <= f.clash).reduce((sum, s) => sum + s.power, 0)
      const blue = power('blue'),
        red = power('red')
      const winner = blue > red ? 'blue' : 'red'
      f.winner = winner
      w.score[winner]++
      const side = f.sorties[0]?.side
      let reward = ''
      if (side === 'neutral') {
        g.human.science += 36
        reward = '观测科研 +36。'
      } else if (side === winner) {
        g.human.matter += 65
        g.human.science += 42
        reward = '战利品 +65 物质、+42 科研。'
      } else if (side) {
        g.human.stability = Math.max(0, g.human.stability - 5)
        reward = '远征失利，稳定度 −5。'
      }
      f.result = blue + ' ∶ ' + red + '，' + banners[winner] + '获胜。' + reward
      announce(
        g,
        g.stars[f.id].name + '战报 · ' + f.result,
        f.id,
        !!side && side !== 'neutral' && side !== winner,
      )
    }
  }
  for (const r of w.raids.filter((r) => r.due === y)) {
    g.stats.firstAttack ??= g.year
    const loss = Math.min(g.human.matter, raidLoss(g))
    if (!r.guarded) {
      g.human.matter -= loss
      g.human.stability = Math.max(0, g.human.stability - 8)
    }
    announce(
      g,
      g.stars[r.to].name +
        (r.guarded ? '护航成功，击退袭击舰队。' : '遭劫掠，物质 −' + loss + '、稳定度 −8。'),
      r.to,
      !r.guarded,
    )
  }
  w.raids = w.raids.filter((r) => r.due > y)
}
