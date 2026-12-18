import { baseFor, portBlock, sameTask, type Port } from './ports'
import type { Settlement } from './colony'
import { tideLoss, type Warning, type Plan } from './defense'
import { has, type Discovery, type Sketch } from './relics'
import { targetFromReports } from './ai'
import { distance, random, transit } from './galaxy'
import type { Civil, Game, Packet, Entry } from './simulation'

export const branches = [
  ['基础物理', '可控聚变', '反物质', '真空能', '每级能源产量 +8'],
  ['星际航行', '光帆', '聚变推进', '曲率帆', '每级航速 +0.12c，上限 0.9c'],
  ['信息科学', '信号解析', '引力透镜', '量子阵列', '每级科研产量 +5，观测 +10 光年'],
  ['军事科技', '激光阵列', '动能武器', '无人舰队', '提升远征和本土防御'],
  ['隐匿科技', '电磁静默', '热量管理', '恒星伪装', '降低电波截获率及暴露度'],
  ['文明工程', '太空城', '恒星采能', '星际方舟', '增加物质产量，解锁殖民、采能与方舟'],
]
export const projects = {
  mine: ['采矿船', 20, 24, 0, '抵达后回传矿区坐标，物质产量 +6'],
  colony: ['殖民舰', 48, 58, 15, '工程 1 · 建立殖民地，能源、物质、科研各 +5'],
  guard: ['护卫舰', 24, 36, 0, '军事 1 · 常驻防线，抵消 18 点入侵损害'],
  attack: ['战列舰', 60, 70, 20, '军事 2 · 远征已发现的文明，受军力与情报时效影响'],
  scout: ['隐匿侦察舰', 26, 24, 14, '隐匿 1 · 高速侦察，不触发对方响应'],
  ark: ['文明方舟', 125, 150, 65, '工程 3 · 储存火种，母星陷落后可继续航行'],
  dyson: ['恒星工程船', 108, 120, 55, '工程 2 · 在太阳系建设采能环，每回合能源 +36'],
  ascend: ['终极工程', 600, 520, 500, '全科技、采能环及星际数据，启动科技飞升'],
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
export function initCampaign(full: boolean) {
  return {
    full,
    levels: [0, 0, 0, 0, 0, 0],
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
  return Math.min(0.9, base + (has(g.world, 'sail') ? 0.1 : 0))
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
export function projectBlock(g: Game, key: Project, id: number, port: Port = null) {
  const w = g.world,
    h = g.human,
    l = w.levels
  const [, e, m, s] = projects[key]
  if (!w.full || g.ending || g.first) return '当前不可用'
  if (missions.includes(key)) {
    if (!id || !g.stars[id]) return '请选择目标星系'
    const reason = portBlock(g, id, key === 'settle' ? 0 : port)
    if (reason) return reason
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
  if (key === 'ally' && (!w.traded.includes(id) || w.allies.includes(id))) return '需要已交换技术的非盟友'
  if ((key === 'ark' && w.ark) || (key === 'dyson' && w.dyson)) return '已建成'
  if (key === 'settle' && (!w.nomad || g.queue.some((p) => p.kind === 'settle'))) return '需要流浪中的方舟'
  if (key === 'ascend' && (l.some((n) => n < 3) || !w.dyson)) return '需满级科技和采能环'
  if (key === 'ascend' && !w.colonies.length && !w.traded.length) return '请先建立殖民地或与外星文明交换技术'
  if (key === 'decode' && w.decode >= 3) return '已完成解析'
  if (h.energy < e || h.matter < m || h.science < s) return '可用资源不足'
}
export function project(game: Game, key: Project, id: number, port: Port = null) {
  if (projectBlock(game, key, id, port)) return game
  const g = structuredClone(game),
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
    if (key === 'ascend') g.ending = 'ascend'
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
  const g = structuredClone(game)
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
      origin?.alive &&
      !w.colonies.includes(p.to) &&
      !w.mines.includes(p.to) &&
      !g.queue.some((q) => q.from === p.to && (q.kind === 'colonized' || q.kind === 'mined'))
    ) {
      origin.outposts.push(p.to)
      record(g, source + '在' + dest + '建立前哨站。')
    }
    return true
  }
  if (k === 'scout') {
    back('scan', c?.tech ?? 0)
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
      if (c.id === p.to) c.alive = false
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
    if (c && c.trait !== '清除者') {
      const due = send(g, k === 'ally' ? 'pact' : 'goods', c.id, port, c.tech, 1, 0, undefined, port)
      if (c.id !== p.to)
        g.queue[g.queue.length - 1].due = due + transit(distance(g.stars[c.id], g.stars[p.to]))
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
    if (k !== 'failure' && !list.includes(p.from)) list.push(p.from)
    if (k === 'goods') g.human.science += 90
    if (k === 'victory' || k === 'failure') {
      g.known[p.from] = { year: p.sent, tech: p.tech, origin: '探测', richness: g.stars[p.from].richness }
      if (k === 'victory') {
        g.contacts = g.contacts.filter((id) => id !== p.from)
        delete g.delegates[p.from]
      }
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
  if (k === 'hail' || k === 'war' || k === 'exchange') {
    if (!c) return true
    c.intel[p.from] = { year: p.sent, tech: p.tech, origin: '信号' }
    if (k === 'war') {
      if (p.tech > c.tech + 1) {
        c.alive = false
        record(g, source + '的舰队摧毁了' + dest + '。')
      } else record(g, dest + '挡住了来自' + source + '的进攻。')
    } else if (k === 'exchange') {
      c.tech++
      record(g, source + '与' + dest + '共享研究成果。')
    } else if (c.trait !== '隐匿者') {
      const hostile = c.trait === '清除者' || (c.trait === '守望者' && p.tech > c.tech)
      if (hostile) {
        record(g, dest + '从历史广播中锁定' + source + '，派出远征军。')
        send(g, 'war', c.id, p.from, c.tech, 0.6)
      } else if (!c.friends.includes(p.from)) {
        c.friends.push(p.from)
        record(g, dest + '向' + source + '提出合作。')
        send(g, 'exchange', c.id, p.from, c.tech)
      }
    }
    return true
  }
  return false
}

export function evolve(g: Game) {
  const w = g.world,
    h = g.human
  if (!w.full) return
  if (w.nomad) w.nomad++
  if (w.allies.length >= 3) w.allianceTurns++
  for (const c of g.aliens) {
    if (!c.alive) continue
    if (c.outposts.length < 3 && random(g) < 0.08 * c.mind.expansion) {
      const candidates = g.stars
        .filter((s) => s.id > 0 && s.id !== c.id && !c.intel[s.id] && !c.outposts.includes(s.id))
        .sort((a, b) => distance(g.stars[c.id], a) - distance(g.stars[c.id], b))
      const to = candidates[Math.floor(random(g) * Math.min(5, candidates.length))]
      if (to) send(g, 'expand', c.id, to.id, c.tech, 0.45)
    }
    if (random(g) > 0.08 + 0.12 * c.mind.ambition) continue
    // Catalog coordinates are public. No target's current status is consulted.
    const to = targetFromReports(c, () => random(g))
    if (to === undefined) continue
    if (c.trait === '隐匿者') continue
    const tech = c.trait === '清除者' ? 1 : c.tech
    send(g, 'hail', c.id, to, tech)
    if (tech !== c.tech) record(g, g.stars[c.id].name + '伪装成初级文明发出诱饵。')
  }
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
    h.stability = Math.max(0, h.stability - loss)
    if (w.tidePlan === 'harvest') h.energy += 100
    record(
      g,
      '星际辐射潮抵达，稳定度 −' +
        loss +
        '。' +
        (w.tidePlan === 'harvest'
          ? '集能帆收集了 100 能源。'
          : w.tidePlan === 'shelter'
            ? '避难所已启用。'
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
      g.ending = 'lost'
      return
    }
    w.nomad = 1
    w.dyson = false
    w.beacon = 0
    h.plants = h.stations = 0
    h.population = 8
    h.stability = 72
    h.energy = 100
    h.matter = 90
    record(g, '母星陷落。方舟在日球层外接管指挥，科技与档案已保全。可前往无人星系重建家园。', true, 'alert')
  }
  if (w.full) {
    if (w.beacon && g.year >= w.beacon && !w.nomad) g.ending = 'lighthouse'
    else if (w.nomad && w.nomad >= 11 && h.energy >= 120 && !g.queue.some((p) => p.kind === 'settle'))
      g.ending = 'nomad'
    else if (w.allianceTurns >= 3) g.ending = 'alliance'
    else if (
      w.defeated.some((id) => g.aliens.some((c) => c.id === id)) &&
      g.aliens.filter((c) => c.trait === '清除者' || c.trait === '守望者').every((c) => !c.alive)
    )
      g.ending = 'dominate'
  }
  if (!g.ending && g.year >= (w.full ? 3000 : 2700)) {
    if (w.nomad) g.ending = w.nomad >= 11 && h.energy >= 120 ? 'nomad' : 'lost'
    else g.ending = g.contacts.length ? 'contact' : 'survive'
  }
}
