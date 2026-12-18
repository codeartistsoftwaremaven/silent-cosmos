import { copyGame } from './copy'
import { random } from './galaxy'
import { encounters } from './encounters'
import { record } from './campaign'
import type { Game } from './simulation'

type Effects = Partial<
  Record<'energy' | 'matter' | 'science' | 'exposure' | 'stability' | 'population', number>
>
// The draw stream is independent of research, AI and the combat rolls.
type Trigger = 'probe' | 'exposed' | 'silent' | 'contact' | 'colony' | 'guard' | 'nomad' | 'dyson'
type Choice = {
  title: string
  now: Effects
  later?: Effects
  result?: string
  bonus?: 'plant' | 'guard' | 'station'
  next?: number
  risk?: { success: number; miss: Effects; text: string }
}
export type Incident = {
  title: string
  body: string
  choices: Choice[]
  tag?: string
  when?: Trigger
  sequel?: boolean
  beaconRemaining?: number
}
export type Decisions = {
  current: number | null
  followup: { id: number; choice: number; due: number } | null
  rng: number
  recent: number[]
  nextYear: number
}
export const emptyDecisions = (seed: number, year = 2400): Decisions => ({
  current: null,
  followup: null,
  rng: (seed ^ 0x1ceb00da) >>> 0,
  recent: [],
  nextYear: year + 10,
})
export const rewards = { plant: '能源设施 +1', guard: '护卫舰 +1', station: '深空观测站 +1' }

export const incidents: Incident[] = [
  {
    title: '消失的第七拍',
    body: '天苑四的录音里，每七次脉冲就有一次空白。工程师想把整座城市的电力接入阵列，再听一遍。',
    choices: [
      {
        title: '让城市熄灯一夜',
        now: { energy: -24, stability: -4 },
        later: { science: 48 },
        result: '空白中藏着另一组质数。阵列完成了第二层解码。',
      },
      {
        title: '公开原始录音',
        now: { stability: 6, science: 12 },
        later: { exposure: 9 },
        result: '民间电台反复播放录音，余波越过了日球层。',
      },
    ],
  },
  {
    title: '轨道上的漂流瓶',
    body: '一具旧时代的休眠舱进入月球轨道。舱内有十二万份胚胎样本，还有一个无法识别的存储器。',
    choices: [
      {
        title: '接管培育计划',
        now: { matter: -35 },
        later: { population: 3, stability: 8 },
        result: '第一批新城落成，休眠舱里的生命档案得以延续。',
      },
      { title: '只读存储器', now: { energy: -12, science: 24 } },
    ],
  },
  {
    title: '无主的矿带',
    body: '一群富金属小行星即将掠过火星。点燃牵引引擎能留下整条矿带，但尾焰很难掩藏。',
    choices: [
      {
        title: '启动全部引擎',
        now: { energy: -30, exposure: 18 },
        later: { matter: 86 },
        result: '牵引船完成变轨，精炼厂收到了第一批矿石。',
      },
      { title: '派出冷航行器', now: { matter: 16, exposure: -6 } },
    ],
  },
  {
    title: '黑暗中的灯塔',
    body: '一艘训练船在海王星外失联。它只能靠大功率引导光束返航，附近的观测者也可能看到那束光。',
    choices: [
      {
        title: '点亮返航信标',
        now: { energy: -22, exposure: 24 },
        later: { stability: 14, science: 26 },
        result: '训练船回来了。它带回了海王星外侧的磁场数据。',
      },
      { title: '维持被动接收', now: { exposure: -12, stability: -5, energy: 18 } },
    ],
  },
  {
    title: '月背听证会',
    body: '观测员要求公开历年的信号档案。保密委员会担心，未经证实的解读会让避难所挤满恐慌的人群。',
    choices: [
      {
        title: '公开档案供全民研究',
        now: { stability: -7 },
        later: { science: 60 },
        result: '一位业余天文学家找到了脉冲间隔的共同因子。',
      },
      { title: '邀请代表参与复核', now: { science: -12, stability: 10 } },
    ],
  },
  {
    title: '裂开的遮光帆',
    body: '轨道遮光帆出现了裂缝。补上裂口能降低热辐射，也可以拆下整幅帆，改造成太阳能电池。',
    choices: [
      { title: '修复并隐蔽阵列', now: { matter: -32, exposure: -22, stability: 5 } },
      {
        title: '改造为电池',
        now: { exposure: 11 },
        later: { energy: 96 },
        result: '旧帆第一次向地面输电，储能站重新亮起。',
      },
    ],
  },
  {
    title: '辐射季的病房',
    body: '防护材料只能优先供应一处。医院等待加固病房，地下实验室则在等最后一道屏蔽墙。',
    choices: [
      { title: '先送去医院', now: { matter: -24, stability: 15 } },
      {
        title: '保证实验不中断',
        now: { matter: -12, stability: -3 },
        later: { science: 54 },
        result: '屏蔽实验成功，研究人员记录到罕见的高能粒子。',
      },
    ],
  },
  {
    title: '第九颗卫星',
    body: '导航网里有一颗废弃的老卫星。它的最后一卷磁带保存着一百年前的天空，还能再工作十年。',
    choices: [
      {
        title: '留在原位做长基线观测',
        now: { energy: -20 },
        later: { science: 36, exposure: -8 },
        result: '长基线观测识别出人类信号的几条泄漏通道。',
      },
      { title: '回收卫星外壳', now: { matter: 30 } },
    ],
  },
  ...encounters,
]
const labels = {
  energy: '能源',
  matter: '物质',
  science: '科研',
  population: '人口',
  stability: '稳定',
  exposure: '暴露',
}
export const entries = (e: Effects) => Object.entries(e) as [keyof Effects, number][]
export const effectsLabel = (e: Effects) =>
  entries(e)
    .map(([k, n]) => labels[k] + (n > 0 ? ' +' : ' ') + n + (k === 'population' ? ' 亿' : ''))
    .join('　')
export function insufficient(h: Game['human'], choice: Choice) {
  return entries(choice.now).some(
    ([key, n]) => key !== 'exposure' && h[key] + n < (key === 'stability' ? 1 : 0),
  )
}
function apply(g: Game, e: Effects) {
  const change: Effects = {}
  for (const [k, n] of entries(e)) {
    if (k === 'exposure' && g.world.beacon) continue
    const before = g.human[k]
    g.human[k] = Math.max(
      k === 'stability' && before > 0 ? 1 : 0,
      Math.min(k === 'stability' || k === 'exposure' ? 100 : Infinity, before + n),
    )
    if (g.human[k] !== before) change[k] = g.human[k] - before
  }
  return effectsLabel(change) || '已达上限'
}
export function resolveDecision(game: Game, index: number) {
  const id = game.decisions.current
  if (id === null || game.ending || game.first) return game
  const incident = incidents[id],
    option = incident.choices[index]
  if (!option || insufficient(game.human, option)) return game
  const g = copyGame(game)
  g.decisions.current = null
  if (option.later) g.decisions.followup = { id, choice: index, due: g.year + 20 }
  record(
    g,
    incident.title +
      ' · ' +
      option.title +
      '。' +
      apply(g, option.now) +
      (option.later ? '，' + (g.year + 20) + ' 年追踪结果。' : ''),
    true,
  )
  return g
}
function available(g: Game, when?: Trigger) {
  if (g.world.nomad) return when === 'nomad'
  switch (when) {
    case 'probe':
      return g.queue.some((p) => p.from === 0 && p.kind === 'probe')
    case 'exposed':
      return g.human.exposure >= 25
    case 'silent':
      return g.human.silent
    case 'contact':
      return g.contacts.length > 0
    case 'colony':
      return g.world.colonies.length > 0
    case 'guard':
      return g.world.guards > 0
    case 'dyson':
      return g.world.dyson
    case 'nomad':
      return false
    default:
      return true
  }
}

function draw(g: Game) {
  const state = g.decisions
  const eligible = incidents.flatMap((incident, id) => {
    if (incident.sequel || incident.beaconRemaining || !available(g, incident.when)) return []
    if (g.year + 40 > (g.world.full ? 3000 : 2700) && incident.choices.some((c) => c.next !== undefined))
      return []
    if (g.year === 2410 && ![0, 8, 10, 11, 13, 24].includes(id)) return []
    if (!incident.choices.some((c) => !insufficient(g.human, c))) return []
    return [id]
  })
  // If there are very few candidates (e.g. aboard the ark), favor the least recent one.
  const fresh = eligible.filter((id) => !state.recent.includes(id))
  const pool = fresh.length ? fresh : state.recent.filter((id) => eligible.includes(id)).slice(0, 1)
  if (!pool.length) return null
  const bag = pool.flatMap((id) => Array(incidents[id].when ? 4 : 1).fill(id) as number[])
  return bag[Math.floor(random(state) * bag.length)]
}

function offer(g: Game, id: number) {
  const state = g.decisions
  state.current = id
  state.recent = [...state.recent.filter((n) => n !== id), id].slice(-5)
  state.nextYear = g.year + 30 + 10 * Math.floor(random(state) * 3)
  const item = incidents[id]
  record(g, '收到临时提案 · ' + item.title + (item.sequel ? '（续篇）' : ''), true, 'alert')
}
function reward(g: Game, key: Choice['bonus']) {
  if (!key) return ''
  if (key === 'guard') g.world.guards++
  else {
    const field = key === 'plant' ? 'plants' : 'stations'
    if (g.human[field] >= 6) {
      g.human.matter += 35
      return '　设施满级，回收 35 物质'
    }
    g.human[field]++
  }
  return '　' + rewards[key]
}

// Settle once before the end-of-turn victory check, including on the final turn.
export function settleDecision(g: Game) {
  const state = g.decisions,
    follow = state.followup
  if (state.current !== null) {
    record(g, incidents[state.current].title + ' · 已归档，未干预。', false)
    state.current = null
  }
  if (!follow || follow.due > g.year) return
  state.followup = null
  const item = incidents[follow.id],
    choice = item.choices[follow.choice]
  const prefix = '【' + item.title + '】'
  if (choice.risk && random(state) * 100 >= choice.risk.success) {
    record(g, prefix + choice.risk.text + ' ' + apply(g, choice.risk.miss), true, 'alert')
    return
  }
  record(g, prefix + choice.result + ' ' + apply(g, choice.later!) + reward(g, choice.bonus), true, 'good')
  return choice.next
}

export function stepDecisions(g: Game, sequel?: number) {
  const state = g.decisions
  if (g.ending || g.first || state.followup || state.current !== null) return
  const deadline = g.world.full ? 3000 : 2700
  if (g.year + 20 > deadline) return
  if (sequel !== undefined && !g.world.nomad) {
    offer(g, sequel)
    return
  }
  if (g.world.beacon) {
    // A previously accepted follow-up may use the first broadcast window.
    const remaining = g.world.beacon - g.year
    const milestone = incidents.findIndex((e) => e.beaconRemaining === remaining)
    if (milestone >= 0) offer(g, milestone)
    return
  }
  if (g.year < state.nextYear) return
  const id = draw(g)
  if (id !== null) offer(g, id)
}
