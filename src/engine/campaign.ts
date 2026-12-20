import { adapted, newEra } from './assembly'
import { vacateHome, type Intruder } from './hunt'
import { flightBlock, hostileOrbit, type Blockade } from './conflict'
import { copyGame } from './copy'
import { baseFor, portBlock, sameTask, type Port } from './ports'
import type { Settlement } from './colony'
import { plans, tideLoss, tideResponse, type Warning, type Plan } from './defense'
import { has, type Discovery, type Sketch } from './relics'
import { retire, pulse, fall, bond } from './life'
import { domains, forecast, sail } from './domain'
import { distance, random, transit } from './galaxy'
import type { Civil, Game, Packet, Entry } from './simulation'

export const branches = [
  ['基础物理', '可控聚变', '反物质', '真空能', '每级能源产量 +8'],
  ['星际航行', '光帆', '聚变推进', '曲率帆', '每级航速 +0.12c，上限 0.9c'],
  ['信息科学', '信号解析', '引力透镜', '量子阵列', '每级科研产量 +5，观测 +10 光年'],
  ['军事科技', '激光阵列', '动能武器', '无人舰队', '提升远征和本土防御'],
  ['隐匿科技', '电磁静默', '热量管理', '恒星伪装', '每级维护 3 能源，另每殖民地 +3、矿场 +2。降低截获与暴露'],
  ['文明工程', '太空城', '恒星采能', '星际方舟', '增加物质产量，解锁殖民、采能与方舟'],
]
export const projects = {
  mine: ['采矿船', 20, 24, 0, '抵达后回传矿区坐标，物质产量 +6'],
  colony: ['殖民舰', 48, 58, 15, '工程 1 · 建立殖民地，能源、物质、科研各 +5'],
  guard: ['护卫舰', 24, 36, 0, '军事 1 · 常驻防线，抵消 18 点入侵损害'],
  attack: ['战列舰', 60, 70, 20, '军事 2 · 远征已发现的文明，受军力与情报时效影响'],
  scout: ['隐匿侦察舰', 26, 24, 14, '隐匿 1 · 高速侦察，不触发对方响应'],
  ark: ['文明方舟', 125, 150, 65, '工程 3 · 储存火种，母星陷落后可继续航行'],
  dyson: [
    '恒星工程船',
    108,
    120,
    55,
    '工程 2 · 在太阳系建设采能环，每回合能源 +36。未匹配潮汐预案时，过载额外损失 36 稳定度',
  ],
  ascend: ['终极工程', 420, 320, 300, '持续 10 回合，每期 112 能源、52 物质、54 科研。异常会招致打击'],
  decode: ['解析脉冲', 8, 0, 15, '分三次还原天苑四的原始信号'],
  trade: ['交换技术', 12, 8, 0, '回信提供 90 科研点和终极工程所需数据'],
  ally: ['提议结盟', 30, 20, 25, '与交换过技术的文明建立同盟'],
  settle: ['重建家园', 40, 48, 0, '将方舟送往已探明的无人星系，或返回殖民地'],
} as const
export type Project = keyof typeof projects
export const fragments = [
  '……二、三、五、七……质数序列之后是一段静默。',
  '……我们在天苑四。这里还有别的声音。请仔细听……',
  '……不要在同一片天空反复呼叫。他们会循着余波找到你。',
]
export const missions: Project[] = ['mine', 'colony', 'attack', 'scout', 'trade', 'ally', 'settle']
export function initCampaign(full: boolean, seed = 0) {
  return {
    era: newEra(),
    domain: domains(seed, 2400),
    full,
    levels: [0, 0, 0, 0, 0, 0],
    intruders: [] as Intruder[],
    blockades: {} as Partial<Record<number, Blockade>>,
    achievements: { window: false, deployed: false, contact: false, pact: false },
    colonies: [] as number[],
    settlements: {} as Partial<Record<number, Settlement>>,
    mines: [] as number[],
    guards: 0,
    ark: false,
    nomad: 0,
    dyson: false,
    decode: 0,
    traded: [] as number[],
    allies: [] as number[],
    defeated: [] as number[],
    history: [] as Entry[],
    allianceTurns: 0,
    relics: [] as Discovery[],
    scans: [] as number[],
    sketches: {} as Partial<Record<number, Sketch>>,
    beacon: 0,
    warnings: [] as Warning[],
    tidePlan: null as Plan | null,
  }
}
export function record(
  g: Game,
  text: string,
  announced = false,
  level: Entry['level'] = 'info',
  target?: number,
) {
  const entry = { year: g.year, text, level, target }
  g.world.history.push(entry)
  if (announced) g.log.unshift(entry)
}
export function speed(g: Game) {
  const base = g.world.full ? 0.4 + 0.12 * g.world.levels[1] : Math.min(0.8, 0.4 + (g.human.tech - 1) * 0.05)
  return Math.min(0.9, base + (adapted(g.world, 'fleet') ? 0.1 : 0) + (has(g.world, 'sail') ? 0.1 : 0))
}
export function send(
  g: Game,
  kind: Packet['kind'],
  from: number,
  to: number,
  tech: number,
  velocity = 1,
  threat = 0,
  signature?: Packet['signature'],
  port = 0,
  task?: Packet['kind'],
) {
  const due = g.year + transit(distance(g.stars[from], g.stars[to]), velocity)
  g.queue.push({
    kind,
    from,
    to,
    tech,
    sent: g.year,
    due,
    threat,
    ...(signature && { signature }),
    ...(port ? { port } : {}),
    ...(task ? { task } : {}),
  })
  return due
}
export function emit(g: Game, except: number[], base = 0) {
  const h = g.human
  for (const c of g.aliens) {
    if (except.includes(c.id) || random(g) * 100 >= h.exposure - g.world.levels[4] * 9) continue
    send(g, 'leak', base, c.id, h.tech, 1, h.exposure, undefined, base)
  }
}

export function projectBlock(g: Game, key: Project, id: number, port: Port = null) {
  const w = g.world,
    h = g.human,
    l = w.levels
  const [, e, m, s] = projects[key]
  if (!w.full || g.ending || g.first) return '当前不可用'
  if (w.nomad && (key === 'dyson' || key === 'ascend')) return '流浪中无法建设母星工程'
  if (missions.includes(key)) {
    if (!id || !g.stars[id]) return '请选择目标星系'
    const reason = portBlock(g, id, key === 'settle' ? 0 : port)
    if (reason) return reason
    if (['mine', 'colony', 'settle'].includes(key)) {
      const from = key === 'settle' ? 0 : baseFor(g, id, port)
      const blocked = flightBlock(g, id, g.year + transit(distance(g.stars[from], g.stars[id]), speed(g)))
      if (blocked) return blocked
    }
    if (sameTask(g.queue, key, id)) return '已在途中'
  }
  if ((key === 'mine' && w.mines.includes(id)) || (key === 'colony' && w.colonies.includes(id)))
    return '已建成'
  if (
    (key === 'colony' && !l[5]) ||
    (key === 'dyson' && l[5] < 2) ||
    (key === 'ark' && l[5] < 3) ||
    (key === 'scout' && !l[4]) ||
    (key === 'guard' && !l[3]) ||
    (key === 'attack' && l[3] < 2)
  )
    return '需要前置科技'
  if (['colony', 'mine', 'settle'].includes(key) && !w.colonies.includes(id) && g.known[id]?.tech !== 0)
    return '需要探明无人星系'
  if (key === 'attack' && (!g.known[id]?.tech || w.allies.includes(id))) return '需要未结盟的文明目标'
  if (w.colonies.includes(id) && ['attack', 'trade', 'ally', 'scout'].includes(key))
    return '己方殖民地，请直接管理'
  if (key === 'trade' && !g.contacts.includes(id)) return '需要双向接触'
  if (key === 'ally' && (!g.contacts.includes(id) || !w.traded.includes(id) || w.allies.includes(id)))
    return '需要已交换技术的非盟友'
  if ((key === 'ark' && w.ark) || (key === 'dyson' && w.dyson)) return '已建成'
  if (key === 'settle' && (!w.nomad || g.queue.some((p) => p.kind === 'settle'))) return '需要流浪中的方舟'
  if (key === 'ascend' && w.era.ascent) return '飞升工程进行中'
  if (key === 'ascend' && (g.resumeYear ?? g.year + 10) + 90 > 3000) return '剩余时间不足 100 年'
  if (key === 'ascend' && (l.some((n) => n < 3) || !w.dyson)) return '需满级科技和采能环'
  if (key === 'ascend' && !w.colonies.length && !w.traded.length) return '请先建立殖民地或与外星文明交换技术'
  if (key === 'decode' && w.decode >= 3) return '已完成解析'
  if (h.energy < e || h.matter < m || h.science < s) return '可用资源不足'
}
export function project(game: Game, key: Project, id: number, port: Port = null) {
  if (projectBlock(game, key, id, port)) return game
  const g = copyGame(game),
    w = g.world,
    h = g.human
  const [name, e, m, s] = projects[key]
  h.energy -= e
  h.matter -= m
  h.science -= s
  h.used.push(key)
  if (missions.includes(key)) {
    const v = ['trade', 'ally'].includes(key) ? 1 : key === 'scout' ? 0.9 : speed(g)
    const power = 5 + 2 * w.levels[3] + Math.floor(h.tech / 2) + w.guards
    const base = key === 'settle' ? 0 : baseFor(g, id, port)
    const due = send(g, key, base, id, power, v, g.known[id]?.year ?? 0, undefined, base)
    if (v === 1) h.silent = false
    if (key !== 'scout') h.exposure = Math.min(100, h.exposure + (v === 1 ? 15 : 8))
    record(
      g,
      g.stars[base].name + ' · ' + name + ' → ' + g.stars[id].name + '，预计 ' + due + ' 年抵达。',
      true,
      'info',
      id,
    )
  } else {
    if (key === 'guard') w.guards++
    if (key === 'ark') w.ark = true
    if (key === 'dyson') {
      w.dyson = true
      h.exposure = Math.min(100, h.exposure + 28)
    }
    if (key === 'ascend') {
      w.era.ascent = { steps: 0, stalled: false }
      h.exposure = 100
      record(g, '飞升阵列已点亮。恒星异常将持续暴露坐标，需再供给 10 期。', true, 'alert')
      return g
    }
    record(g, key === 'decode' ? fragments[w.decode++] : name + '已完成。', true, 'good')
  }
  return g
}
export const researchCost = (tech: number, n: number) => 30 + n * 25 + Math.floor(tech / 5) * 8
export function develop(game: Game, index: number) {
  const n = game.world.levels[index],
    h = game.human,
    cost = researchCost(h.tech, n)
  if (!game.world.full || game.first || game.ending || !(n < 3) || h.science < cost || h.energy < 20)
    return game
  const g = copyGame(game)
  const leap = n < 2 && random(g) < 0.12 + Math.min(0.2, g.world.traded.length * 0.05)
  g.human.energy -= 20
  g.human.science -= cost
  g.human.used.push('research')
  g.world.levels[index] += leap ? 2 : 1
  g.human.tech += leap ? 2 : 1
  record(g, (leap ? '科技跃迁 · ' : '突破 · ') + branches[index][g.world.levels[index]], true, 'good')
  return g
}

// Transit and the return of reports are distinct events, even in combat.
export function arrive(g: Game, p: Packet, c?: Civil) {
  const w = g.world,
    k = p.kind
  const source = g.stars[p.from].name,
    dest = g.stars[p.to].name
  const port = p.port ?? 0
  const back = (kind: Packet['kind'], tech: number, speed = 1, task?: Packet['kind']) =>
    send(g, kind, p.to, port, tech, speed, 0, undefined, port, task)
  if (k === 'expand') {
    const origin = g.aliens.find((a) => a.id === p.from)
    if (
      !c &&
      !hostileOrbit(g, p.to) &&
      origin?.alive &&
      !w.colonies.includes(p.to) &&
      !w.mines.includes(p.to) &&
      !g.queue.some((q) => q.from === p.to && (q.kind === 'colonized' || q.kind === 'mined'))
    ) {
      origin.outposts.push(p.to)
      send(g, 'settledAI', p.to, p.from, 1 + Math.floor(g.stars[p.to].richness / 33))
      record(g, source + '在' + dest + '建立前哨站。')
    } else if (origin?.alive) send(g, 'settledAI', p.to, p.from, 0)
    return true
  }
  if (k === 'scout') {
    back('scan', c?.tech ?? 0)
    return true
  }
  if ((k === 'mine' || k === 'colony' || k === 'settle') && hostileOrbit(g, p.to)) {
    back('withdraw', 0, 1, k)
    return true
  }
  if (k === 'withdraw' && (p.task === 'mine' || p.task === 'colony' || p.task === 'settle')) {
    const [name, e, m] = projects[p.task]
    g.human.energy += e / 2
    g.human.matter += m / 2
    record(
      g,
      source +
        ' · ' +
        name +
        '于 ' +
        p.sent +
        ' 年遭遇交火，已撤离。回收 ' +
        e / 2 +
        ' 能源、' +
        m / 2 +
        ' 物质。',
      true,
      'alert',
      p.from,
    )
    return true
  }
  if (k === 'settle') {
    if (!c) {
      g.ending = 'reborn'
      record(g, '方舟已在' + dest + '重建家园。', true, 'good')
    } else send(g, 'failure', p.to, 0, c.tech)
    return true
  }
  if (k === 'mine' || k === 'colony') {
    back(c ? 'failure' : k === 'mine' ? 'mined' : 'colonized', c?.tech ?? 0, 1, k)
    return true
  }
  if (k === 'attack') {
    const win = c && p.tech + random(g) * 5 - (p.sent - p.threat) / 80 >= c.tech + 3
    if (c && win) {
      if (c.id === p.to) fall(g, c, port, '人类远征')
      else c.outposts = c.outposts.filter((id) => id !== p.to)
      record(g, '人类远征军击败了' + dest + '。')
    }
    back(win ? 'victory' : 'failure', c?.alive ? c.tech : 0, 1, k)
    if (c?.alive) {
      back('warn', c.tech)
      back('strike', c.tech, 0.56)
    }
    return true
  }
  if (k === 'trade' || k === 'ally') {
    if (c && c.id !== p.to) {
      send(g, k, p.to, c.id, p.tech, 1, p.threat, undefined, port)
      return true
    }
    if (c && c.trait !== '清除者' && (c.id !== p.to || bond(c, port).hate < 40)) {
      if (c.id === p.to) {
        const r = bond(c, port)
        r.trust = Math.min(100, r.trust + 18)
        r.profit = Math.min(100, r.profit + 25)
      }
      send(g, k === 'ally' ? 'pact' : 'goods', c.id, port, c.tech, 1, 0, undefined, port)
      if (k === 'ally') c.friends.push(...[...new Set([0, port])].filter((i) => !c.friends.includes(i)))
    }
    return true
  }
  if (
    k === 'mined' ||
    k === 'colonized' ||
    k === 'victory' ||
    k === 'goods' ||
    k === 'pact' ||
    k === 'failure'
  ) {
    const list =
      k === 'mined'
        ? w.mines
        : k === 'colonized'
          ? w.colonies
          : k === 'victory'
            ? w.defeated
            : k === 'goods'
              ? w.traded
              : w.allies
    if (k === 'pact') {
      const last = g.known[p.from]
      if (g.stats.confirmed.some((c) => c.id === p.from) || (last?.tech === 0 && last.year >= p.sent))
        return true
      w.achievements.pact = true
    }
    if (k !== 'failure' && !list.includes(p.from)) list.push(p.from)
    if (k === 'goods') g.human.science += 90
    if (k === 'victory' || k === 'failure') {
      if ((g.known[p.from]?.year ?? 0) <= p.sent)
        g.known[p.from] = { year: p.sent, tech: p.tech, origin: '探测', richness: g.stars[p.from].richness }
      if (k === 'victory') retire(g, p.from)
    }
    record(
      g,
      source +
        {
          mined: '矿场上线',
          colonized: '殖民成功，可在星图的「殖民地」中建设设施。',
          victory: '远征胜利',
          goods: '交付技术资料，科研 +90',
          pact: '接受同盟条约',
          failure: '任务失败',
        }[k],
      true,
      k === 'failure' ? 'alert' : 'good',
      p.from,
    )
    return true
  }
  return false
}

export function evolve(g: Game) {
  const w = g.world,
    h = g.human
  if (!w.full) return
  if (w.allies.length < 3) w.allianceTurns = 0
  if (w.nomad) w.nomad++
  if (w.allies.length >= 3) w.allianceTurns++
  for (const c of g.aliens) if (c.alive) pulse(g, c)
  if (w.nomad) sail(g)
  if (g.year % 60 === 0) {
    const roll = random(g)
    if (roll < 0.25) {
      h.science += 38
      record(g, '在小行星样本中发现刻写过的硅片。科研点 +38。', true, 'good')
    } else if (roll < 0.5) {
      h.energy = Math.max(0, h.energy - 30)
      record(g, '日冕抛射损坏了储能阵列。损耗 30 能源。', true, 'alert')
    } else if (roll < 0.75) {
      const loss = Math.max(0, 16 - 4 * w.levels[5] - 2 * w.allies.length)
      h.stability = Math.max(0, h.stability - loss)
      record(g, '失联谣言引发骚乱，稳定度 −' + loss + '。盟友与文明工程有助安抚民众。', true, 'alert')
    } else {
      h.matter += 36
      record(g, '近地小行星开采完成。物质 +36。', true, 'good')
    }
  }
  if (g.year % 100 === 0) {
    const loss = tideLoss(w, Math.floor(random(g) * 12), w.tidePlan ?? undefined)
    const kind = w.domain.forecast.kind
    const overload = w.dyson && w.tidePlan !== tideResponse(kind)
    w.domain.forecast = forecast(g.seed, g.year)
    h.stability = Math.max(0, h.stability - loss)
    if (w.tidePlan === 'harvest') h.energy += 100
    record(
      g,
      '星际辐射潮抵达 · ' +
        kind +
        '，稳定度 −' +
        loss +
        '。' +
        (overload ? '含采能环过载 −36。' : '') +
        (w.tidePlan === 'harvest'
          ? '集能帆收集了 100 能源。'
          : w.tidePlan
            ? plans[w.tidePlan].title + '已启用。'
            : '基础物理、文明工程与护卫舰可抵御辐射。'),
      true,
      'alert',
    )
    w.tidePlan = null
  }
}
export function finish(g: Game) {
  const h = g.human,
    w = g.world
  if (g.ending) return
  if (!h.stability || !h.population) {
    if (!w.ark || w.nomad) {
      g.stats.cause = g.log.find((e) => e.level === 'alert' && e.year > g.year - 10)?.text ?? '维生系统失效'
      g.ending = 'lost'
      return
    }
    w.nomad = 1
    vacateHome(g)
    w.dyson = false
    w.beacon = 0
    h.plants = h.stations = 0
    h.population = 8
    h.stability = 72
    h.energy = 100
    h.matter = 90
    record(g, '母星陷落。方舟在日球层外接管指挥，科技与档案已保全。可前往无人星系重建家园。', true, 'alert')
  }
  if (w.nomad && (!w.domain.ship.hull || !w.domain.ship.food) && g.year >= 3000) g.stats.cause = '方舟失守'
  if (w.full) {
    if (w.era.ascent?.steps === 10) g.ending = 'ascend'
    else if (w.beacon && g.year >= w.beacon && !w.nomad) g.ending = 'lighthouse'
    else if (
      w.nomad &&
      w.nomad >= 11 &&
      w.domain.ship.food > 0 &&
      w.domain.ship.hull > 0 &&
      h.energy >= 120 &&
      !g.queue.some((p) => p.kind === 'settle')
    )
      g.ending = 'nomad'
    else if (w.allianceTurns >= 3) g.ending = 'alliance'
    else if (
      g.stats.confirmed.some((r) => w.defeated.includes(r.id)) &&
      ['清除者', '守望者'].every((trait) => g.stats.confirmed.some((r) => r.trait === trait))
    )
      g.ending = 'dominate'
  }
  if (!g.ending && g.year >= (w.full ? 3000 : 2700)) {
    if (w.nomad)
      g.ending =
        w.nomad >= 11 && w.domain.ship.food > 0 && w.domain.ship.hull > 0 && h.energy >= 120
          ? 'nomad'
          : 'lost'
    else g.ending = g.contacts.length ? 'contact' : 'survive'
  }
}
