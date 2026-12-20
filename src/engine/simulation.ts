import {
  adapted,
  establish,
  linked,
  receivePolitics,
  tickSenate,
  upkeep,
  type Message,
  type Origin,
  type Plot,
} from './assembly'
import { tickFilter, progressAscent } from './filter'
import { radiate, receiveSearch, finishSearch } from './hunt'
import { copyGame } from './copy'
import { retire, seedSignals, frame, freshLife, clocks, receiveLife, type Life, type Frame } from './life'
import { income, settleSites, receiveEnvoy, type Scheme } from './domain'
import { damagePort } from './conflict'
import { publicWar, startWar, tickWar, broadcast, warnRaid, type War } from './war'
import { baseFor, outbound, portBlock, sameTask, type Port } from './ports'
import { confirmConstruction, territoryOutput, type Facility } from './colony'
import { surveyBonus } from './survey'
import { emptyDecisions, settleDecision, stepDecisions, type Decisions } from './decisions'
import { attackLoss, nextTide } from './defense'
import { has, hasSite } from './relics'
import { reaction, personality } from './ai'
import { arrive, emit, evolve, finish, initCampaign, send as launch, speed, type Project } from './campaign'
import { distance, galaxy, random, transit, type Star } from './galaxy'

export type Order = 'research' | 'plant' | 'station' | 'probe' | 'signal' | 'silence'
export const costs: Record<Order, [number, number, number]> = {
  research: [24, 0, 30],
  plant: [15, 35, 0],
  station: [30, 40, 12],
  probe: [18, 25, 0],
  signal: [12, 0, 0],
  silence: [0, 0, 0],
}
export const orders: Record<Order, string> = {
  research: '投资科研',
  plant: '建造能源设施',
  station: '建造深空观测站',
  probe: '发射探测器',
  signal: '发送定向信号',
  silence: '无线电静默',
}
export const endings = {
  lighthouse: [
    '长夜灯塔',
    '一百年里，太阳系没有熄过一次灯。四份档案与人类的故事正以光速远行。总有一天，另一片星空下会有人接过守灯人的位置。',
  ],
  ascend: ['科技飞升', '恒星采能环点亮了最后一座计算阵列。人类的意识向群星展开。'],
  reborn: ['文明延续', '方舟在第二颗蓝色星球上着陆。第一座城市被命名为故乡。'],
  nomad: ['流浪星海', '方舟已自给自足。地球成为一段记忆，舰队成为家园。'],
  alliance: ['星际联盟', '三个盟友共同守住了漫长的无线电夜晚。星际理事会正式成立。'],
  dominate: ['银河霸主', '最后一处敌对信号源熄灭了。幸存者开始重建航路。'],
  survive: ['寂静永存', '漫长的守望结束，太阳系的灯火依然明亮。观测站继续倾听着黑暗。'],
  contact: ['群星回响', '两个文明在漫长的光程两端，学会了彼此的语言。人类不再孤独。'],
  lost: ['最后的回声', '地球的最后一束电波越过日球层。很久以后，星海仍会听到我们的声音。'],
}
type Report = {
  year: number
  tech: number
  human?: boolean
  origin: '核验' | '信号' | '探测' | '回应' | '警告' | '观测' | '商报'
  richness?: number
}
type Intel = Record<number, Report | undefined>
export type Packet = {
  kind:
    | 'politics'
    | 'signal'
    | 'leak'
    | 'probe'
    | 'scan'
    | 'contract'
    | 'courier'
    | 'raidAlert'
    | 'broadcast'
    | 'reply'
    | 'strike'
    | 'warn'
    | 'observe'
    | Project
    | 'withdraw'
    | 'failure'
    | 'mined'
    | 'colonized'
    | 'victory'
    | 'goods'
    | 'pact'
    | 'hail'
    | 'exchange'
    | 'war'
    | 'expand'
    | 'heat'
    | 'sample'
    | 'recon'
    | 'watch'
    | 'ancient'
    | 'ruin'
    | 'armistice'
    | 'settledAI'
    | 'envoy'
    | 'dispatch'
  message?: Message
  scheme?: Scheme
  verdict?: {
    sent: number
    text: string
    trust: number
    fear: number
    hate: number
    profit: number
    broken: boolean
  }
  from: number
  to: number
  sent: number
  due: number
  tech: number
  threat: number
  port?: number
  task?: Packet['kind']
  signature?: Civil['trait']
}
export type Civil = {
  life: Life
  mind: ReturnType<typeof personality>
  outposts: number[]
  alive: boolean
  friends: number[]
  id: number
  trait: '探索者' | '清除者' | '守望者' | '贸易者' | '隐匿者'
  tech: number
  intel: Intel
  cooldown: number
}
export type Entry = { year: number; text: string; level: 'info' | 'alert' | 'good'; target?: number }
export type Game = {
  world: ReturnType<typeof initCampaign>
  version: 10
  plots: Plot[]
  resumeYear?: number
  frames: Frame[]
  stats: ReturnType<typeof clocks>
  war: War
  decisions: Decisions
  seed: number
  rng: number
  year: number
  stars: Star[]
  human: {
    energy: number
    matter: number
    science: number
    population: number
    stability: number
    exposure: number
    plants: number
    stations: number
    tech: number
    silent: boolean
    used: (
      | Order
      | Project
      | Facility
      | 'relic'
      | 'beacon'
      | 'prepare'
      | 'sortie'
      | 'mask'
      | 'escort'
      | 'barter'
      | 'planet'
      | 'voyage'
      | 'intrigue'
      | 'politics'
    )[]
  }
  aliens: Civil[]
  queue: Packet[]
  known: Intel
  contacts: number[]
  delegates: Partial<Record<number, { trait: Civil['trait']; sent: number }>>
  log: Entry[]
  first: boolean
  ending?: keyof typeof endings
}

export function createGame(seed: number, full = false, origin: Origin = 'earth'): Game {
  const stars = galaxy(seed)
  const state = { rng: seed ^ 1387 }
  const sites = stars.slice(2).filter((s) => distance(s, stars[0]) > 24 && distance(s, stars[0]) < 83)
  const traits: Civil['trait'][] = ['探索者', '清除者', '守望者', '贸易者', '隐匿者']
  const aliens = traits.map(
    (trait, i): Civil => ({
      id: i === 0 ? 1 : sites.splice(Math.floor(random(state) * sites.length), 1)[0].id,
      life: freshLife(seed ^ Math.imul(i + 1, 982451653)),
      mind: personality(trait, seed + 31 * i),
      outposts: [],
      alive: true,
      friends: [],
      trait,
      tech: 2 + Math.floor(random(state) * 3),
      intel: {},
      cooldown: 0,
    }),
  )
  const world = initCampaign(full, seed)
  if (full)
    world.history.push({
      year: 2300,
      text: stars[aliens[1].id].name + '伪造了初级文明的信标。各文明的旧信号向外传播。',
      level: 'alert',
    })
  world.history.push({ year: 2350, text: '天苑四发出数学信标。', level: 'info' })
  const g: Game = {
    world,
    version: 10,
    plots: [],
    frames: [],
    stats: clocks(),
    war: startWar(seed, stars, 2400, full),
    decisions: emptyDecisions(seed),
    seed,
    rng: state.rng,
    year: 2400,
    stars,
    aliens,
    first: true,
    human: {
      energy: 120,
      matter: 90,
      science: 45,
      population: 82,
      stability: 92,
      exposure: 8,
      plants: 0,
      stations: 0,
      tech: 1,
      silent: false,
      used: [],
    },
    known: {
      0: { year: 2400, tech: 1, origin: '观测', richness: stars[0].richness },
      1: { year: 2350, tech: 2, origin: '信号' },
    },
    queue: [],
    contacts: [],
    delegates: {},
    log: [{ year: 2400, text: '截获来自天苑四的规律脉冲，信号已航行 50 年。', level: 'alert', target: 1 }],
  }
  establish(g, origin)
  seedSignals(g)
  g.frames.push(frame(g))
  return g
}
const clamp = (n: number) => Math.min(100, Math.max(0, n))
export const viewRadius = (g: Game) =>
  18 +
  (adapted(g.world, 'echo') ? 12 : 0) +
  g.human.stations * 14 +
  10 * g.world.levels[2] +
  (has(g.world, 'lens') ? 12 : 0)
export const probeSpeed = speed
export function production(h: Game['human'], w: Omit<Game['world'], 'history'>) {
  const territory = territoryOutput(w),
    local = income(w)
  if (w.nomad)
    return {
      energy: 5 + territory.energy + local.energy,
      matter: 4 + territory.matter + local.matter,
      science: 4 + territory.science + local.science,
    }
  return {
    energy:
      26 -
      upkeep(w) +
      (adapted(w, 'earth') ? 10 : 0) +
      (has(w, 'solar') ? 20 : 0) +
      w.levels[0] * 8 +
      territory.energy +
      local.energy +
      Number(w.dyson) * 36 +
      h.plants * 14 -
      h.stations * 5 -
      Math.floor(h.population / 10),
    matter:
      14 +
      (adapted(w, 'fleet') ? 8 : 0) +
      (has(w, 'forge') ? 14 : 0) +
      w.levels[5] * 5 +
      territory.matter +
      local.matter +
      Math.floor(h.population / 20) +
      h.plants * 2,
    science:
      5 +
      (adapted(w, 'echo') ? 9 : 0) +
      linked(w, 'labs') * 12 +
      (has(w, 'lab') ? 7 : 0) +
      w.levels[2] * 5 +
      territory.science +
      local.science +
      h.stations * 4 +
      Math.floor(h.population / 20) +
      h.tech,
  }
}
const log = (g: Game, text: string, level: Entry['level'] = 'info', target?: number) => {
  g.log.unshift({ year: g.year, text, level, target })
  if (!text.startsWith('完成十年')) g.world.history.push(g.log[0])
}

export function blocked(g: Game, order: Order, target: number, port: Port = null) {
  const h = g.human
  if (g.world.full && order === 'research') return '请选择科研路线'
  if (g.ending) return '本次旅程已结束'
  if (g.world.nomad && (order === 'plant' || order === 'station')) return '流浪中无法建设母星设施'
  if (order === 'probe' || order === 'signal') {
    if (!g.stars[target] || !target) return '请选择太阳系以外的目标'
    const reason = portBlock(g, target, port)
    if (reason) return reason
    if (sameTask(g.queue, order, target)) return '前次任务仍在途中'
    if (g.world.colonies.includes(target)) return '己方殖民地，请直接管理'
  }
  if (order === 'silence' && g.world.beacon) return '灯塔正在广播'
  if (order === 'silence' && h.silent) return '已保持静默'
  if (
    (order === 'station' && h.stations >= 6) ||
    (order === 'plant' && h.plants >= 6) ||
    (order === 'research' && h.tech >= 10)
  )
    return '已达上限'
  const [e, m, s] = costs[order]
  if (e > h.energy || m > h.matter || s > h.science) return '可用资源不足'
}

export function issue(game: Game, order: Order, target = 0, port: Port = null) {
  if (blocked(game, order, target, port)) return game
  const base = order === 'probe' || order === 'signal' ? baseFor(game, target, port) : 0
  const g = copyGame(game),
    h = g.human
  const [e, m, s] = costs[order]
  h.energy -= e
  h.matter -= m
  h.science -= s
  h.used.push(order)
  switch (order) {
    case 'plant':
      h.plants++
      h.exposure += 5
      log(g, '能源设施上线，每回合新增 14 能源、2 物质。', 'good')
      break
    case 'station':
      h.stations++
      h.exposure += 4
      log(g, '观测阵列扩展至 ' + viewRadius(g) + ' 光年，开始接收历史光谱。', 'good')
      break
    case 'research': {
      const leap = random(g) < 0.17
      h.tech = Math.min(10, h.tech + (leap ? 2 : 1))
      log(
        g,
        (leap ? '理论突破！' : '科研项目完成，') + '科技升至 ' + h.tech + ' 级，防御与推进技术同步提升。',
        'good',
      )
      break
    }
    case 'silence':
      h.silent = true
      h.exposure -= 16
      log(
        g,
        g.world.full
          ? '无线电已静默。工业余热仍可被侦测，隐匿科技可降低风险。'
          : '关闭主动广播。已发射的信号将继续传播。',
      )
      break
    case 'probe': {
      h.exposure += 10
      const due = launch(g, 'probe', base, target, h.tech, probeSpeed(g), 0, undefined, base)
      log(
        g,
        g.stars[base].name + '的探测器飞往' + g.stars[target].name + '，预计 ' + due + ' 年抵达。',
        'info',
        target,
      )
      break
    }
    case 'signal': {
      h.silent = false
      h.exposure += 24
      const due = launch(g, 'signal', base, target, h.tech, 1, clamp(h.exposure), undefined, base)
      log(
        g,
        g.stars[base].name + '已向' + g.stars[target].name + '发信，预计 ' + due + ' 年抵达。',
        'info',
        target,
      )
      break
    }
  }
  h.exposure = clamp(h.exposure)
  if (order === 'signal') broadcast(g, base)
  if (order === 'signal' || order === 'probe') emit(g, [target], base)
  return g
}
export function decide(g: Game, choice: 'signal' | 'probe' | 'ignore') {
  if (!g.first) return g
  const next = choice === 'ignore' ? structuredClone(g) : issue(g, choice, 1)
  if (next === g) return g
  next.first = false
  if (choice === 'ignore') log(next, '天苑四信号已归档，可随时重新选择该星系。', 'info', 1)
  return next
}

// AI receives a historical report only. No current human attributes enter its policy.
function receive(g: Game, p: Packet) {
  const c = g.aliens.find((a) => a.alive && (a.id === p.to || a.outposts.includes(p.to)))
  if (p.kind === 'politics') return receivePolitics(g, p, c)
  if (g.world.nomad && !p.port && (p.kind === 'strike' || p.kind === 'warn')) return
  if (g.world.full && receiveSearch(g, p, c)) return
  if (g.world.full && receiveLife(g, p, c)) return
  if (p.kind === 'envoy' || p.kind === 'dispatch') {
    receiveEnvoy(g, p, c)
    return
  }
  if (p.kind === 'broadcast') {
    launch(g, 'raidAlert', p.to, p.from, 0, 1, 2)
    return
  }
  if (p.kind === 'raidAlert') {
    warnRaid(g, p.from, p.to, p.threat === 1 ? 'blue' : 'red', p.sent)
    return
  }
  if (p.kind === 'contract') {
    launch(g, 'courier', p.to, p.port ?? 0, c?.tech ?? 0, 1, 0, undefined, p.port ?? 0)
    return
  }
  if (g.world.full && arrive(g, p, c)) return
  const port = p.port ?? 0
  if (p.to !== port) {
    if (p.kind === 'probe') launch(g, 'scan', p.to, port, c?.tech ?? 0, 1, 0, undefined, port)
    if (!c) return
    if (c.id !== p.to) {
      // A relay cannot report directly to its distant capital without light travel.
      if (p.kind === 'signal') launch(g, 'reply', p.to, port, c.tech, 1, 0, undefined, port)
      return
    }
    const old = c.intel[p.from]
    if (old && old.year > p.sent) return
    c.intel[p.from] = { year: p.sent, tech: p.tech, origin: '信号', human: true }
    if (c.cooldown > g.year) return
    const result = reaction(c, p, g.year)
    g.world.history.push({
      year: g.year,
      level: 'info',
      text:
        g.stars[c.id].name +
        '收到人类的历史信号，选择' +
        { strike: '出击', reply: '回应', silence: '沉默' }[result] +
        '。',
    })
    if (result === 'strike') {
      launch(g, 'warn', c.id, port, c.tech, 1, 0, undefined, port)
      launch(g, 'strike', c.id, port, c.tech, 0.56, 0, undefined, port)
      c.cooldown = g.year + 65
    } else if (result === 'reply') {
      launch(g, 'reply', c.id, port, c.tech, 1, 0, c.trait, port)
      c.cooldown = g.year + 20
    }
    return
  }
  const h = g.human,
    star = g.stars[p.from],
    old = g.known[p.from]
  if (p.kind === 'strike') {
    g.stats.firstAttack ??= g.year
    const index = g.world.warnings.findIndex(
      (w) => w.from === p.from && w.due === g.year && (w.target ?? 0) === port,
    )
    const plan = index < 0 ? undefined : g.world.warnings.splice(index, 1)[0].plan
    const damage = attackLoss(g, p.tech, plan)
    h.stability = clamp(h.stability - damage)
    if (plan !== 'evacuate') h.population = Math.max(0, h.population - Math.ceil(damage / 3))
    log(
      g,
      star.name +
        '的打击抵达' +
        g.stars[port].name +
        '，稳定度下降 ' +
        damage +
        '。' +
        (plan === 'evacuate' ? '疏散完毕，人口无损。' : plan === 'intercept' ? '拦截阵列已启用。' : '') +
        (plan === 'intercept' ? '' : damagePort(g, port)),
      'alert',
      p.from,
    )
    return
  }
  const origin =
    p.kind === 'courier'
      ? '商报'
      : p.kind === 'scan'
        ? '探测'
        : p.kind === 'reply'
          ? '回应'
          : p.kind === 'warn'
            ? '警告'
            : '观测'
  if (
    p.kind === 'reply' &&
    (g.stats.confirmed.some((c) => c.id === p.from) || (old?.tech === 0 && old.year >= p.sent))
  )
    return
  const surveyed = p.kind === 'courier' || p.kind === 'scan' || p.kind === 'observe'
  const richness = surveyed ? star.richness : old?.richness
  g.known[p.from] =
    old && old.year > p.sent ? { ...old, richness } : { year: p.sent, tech: p.tech, origin, richness }
  if (
    surveyed &&
    !p.tech &&
    (!old || p.sent >= old.year) &&
    (g.contacts.includes(p.from) || g.world.allies.includes(p.from))
  )
    retire(g, p.from)
  if (p.kind === 'courier') {
    log(g, star.name + '商队情报已送达，资源与文明读数已更新。', 'good', p.from)
    return
  }
  if (p.kind === 'reply') {
    g.world.achievements.contact = true
    if (!g.contacts.includes(p.from)) g.contacts.push(p.from)
    // A relay can confirm receipt, but only a signed reply identifies a leader.
    if (p.signature) g.delegates[p.from] = { trait: p.signature, sent: p.sent }
    else delete g.delegates[p.from]
    h.science += 40
    h.stability = clamp(h.stability + 8)
    log(g, star.name + '确认收到我们的信号。双向接触，科研点 +40，稳定度 +8。', 'good', p.from)
  } else if (p.kind === 'scan') {
    let reward = Math.ceil(star.richness / 2)
    let note = ''
    g.world.domain.lastScan = g.year
    if (!g.world.scans.includes(p.from)) {
      const { deep, grant } = surveyBonus(distance(star, g.stars[0]), g.world.scans.length)
      g.world.scans.push(p.from)
      reward += deep
      if (deep) note = '含远距测绘 +' + deep + '。'
      if (grant) {
        h.matter += grant.matter
        h.science += grant.science
        note += '完成 ' + grant.count + ' 处测绘，另获' + grant.label + '。'
      }
    }
    h.science += reward
    log(g, star.name + '探测数据传回，科研点 +' + reward + '。' + note, 'good', p.from)
  } else if (p.kind === 'warn') {
    const eta = p.sent + transit(distance(star, g.stars[port]), 0.56)
    g.world.achievements.window = true
    g.world.warnings.push({ from: p.from, due: eta, tech: p.tech, ...(port ? { target: port } : {}) })
    log(
      g,
      star.name +
        '方向发现来袭舰队！' +
        (port ? '目标为' + g.stars[port].name + '。' : '') +
        '预计 ' +
        eta +
        ' 年抵达，可在防线部署预案。',
      'alert',
      p.from,
    )
  } else if (!old?.tech && p.tech) log(g, star.name + '出现疑似人造光谱。', 'alert', p.from)
}

function economy(g: Game) {
  const h = g.human,
    income = production(h, g.world)
  h.energy += income.energy
  h.matter += income.matter
  h.science += income.science
  if (h.energy < 0) {
    h.energy = 0
    h.stability = clamp(h.stability - 20)
    log(g, '能源短缺，生命维持系统停摆，稳定度 −20。', 'alert')
  } else {
    h.population += h.stability >= 70 ? 2 : 1
    h.stability = clamp(h.stability + Number(adapted(g.world, 'earth')) + (has(g.world, 'garden') ? 3 : 1))
  }
  if (g.world.beacon) h.exposure = 100
  if (!h.silent && h.exposure >= 25) emit(g, [])
  h.exposure = g.world.beacon
    ? 100
    : clamp(h.exposure - ((h.silent ? 12 : 5) + 2 * g.world.levels[4] + (has(g.world, 'veil') ? 8 : 0)))
  h.used = []
  g.known[0] = { ...g.known[0]!, tech: h.tech, year: g.year }
  for (const s of g.stars) {
    if (s.id && distance(s, g.stars[0]) <= viewRadius(g)) {
      launch(
        g,
        'observe',
        s.id,
        0,
        g.aliens.find((c) => c.alive && (c.id === s.id || c.outposts.includes(s.id)))?.tech ?? 0,
      )
    }
  }
  for (const c of g.aliens) {
    if (!c.alive) continue
    if (!g.world.full && random(g) < 0.24 + c.outposts.length * 0.026) {
      c.tech += random(g) < 0.12 ? 2 : 1
      g.world.history.push({
        year: g.year,
        level: 'info',
        text: g.stars[c.id].name + '的科技达到 ' + c.tech + ' 级。',
      })
    }
    if (c.trait === '贸易者' && random(g) < 0.12) launch(g, 'observe', c.id, 0, c.tech)
  }
}

export function advance(game: Game) {
  if (game.ending || game.first) return game
  const g = copyGame(game)
  const end = g.resumeYear ?? g.year + 10
  if (!g.resumeYear) {
    radiate(g)
    economy(g)
  }
  delete g.resumeYear
  const previous = game.log.length
  while (g.year < end) {
    g.year++
    const due = g.queue.filter((p) => p.due === g.year)
    g.queue = g.queue.filter((p) => p.due !== g.year)
    for (const p of due) receive(g, p)
    if (g.world.intruders.length) finishSearch(g)
    tickWar(g)
    confirmConstruction(g)
    settleSites(g)
    if (g.world.full) {
      tickSenate(g)
      tickFilter(g)
    }
    if (
      g.year < end &&
      due.some(
        (p) =>
          p.kind === 'warn' &&
          g.world.warnings.some(
            (w) =>
              w.from === p.from &&
              (w.target ?? 0) === (p.port ?? 0) &&
              w.due > g.year &&
              w.due <= end &&
              !w.plan,
          ),
      )
    ) {
      g.resumeYear = end
      g.known[0]!.year = g.year
      g.decisions.current = null
      return g
    }
  }
  g.known[0]!.year = g.year
  if (g.world.relics.length && g.world.relics.length < 4 && !hasSite(game) && hasSite(g))
    log(g, '新的遗迹光谱已送达。点击「遗迹」继续复原。', 'good')
  if (g.world.full && nextTide(g.year) - g.year <= 20) g.world.achievements.window = true
  const sequel = settleDecision(g)
  evolve(g)
  if (g.human.stability && g.human.population) progressAscent(g)
  finish(g)
  g.frames.push(frame(g))
  if (!g.ending && g.world.full && nextTide(g.year) - g.year === 10 && !g.world.tidePlan)
    log(g, '辐射潮还有 10 年抵达，可在防线部署本次预案。', 'alert')
  if (!g.ending) stepDecisions(g, sequel)
  if (previous === g.log.length)
    log(g, '完成十年观测，' + (g.human.silent ? '无线电静默中。' : '未收到新的异常信号。'))
  return g
}

// Advance only on the same ten-year boundaries the player can reach manually.
export function untilEvent(game: Game) {
  if (game.ending || game.first || game.decisions.current !== null) return game
  let g = game
  for (let t = 0; t < 5; t++) {
    const previous = g
    g = advance(previous)
    const updates = g.log.slice(0, g.log.length - previous.log.length)
    const arrived = previous.queue.some((p) => outbound(p) && p.due <= g.year)
    if (
      g.ending ||
      g.resumeYear ||
      arrived ||
      updates.some((e) => e.level !== 'info' || e.target !== undefined)
    )
      break
  }
  return g
}

// Never pass the private event queue or other civilizations to the renderer.
export function visible(g: Game) {
  const { human, year, log, contacts, ending, first, seed, known } = g
  const stars = g.stars.map(({ id, x, y, name, type }) => ({ id, x, y, name, type, report: known[id] }))
  const routes = g.queue
    .filter((p) => outbound(p) || p.kind === 'scan' || p.kind === 'courier' || !!p.task)
    .map((p) => ({
      kind: p.task ? ('receipt' as const) : p.kind,
      from: p.port ?? 0,
      to: outbound(p) ? p.to : p.from,
      due: p.due,
      sent: p.sent,
      ...(p.task ? { task: p.task } : {}),
    }))
  const { history, ...world } = g.world
  if (world.nomad) world.intruders = world.intruders.filter((s) => s.id !== 0)
  const replay = ending
    ? {
        history,
        frames: [...g.frames.filter((f) => f.year !== g.year), frame(g)],
        stats: g.stats,
        truth: g.aliens.map(({ id, trait, alive, tech, outposts, life }) => ({
          id,
          trait,
          alive,
          tech,
          outposts,
          life,
        })),
      }
    : null
  return {
    world,
    resumeYear: g.resumeYear,
    replay,
    war: publicWar(g),
    decisions: { current: g.decisions.current, followup: g.decisions.followup },
    stars,
    human,
    year,
    log,
    contacts,
    delegates: g.delegates,
    ending,
    first,
    seed,
    routes,
    radius: viewRadius(g),
    speed: probeSpeed(g),
  }
}
export type PublicGame = ReturnType<typeof visible>
