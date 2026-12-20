import { restriction, closure, embargoStart } from './engine/conflict'
import { maskCost, maskExposure } from './engine/hunt'
import type { PublicGame } from './engine/simulation'
import { banners, market, raidLoss, type Side, type Front, type Raid } from './engine/war'
import { attackLoss, outlook, plans, tideLoss } from './engine/defense'
import { incidents } from './engine/decisions'
import { colonyName, colonyOutput, facilities } from './engine/colony'
import { districts } from './engine/domain'
import { returning, routeName } from './navigation'

export const lenses = { all: '综合', war: '战况', industry: '建设', news: '通讯', flight: '航行' }
export type Lens = keyof typeof lenses
export const colors = {
  assembly: '#d8b0ff',
  recon: '#ff9b67',
  raid: '#ff725f',
  strike: '#ff725f',
  tide: '#f4a372',
  battle: '#ffa883',
  event: '#ffd783',
  follow: '#edc17f',
  home: '#60deff',
  colony: '#68edc4',
  mine: '#edbc68',
  site: '#94d4ff',
  signal: '#baabff',
  trader: '#ffd47a',
  flight: '#72e9fd',
}
export type Spot = {
  key: string
  kind: keyof typeof colors
  lens: Exclude<Lens, 'all'>
  id: number
  source?: number
  title: string
  caption: string
  detail: string
  priority: number
  due?: number
  urgent?: boolean
  secured?: boolean
  front?: Front
  raid?: Raid
}
export function force(f: Front, side: Side) {
  return f[side] + f.sorties.filter((s) => s.side === side).reduce((sum, s) => sum + s.power, 0)
}
export const strikeKey = (from: number, to: number, due: number) => 'strike-' + [from, to, due].join('-')
export const battleKey = (f: Front) => 'battle-' + f.clash + '-' + f.id
export const tint = (s: Spot) =>
  s.secured
    ? colors.colony
    : s.front?.winner
      ? s.front.winner === 'blue'
        ? '#68dbff'
        : '#ff8e79'
      : s.urgent
        ? '#ff816e'
        : colors[s.kind]
export const remaining = (g: PublicGame, s: Spot) =>
  s.due === undefined ? '' : Math.max(0, s.due - g.year) + ' 年'

// All markers use delivered observations, public manoeuvres and our own orders.
export function situations(g: PublicGame) {
  const { world: w, war, year, decisions, stars } = g
  const markers: Spot[] = []
  const name = (id: number) => stars[id].name
  const port = (id: number) => (id ? colonyName(g, id) : name(0))
  for (const a of w.era.appeals)
    if (!a.outcome)
      markers.push({
        key: 'appeal-' + a.id,
        kind: 'assembly',
        lens: 'news',
        id: a.from,
        title: name(a.from),
        caption: a.pending ? '等待回音' : '难民求救',
        priority: a.pending ? 6 : 1,
        due: a.until,
        urgent: !a.pending,
        detail:
          a.sent +
          ' 年发出 · 声称遭到 ' +
          name(a.rival) +
          ' 追击。' +
          (a.proof === 'trap' ? '船籍存疑。' : a.proof ? '船籍吻合。' : '尚未核验。'),
      })
  const c = w.era.crisis
  if (c && c.loss === undefined)
    markers.push({
      key: 'filter',
      kind: 'assembly',
      lens: 'news',
      id: 0,
      title: '大过滤器',
      caption: '工程 ' + c.phase + '/3',
      priority: 1,
      due: c.due,
      urgent: c.phase < 3,
      detail: '织网者的清洗波正在接近，请前往议会决策。',
    })
  if (w.era.ascent)
    markers.push({
      key: 'ascent',
      kind: 'assembly',
      lens: 'industry',
      id: 0,
      title: '科技飞升',
      caption: '同步 ' + w.era.ascent.steps + '/10',
      priority: 2,
      urgent: w.era.ascent.stalled,
      detail: '恒星异常持续暴露坐标，每期需支付 112 能源、52 物质、54 科研。',
    })
  for (const s of w.intruders) {
    const cost = maskCost(w.levels[4])
    markers.push({
      key: 'recon-' + s.id + '-' + s.due,
      kind: 'recon',
      lens: 'war',
      id: s.id,
      title: port(s.id),
      caption: s.masked ? '已干扰' : '未知侦察器',
      priority: s.masked ? 7 : 0,
      due: s.due,
      urgent: !s.masked,
      secured: s.masked,
      detail: s.masked
        ? '侦察器只能收到噪声。'
        : '工业数据将于 ' +
          s.due +
          ' 年回传。干扰消耗 ' +
          cost.energy +
          ' 能源、' +
          cost.science +
          ' 科研，暴露度 +' +
          maskExposure +
          '。其他文明可能截获脉冲。',
    })
  }
  for (const r of war.raids) {
    markers.push({
      key: 'raid-' + r.id,
      kind: 'raid',
      lens: 'war',
      id: r.to,
      source: r.from,
      raid: r,
      title: port(r.to),
      caption: r.guarded ? '已护航' : '袭港预警',
      due: r.due,
      urgent: !r.guarded,
      secured: r.guarded,
      priority: r.guarded ? 7 : 0,
      detail:
        banners[r.faction] +
        '从' +
        name(r.from) +
        '出发，' +
        r.due +
        ' 年抵达。' +
        (r.guarded ? '护航舰队已部署。' : '失守将损失 8 稳定度和至多 ' + raidLoss(g) + ' 物质。'),
    })
  }
  for (const wave of outlook(g)) {
    const { from, due, plan } = wave,
      id = wave.target ?? 0,
      tide = from === 0
    const urgent = !plan && (!tide || due - year <= 20)
    const loss = tide ? tideLoss(w, 0, plan) + ' 至 ' + tideLoss(w, 11, plan) : attackLoss(g, wave.tech, plan)
    markers.push({
      key: tide ? 'tide-' + due : strikeKey(from, id, due),
      kind: tide ? 'tide' : 'strike',
      lens: 'war',
      id,
      source: from || undefined,
      title: tide ? w.domain.forecast.kind : port(id),
      caption: plan ? plans[plan].title : tide ? (urgent ? '可部署' : '潮汐预报') : '舰队来袭',
      due,
      urgent,
      secured: !!plan,
      priority: urgent ? 1 : plan ? 9 : tide ? 11 : 6,
      detail:
        (tide ? '辐射潮' : name(from) + ' → ' + port(id)) +
        '将于 ' +
        due +
        ' 年抵达，预计稳定度损失 ' +
        loss +
        '。' +
        (plan
          ? '已部署' + plans[plan].title + '。'
          : tide && due - year > 20
            ? due - 20 + ' 年可部署防护。'
            : '可在防线比较预案。'),
    })
  }
  for (const f of war.fronts) {
    const waiting = year >= f.clash
    const title = name(f.id)
    const caption = f.winner ? banners[f.winner] + '胜' : waiting ? '战报在途' : '会战准备'
    const sent = f.sorties.length
    const detail =
      f.result ??
      (waiting
        ? '交战窗口已关闭。战报正传向' + port(f.relay) + '，预计 ' + f.news + ' 年送达。'
        : f.clash +
          ' 年交战，' +
          f.news +
          ' 年收到战报。' +
          (sent ? '已派出 ' + sent + ' 支舰队。' : '可派观测舰或加入一方。') +
          '双方战力各有 0 至 4 点浮动。')
    markers.push({
      key: battleKey(f),
      id: f.id,
      kind: 'battle',
      lens: 'war',
      front: f,
      title,
      caption,
      detail:
        detail +
        (w.blockades[f.id]
          ? restriction(w, f.id) + '，矿场停产，殖民地减产一半。'
          : !f.winner
            ? '预计 ' + embargoStart(f) + ' 年封港，增援成功可提前解封。'
            : ''),
      due: f.winner ? undefined : waiting ? f.news : f.clash,
      priority: f.winner ? 10 : waiting ? 6 : 3,
    })
  }
  if (decisions.current !== null) {
    const event = incidents[decisions.current]
    markers.push({
      key: 'event-' + year,
      kind: 'event',
      lens: 'news',
      id: 0,
      title: event.title,
      caption: '本回合提案',
      priority: 2,
      detail: '推进将放弃。' + event.body,
    })
  }
  if (decisions.followup) {
    const { id, due, choice } = decisions.followup,
      event = incidents[id]
    markers.push({
      key: 'follow-' + due,
      kind: 'follow',
      lens: 'news',
      id: 0,
      title: event.title,
      caption: '等待结果',
      due,
      priority: 9,
      detail: '已选择「' + event.choices[choice].title + '」，预计 ' + due + ' 年获知后续结果。',
    })
  }
  if (w.full) {
    const { trader, prices, next } = market(g)
    markers.push({
      key: 'trader-' + next,
      kind: 'trader',
      lens: 'news',
      id: 0,
      title: trader,
      caption: '商队停靠',
      due: next,
      priority: 8,
      detail:
        next +
        ' 年换班。' +
        (war.stock.includes('fuel') ? '燃料舱已兑换。' : '30 物质换 ' + prices.fuel[0] + ' 能源。') +
        (war.stock.includes('ore') ? '合金已兑换。' : '35 能源换 ' + prices.ore[1] + ' 物质。') +
        '可委托侦察或出售报告。',
    })
  }
  for (const id of [0, ...w.colonies]) {
    const sites = w.domain.sites.filter((s) => s.id === id)
    const jobs = [
      ...sites.filter((s) => !s.ready).map((s) => ({ due: s.due, name: districts[s.kind].name })),
      ...(w.settlements[id]?.work ?? []).map((s) => ({ due: s.due, name: facilities[s.kind].name })),
    ].sort((a, b) => a.due - b.due)
    const income = id ? colonyOutput(w, id) : null
    const job = jobs[0],
      ready = sites.filter((s) => s.ready)
    const title = id ? port(id) : w.nomad ? '母星遗址' : name(0)
    const economy = income
      ? '殖民地产出 · 能源 +' +
        income.energy +
        '　物质 +' +
        income.matter +
        '　科研 +' +
        income.science +
        '。'
      : '人口 ' + g.human.population + ' 亿，稳定度 ' + g.human.stability + '%。'
    const project = job
      ? jobs.length + ' 项建设中。' + job.name + '预计 ' + job.due + ' 年收到回执。'
      : ready.length
        ? '已建成 ' + ready.length + ' 项行星设施。'
        : ''
    markers.push({
      key: 'port-' + id,
      kind: id ? 'colony' : 'home',
      lens: 'industry',
      id,
      title,
      priority: w.blockades[id] ? 2 : job ? 4 : id ? 5 : 12,
      caption: w.blockades[id] ? '封港减产' : job ? '建设中' : id ? '殖民港' : w.nomad ? '流浪中' : '母星',
      due: closure(w, id) || job?.due,
      detail: economy + (w.blockades[id] ? restriction(w, id) + '，建设暂停，港口关闭。' : project),
    })
  }
  for (const s of stars) {
    const { id, report: r } = s
    if (!id || w.colonies.includes(id) || !r) continue
    if (r.tech || g.contacts.includes(id)) {
      const read = w.domain.dispatches[id]
      const relation = w.allies.includes(id) ? '盟友' : g.contacts.includes(id) ? '双向接触' : '信号源'
      markers.push({
        key: 'signal-' + id,
        id,
        kind: 'signal',
        lens: 'news',
        title: s.name,
        caption: relation,
        priority: 7,
        detail:
          r.year +
          ' 年的' +
          r.origin +
          '记录 · 科技 ' +
          r.tech +
          ' 级。' +
          (read ? read.sent + ' 年特使报告 · 信任 ' + read.trust + '，仇恨 ' + read.hate + '。' : '') +
          (w.domain.awaiting.includes(id) ? '正在等待特使回报。' : ''),
      })
    } else if (w.full) {
      const mine = w.mines.includes(id)
      markers.push({
        key: 'site-' + id,
        id,
        kind: mine ? 'mine' : 'site',
        lens: 'industry',
        title: s.name,
        caption: w.blockades[id]
          ? mine
            ? '矿场停产'
            : '封锁中'
          : mine
            ? '矿场 +6'
            : r.richness === undefined
              ? '无人报告'
              : '丰度 ' + r.richness + '%',
        priority: w.blockades[id] ? 2 : mine ? 8 : 13,
        detail: w.blockades[id]
          ? restriction(w, id) + '，采矿和殖民暂停。'
          : r.year +
            ' 年的' +
            r.origin +
            '未发现文明。' +
            (mine ? '矿场每回合增加 6 物质。' : '可前往开发面板规划采矿。') +
            (w.levels[5] ? '可规划殖民。' : '研究太空城后可规划殖民。'),
      })
    }
  }
  g.routes.forEach((r) => {
    const back = returning(r)
    markers.push({
      key: 'flight-' + [r.sent, r.due, r.kind, r.from, r.to, r.task].join('-'),
      id: r.to,
      source: r.from,
      kind: 'flight',
      lens: 'flight',
      title: name(r.to),
      caption: routeName(r),
      due: r.due,
      priority: 9,
      detail:
        (back ? name(r.to) + ' → ' + port(r.from) : port(r.from) + ' → ' + name(r.to)) +
        '。' +
        r.sent +
        ' 年出发，' +
        r.due +
        ' 年' +
        (back ? '回传。' : '抵达。'),
    })
  })
  return markers.sort((a, b) => a.priority - b.priority || (a.due ?? Infinity) - (b.due ?? Infinity))
}
