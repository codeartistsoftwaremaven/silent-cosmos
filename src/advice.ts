import { maskCost, maskExposure } from './engine/hunt'
import { domainAvailable } from './engine/domain'
import { warAvailable, canDefend, raidCost, raidLoss, banners } from './engine/war'
import { baseFor } from './engine/ports'
import { facilityTypes, construction } from './engine/colony'
import { opinions, type Adviser } from './advisers'
import { branches, missions, projects, researchCost, type Project } from './engine/campaign'
import { incidents, insufficient } from './engine/decisions'
import { outlook, planBlock, plans, type Plan } from './engine/defense'
import { distance } from './engine/galaxy'
import { beaconBlock, eligible, relicBlock } from './engine/relics'
import { costs, orders, type PublicGame, type Order } from './engine/simulation'
import { guide, type Check, type Goal, type Step } from './guide'

type Proposal = {
  kind: 'decision'
  event: number
  choice: number
  by: Adviser
  title: string
  reason: string
}
export type Advice =
  | Exclude<Step, { kind: 'wait' }>
  | {
      kind: 'mask'
      id: number
      due: number
      title: string
      by: Adviser
      reason: string
      cost: readonly number[]
    }
  | Proposal
  | { kind: 'escort'; raid: string; title: string; by: Adviser; reason: string; cost: readonly number[] }

export function adviceId(a: Advice) {
  switch (a.kind) {
    case 'mask':
      return 'mask-' + a.id + '-' + a.due
    case 'escort':
      return 'escort-' + a.raid
    case 'decision':
      return 'decision-' + a.event + '-' + a.choice
    case 'deploy':
      return (
        'defense-' +
        a.deployment.from +
        '-' +
        (a.deployment.target ?? 0) +
        '-' +
        a.deployment.due +
        '-' +
        a.deployment.plan
      )
    case 'study':
      return 'study-' + a.index
    case 'open':
      return a.id + '-' + a.title
    default:
      return a.id + '-' + (a.target ?? 0)
  }
}
const manual = (g: PublicGame) => g.world.full && g.world.decode < 3
function proposals(g: PublicGame): Proposal[] {
  const event = g.decisions.current
  if (event === null) return []
  const item = incidents[event]
  return opinions[item.title].flatMap(([by, choice, reason]) => {
    const option = item.choices[choice]
    if (insufficient(g.human, option)) return []
    return [{ kind: 'decision' as const, event, choice, by, title: option.title, reason }]
  })
}

// An empty short-list is not evidence that all legal moves are too expensive.
export function resourceShortage(g: PublicGame, can: Check) {
  const h = g.human,
    w = g.world
  if (g.first || g.ending || manual(g) || warAvailable(g) || domainAvailable(g)) return false
  const current = g.decisions.current
  if (current !== null && incidents[current].choices.some((c) => !insufficient(h, c))) return false
  let unaffordable = false
  const available = (reason: string | undefined) => {
    if (reason === '可用资源不足' || reason === '能源不足' || reason === '储备不足') unaffordable = true
    return !reason
  }
  const possible = (key: Order | Project) => {
    if (key === 'probe' || key === 'signal' || missions.includes(key as Project))
      return g.stars.some((s) => s.id !== 0 && available(can(key, s.id)))
    return available(can(key))
  }
  if ((Object.keys(orders) as Order[]).some(possible)) return false
  if (w.full) {
    if (w.colonies.some((id) => facilityTypes.some((k) => available(construction(g, id, k).reason))))
      return false
    for (const n of w.levels) {
      if (n >= 3) continue
      if (h.energy >= 20 && h.science >= researchCost(h.tech, n)) return false
      unaffordable = true
    }
    if ((Object.keys(projects) as Project[]).some(possible) || available(beaconBlock(g))) return false
  }
  if (
    g.stars.some((s) => eligible(w, s.id, distance(s, g.stars[0]), s.report?.richness)) &&
    available(relicBlock(g, false))
  )
    return false
  for (const wave of outlook(g)) {
    if ((Object.keys(plans) as Plan[]).some((p) => available(planBlock(g, wave, p)))) return false
  }
  return unaffordable
}

// Offer a small set of alternatives, never treating an unrevealed star as empty.
export function adviceForTurn(g: PublicGame, goal: Goal, can: Check): Advice[] {
  if (g.first || g.ending) return []
  const list: Advice[] = g.war.raids
    .filter((r) => canDefend(g, r))
    .sort((a, b) => a.due - b.due)
    .map((r) => ({
      kind: 'escort',
      raid: r.id,
      by: 'zhao',
      title: '护航' + (g.world.settlements[r.to]?.name ?? g.stars[r.to].name),
      reason:
        banners[r.faction] +
        '从' +
        g.stars[r.from].name +
        '来袭，预计 ' +
        r.due +
        ' 年抵达。部署护航可避免损失 8 稳定度和至多 ' +
        raidLoss(g) +
        ' 物质。',
      cost: [raidCost.energy, raidCost.matter, 0],
    }))
  const mask = maskCost(g.world.levels[4])
  for (const s of g.world.intruders)
    if (!s.masked && g.human.energy >= mask.energy && g.human.science >= mask.science)
      list.push({
        kind: 'mask',
        id: s.id,
        due: s.due,
        by: 'zhao',
        title: '干扰' + g.stars[s.id].name + '的侦察器',
        reason:
          '对方将在 ' +
          s.due +
          ' 年回传工业数据。干扰会阻断这次追踪，暴露度 +' +
          maskExposure +
          '。即使保持静默，其他文明也可能截获这次脉冲。',
        cost: [mask.energy, 0, mask.science],
      })
  list.push(...proposals(g))
  const h = g.human,
    w = g.world
  const normal: Advice[] = []
  const add = (step: Advice) => {
    if (!normal.some((a) => adviceId(a) === adviceId(step))) normal.push(step)
  }
  const lead = guide(g, goal, can)
  if (lead.kind !== 'wait') add(lead)
  if (lead.kind === 'wait' && (w.nomad || goal !== 'survive')) return list
  if (lead.kind === 'deploy' && lead.deployment.from) {
    const wave = w.warnings.find(
      (v) =>
        v.from === lead.deployment.from &&
        v.due === lead.deployment.due &&
        (v.target ?? 0) === (lead.deployment.target ?? 0),
    )
    if (wave)
      for (const [plan, by] of [
        ['intercept', 'lin'],
        ['corridor', 'amara'],
        ['decoy', 'farid'],
      ] as const) {
        if (planBlock(g, wave, plan)) continue
        const p = plans[plan]
        add({
          ...lead,
          by,
          title: p.title,
          reason: wave.due + ' 年来袭 · ' + g.stars[wave.target ?? 0].name + '。' + p.detail,
          cost: [p.energy, p.matter],
          deployment: { ...lead.deployment, plan },
        })
      }
  }
  if (lead.kind === 'deploy' || (lead.kind === 'project' && lead.id === 'ascend')) return list.concat(normal)
  if (!w.nomad) {
    if (!h.plants && !can('plant'))
      add({
        kind: 'order',
        id: 'plant',
        title: orders.plant,
        by: 'lin',
        reason: '每回合增加 14 能源和 2 物质。设施运转会使暴露度增加 5 点。',
        cost: costs.plant,
      })
    if (!h.stations && !can('station'))
      add({
        kind: 'order',
        id: 'station',
        title: orders.station,
        by: 'farid',
        reason: '多看清 14 光年内的星系，每回合科研 +4、能源 −5。暴露度 +4。',
        cost: costs.station,
      })
  }
  const partner = g.contacts.find((id) => !w.traded.includes(id) && !can('trade', id))
  if (w.full && partner !== undefined && !h.silent && h.exposure < 30)
    add({
      kind: 'project',
      id: 'trade',
      target: partner,
      by: 'amara',
      title: '与' + g.stars[partner].name + '交换技术',
      cost: projects.trade.slice(1, 4) as number[],
      reason: '回执送达后可获得 90 科研点，也能为结盟做准备。暴露度 +15。',
    })
  if (manual(g))
    add({
      kind: 'open',
      id: 'tune',
      title: '调谐第 ' + (w.decode + 1) + ' 段脉冲',
      by: 'farid',
      reason: '让两条波形重合，读出天苑四的信号。手动调谐不消耗能源和科研点。',
      cost: [],
    })
  const branch = w.levels.findIndex((n) => n < 3 && h.energy >= 20 && h.science >= researchCost(h.tech, n))
  if (w.full && branch >= 0 && !normal.some((a) => a.kind === 'study')) {
    const n = w.levels[branch]
    add({
      kind: 'study',
      index: branch,
      by: 'lin',
      title: '研究' + branches[branch][n + 1],
      cost: [20, 0, researchCost(h.tech, n)],
      reason: branches[branch][0] + ' · ' + branches[branch][4] + '。',
    })
  }
  if (!can('research'))
    add({
      kind: 'order',
      id: 'research',
      title: orders.research,
      by: 'lin',
      cost: costs.research,
      reason: '提升探测器航速与母星防御，还有机会发生科技跃迁。',
    })
  if (h.exposure > 0 && !can('silence'))
    add({
      kind: 'order',
      id: 'silence',
      title: orders.silence,
      by: 'farid',
      cost: costs.silence,
      reason: '关闭主动广播，暴露度降低 ' + Math.min(16, h.exposure) + ' 点。已发出的信号仍会传播。',
    })
  if (h.exposure < 30 && !g.routes.some((r) => ['scan', 'scout', 'probe'].includes(r.kind))) {
    const star = g.stars
      .filter((s) => s.id && !s.report && !can('probe', s.id))
      .sort((a, b) => distance(a, g.stars[baseFor(g, a.id)]) - distance(b, g.stars[baseFor(g, b.id)]))[0]
    if (star)
      add({
        kind: 'order',
        id: 'probe',
        target: star.id,
        title: '探测' + star.name,
        by: 'zhao',
        cost: costs.probe,
        reason:
          '从' +
          g.stars[baseFor(g, star.id)].name +
          '前往距离 ' +
          distance(star, g.stars[baseFor(g, star.id)]).toFixed(1) +
          ' 光年的未知星系，等待数据回传。暴露度 +10。',
      })
  }
  return list.concat(normal.slice(0, 3))
}
