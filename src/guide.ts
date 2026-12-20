import { branches, projects, researchCost, type Project } from './engine/campaign'
import { tideResponse, outlook, planBlock, plans, type Deployment } from './engine/defense'
import { distance } from './engine/galaxy'
import { beaconBlock, beaconCost, eligible, energyCost, relicBlock } from './engine/relics'
import { costs, orders, type Order, type PublicGame } from './engine/simulation'
import type { Adviser } from './advisers'

export type Goal = 'survive' | 'lighthouse' | 'ascend'
export type Check = (key: Order | Project, target?: number) => string | undefined
export type Step = {
  by: Adviser
  title: string
  reason: string
  cost: readonly number[]
} & (
  | { kind: 'order'; id: Order; target?: number }
  | { kind: 'project'; id: Project; target?: number }
  | { kind: 'study'; index: number }
  | { kind: 'open'; id: 'tune' | 'relic' }
  | { kind: 'deploy'; id: 'defense'; deployment: Deployment }
  | { kind: 'wait' }
)

export function objective(g: PublicGame, goal: Goal) {
  const w = g.world,
    h = g.human
  if (w.nomad) return '方舟流浪中 · 寻找无人星系重建家园'
  if (w.era.ascent)
    return '飞升阵列 ' + w.era.ascent.steps + '/10 · ' + (w.era.ascent.stalled ? '缺少储备' : '恒星异常')
  if (w.beacon) return '守住灯塔至 ' + w.beacon + ' 年'
  if (!w.full) return '守住太阳系至 2700 年'
  if (goal === 'lighthouse')
    return g.year > 2900
      ? '已错过点火期限，请切换目标'
      : '遗迹 ' + w.relics.length + '/4　解码 ' + w.decode + '/3　观测站 ' + Math.min(h.stations, 2) + '/2'
  if (goal === 'ascend')
    return (
      '科技 ' +
      w.levels.reduce((a, b) => a + b, 0) +
      '/18　' +
      (w.dyson ? '采能环就绪' : '待建采能环') +
      '　' +
      (w.colonies.length || w.traded.length ? '数据齐全' : '待取数据')
    )
  return '守住太阳系至 3000 年'
}
export function threat(g: PublicGame) {
  return outlook(g).find((w) => !w.plan && (w.from || w.due - g.year <= 20))
}
export function guide(g: PublicGame, goal: Goal, can: Check): Step {
  const h = g.human,
    w = g.world
  const wait = (reason: string): Step => ({ kind: 'wait', title: '推进 10 年', reason, by: 'lin', cost: [] })
  const order = (id: Order, reason: string, by: Adviser = 'lin', target?: number): Step => ({
    kind: 'order',
    id,
    target,
    by,
    reason,
    cost: costs[id],
    title: orders[id] + (target ? ' → ' + g.stars[target].name : ''),
  })
  const project = (id: Project, reason: string, target?: number): Step => ({
    kind: 'project',
    id,
    target,
    by: 'zhao',
    reason,
    cost: projects[id].slice(1, 4) as number[],
    title: projects[id][0] + (target ? ' → ' + g.stars[target].name : ''),
  })
  const wave = threat(g)
  if (wave) {
    const plan = wave.from ? 'evacuate' : tideResponse(w.domain.forecast.kind)
    if (!planBlock(g, wave, plan))
      return {
        kind: 'deploy',
        id: 'defense',
        deployment: { from: wave.from, due: wave.due, plan, ...(wave.target ? { target: wave.target } : {}) },
        title: plans[plan].title,
        reason:
          (wave.from ? '来袭舰队' : '辐射潮 · ' + w.domain.forecast.kind) +
          '将在 ' +
          wave.due +
          ' 年抵达' +
          (wave.target ? g.stars[wave.target].name : '') +
          '。' +
          plans[plan].detail,
        by: 'zhao',
        cost: [plans[plan].energy, plans[plan].matter],
      }
  }
  const closest = (test: (s: PublicGame['stars'][number]) => boolean) =>
    g.stars
      .filter((s) => s.id && test(s))
      .sort((a, b) => distance(g.stars[0], a) - distance(g.stars[0], b))[0]
  const scan = () => {
    if (g.routes.some((r) => ['probe', 'scan', 'scout'].includes(r.kind))) return
    const site = closest((s) => !s.report?.richness && !s.report?.tech && !can('probe', s.id))
    if (site) return order('probe', '调查最近的未知星系，等待探测报告。暴露度 +10。', 'zhao', site.id)
  }
  if (w.nomad) {
    const home = closest((s) => !can('settle', s.id))
    if (home) return project('settle', '以已收到的报告为依据，让方舟前往新家园。', home.id)
    if (!g.routes.some((r) => r.kind === 'settle') && !g.stars.some((s) => s.id && s.report?.tech === 0)) {
      const probe = scan()
      if (probe) return probe
    }
    return wait('保持方舟运转，积累重建物资，等待航行或观测结果。')
  }
  if (h.exposure >= 30 && !can('silence'))
    return order(
      'silence',
      '暴露度已达 ' + h.exposure + '%。静默可降低 16 点，已发出的信号仍会继续传播。',
      'farid',
    )
  const plant = () => order('plant', '每回合多产 14 能源和 2 物质，为后续建设提供补给。暴露度 +5。')
  const station = () => order('station', '观测范围扩大 14 光年，每回合科研 +4、能源 −5。暴露度 +4。')
  const stage = w.relics.length
  const beacon = goal === 'lighthouse' && w.full && !w.beacon && g.year <= 2900
  if (beacon) {
    if (!beaconBlock(g))
      return {
        kind: 'open',
        id: 'relic',
        title: '查看灯塔点火',
        by: 'farid',
        reason: '确认点火后，暴露度升至 100%。守住太阳系一百年。',
        cost: [beaconCost.energy, beaconCost.matter, beaconCost.science],
      }
    if (
      !relicBlock(g, false) &&
      g.stars.some((s) => eligible(w, s.id, distance(s, g.stars[0]), s.report?.richness))
    )
      return {
        kind: 'open',
        id: 'relic',
        title: '复原第 ' + (stage + 1) + ' 章光谱',
        by: 'lin',
        reason: '依次连通编号，再抵达天线。选定永久升级时才扣费。',
        cost: [energyCost(stage)],
      }
    if (stage > 0 && !w.scans.length) {
      const probe = scan()
      if (probe) return probe
    }
    if (h.stations < 2 && !can('station')) return station()
    if (w.decode < 3)
      return {
        kind: 'open',
        id: 'tune',
        title: '调谐第 ' + (w.decode + 1) + ' 段脉冲',
        by: 'farid',
        reason: '拖动滑块，让两条波形重合。点火前要还原三段信号。',
        cost: [],
      }
    if (stage === 4 && h.stations >= 2)
      return wait('保留 320 能源、240 物质和 200 科研，最迟在 2900 年点火。')
  }
  if (!h.plants && !can('plant')) return plant()
  if (!h.stations && !can('station')) return station()
  if (!w.full && !can('research'))
    return order('research', '提升探测器速度和母星防御，还有机会发生科技跃迁。')
  const ascend = w.full && goal === 'ascend' && !w.beacon
  if (ascend) {
    if (!can('ascend')) return project('ascend', '科技、采能环和星际数据齐备。需连续供给十期，坐标将暴露。')
    if (!w.colonies.length && !w.traded.length && !g.routes.some((r) => r.kind === 'colony')) {
      const site = closest((s) => s.report?.tech === 0 && !can('colony', s.id))
      if (site && !can('colony', site.id))
        return project('colony', '前往报告显示无人的星系，获取飞升所需数据。暴露度 +8。', site.id)
      if (!site) {
        const probe = scan()
        if (probe) return probe
      }
    }
    if (!can('dyson'))
      return project(
        'dyson',
        '建造飞升所需的采能环，每回合能源 +36，暴露度 +28。潮汐预案不匹配时过载，额外损失 36 稳定度。',
      )
    if (w.levels.every((n) => n === 3) && w.dyson)
      return wait('等待星际数据并积累 600 能源、520 物质和 500 科研。')
  }
  if (w.full && h.energy >= 20) {
    const priority = ascend ? [5, 2, 0, 1, 3, 4] : [0, 5, 2, 3, 4, 1]
    const index = priority.filter((i) => w.levels[i] < 3).sort((a, b) => w.levels[a] - w.levels[b])[0]
    if (index !== undefined) {
      const n = w.levels[index],
        cost = researchCost(h.tech, n)
      if (h.science >= cost)
        return {
          kind: 'study',
          index,
          by: 'lin',
          title: '研究' + branches[index][n + 1],
          reason:
            branches[index][0] +
            ' · ' +
            branches[index][4] +
            ([0, 5].includes(index) ? '，并减轻百年辐射潮损失。' : '。'),
          cost: [20, 0, cost],
        }
    }
  }
  if (h.stations < 2 && !can('station')) return station()
  if (h.plants < 2 && !can('plant')) return plant()
  if (w.full && w.guards < 2 && !can('guard')) return project('guard', '常驻母星防线，抵消 18 点入侵损伤。')
  if (!h.silent && h.exposure >= 16 && !can('silence'))
    return order('silence', '关闭主动广播，降低暴露度。', 'farid')
  return wait(g.routes.length ? '推进时间，等待在途任务并积累资源。' : '推进时间以积累资源，等待新报告。')
}
