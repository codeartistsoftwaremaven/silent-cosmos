import type { Game, Civil, Packet } from './simulation'
import { record, send } from './campaign'
import { bond } from './life'
import { copyGame } from './copy'
import { distance, transit, random } from './galaxy'

export const origins = {
  earth: ['地球联合体', '均衡开局，保留标准储备', '潮汐井', '每回合能源 +10，稳定度额外恢复 1'],
  fleet: ['漂泊船团', '物质 +45，科研 −20', '星帆织机', '探测与工程舰航速 +0.1c，物质 +8 / 回合'],
  echo: ['深空档案馆', '科研 +35，能源 −35', '引力档案', '科研 +9 / 回合，观测半径 +12 光年'],
  veil: ['永夜城', '初始静默，人口 −20，物质 −18', '冷夜回路', '隐匿维护减半，红外余热 −2'],
} as const
export type Origin = keyof typeof origins
export const cultures: Record<Civil['trait'], [string, string]> = {
  探索者: ['双星摇篮', '跃迁帆 · 前哨航速提高'],
  清除者: ['烬海铸炉', '重力矛 · 文明战争进攻 +2'],
  守望者: ['断层堡垒', '棱镜盾 · 文明战争防御 +2'],
  贸易者: ['浮岛商邦', '环带货栈 · 每回合资本 +2'],
  隐匿者: ['暗面冰原', '低温计算 · 每回合研究 +2'],
}
export function establish(g: Game, origin: Origin) {
  if (!g.world.full || !Object.hasOwn(origins, origin)) return
  g.world.era.origin = origin
  const h = g.human
  if (origin === 'fleet') {
    h.matter += 45
    h.science -= 20
  }
  if (origin === 'echo') {
    h.energy -= 35
    h.science += 35
  }
  if (origin === 'veil') {
    h.silent = true
    h.exposure = 0
    h.population -= 20
    h.matter -= 18
  }
}
export type Choice = 'rescue' | 'verify' | 'sell' | 'proxy' | 'deny'
export type Treaty = 'labs' | 'shield' | 'ban' | 'betray'
export type Solution = 'shade' | 'link' | 'break'
export type Appeal = {
  id: number
  from: number
  rival: number
  sent: number
  received: number
  until: number
  proof?: 'real' | 'trap'
  pending?: Choice
  outcome?: string
}
type Accord = { id: number; op: Treaty; until: number; pending: boolean }
export type Message =
  | { type: 'sos'; id: number; rival: number }
  | { type: 'answer'; id: number; op: Choice }
  | { type: 'report'; id: number; op: Choice; text: string; proof?: Appeal['proof']; reward?: number }
  | { type: 'offer'; op: Treaty }
  | { type: 'signed'; op: Treaty; ok: boolean }
  | { type: 'flare' }
export const newEra = () => ({
  origin: 'earth' as Origin,
  unlocked: false,
  ascent: null as null | { steps: number; stalled: boolean },
  appeals: [] as Appeal[],
  accords: [] as Accord[],
  rescued: 0,
  crisis: null as null | { due: number; solution?: Solution; phase: number; funded: number; loss?: number },
})
type View = Pick<Game, 'year' | 'ending' | 'first' | 'human' | 'contacts'> & {
  world: Omit<Game['world'], 'history'>
}
export const adapted = (w: View['world'], o: Origin) => w.era.unlocked && w.era.origin === o
export const upkeep = (w: View['world']) =>
  w.nomad
    ? 0
    : Math.ceil(
        (w.levels[4] * (3 + 3 * w.colonies.length + 2 * w.mines.length)) / (adapted(w, 'veil') ? 2 : 1),
      )
export const linked = (w: View['world'], op: Treaty) =>
  w.era.accords.filter((a) => !a.pending && a.op === op).length
export const options = {
  rescue: ['接纳难民', 70, 85, 10, '发送避难航线。抵达后人口 +16、科研 +65。若是诱饵，可能引来舰队。'],
  verify: ['核验船籍', 12, 0, 24, '等待往返信号。核验后仍能决策，期间母星可能沦陷。'],
  deny: ['拒绝接收', 0, 0, 0, '不发射信号，永久关闭该航线。'],
  sell: ['出卖坐标', 10, 0, 0, '向追猎者透露航线，若成交可得 100 物质，难民母星可能覆灭。'],
  proxy: ['资助反击', 40, 62, 25, '把武器图谱传给求救方，促使其向追猎者开战。'],
  labs: ['科研互惠', 45, 20, 15, '批准后共享实验室，100 年内科研 +12 / 回合。'],
  shield: ['共同防御', 40, 55, 25, '签订军事同盟，100 年内每次打击减伤 18。互信不足会被拒。'],
  ban: ['科技封锁', 55, 0, 45, '破坏对方的科研网络 100 年，激怒对方并撤销现有盟约。'],
  betray: ['背弃盟约', 0, 0, 0, '立刻切断同盟，取走 100 科研。背叛消息抵达时可能招致复仇。'],
  shade: ['熄灭恒星', 80, 50, 18, '每期压低热辐射，过境时拆除采能环并终止飞升，可事后重建。'],
  link: ['共振网络', 55, 35, 40, '需保持至少一个盟友或两个畅通殖民港。成功获得 120 科研。'],
  break: ['击穿阵面', 115, 90, 30, '每期暴露度 +30。成功回收 140 物质。'],
  unlock: ['研发专属科技', 55, 35, 80, '总科技达到 4 级。'],
  abort: ['终止飞升', 0, 0, 0, '已投入资源无法回收，已发出的异常信号不会消失。'],
} as const
export type Resolution =
  | { op: Choice; id: number }
  | { op: Treaty; id: number }
  | { op: Solution | 'unlock' | 'abort' }
const plea = (op: string) => ['rescue', 'deny', 'verify', 'sell', 'proxy'].includes(op)
export const network = (g: View) =>
  g.world.allies.length > 0 || g.world.colonies.filter((id) => !g.world.blockades[id]).length >= 2
export function impediment(g: View, o: Resolution) {
  const { op } = o,
    w = g.world,
    e = w.era,
    h = g.human
  if (!w.full || g.first || g.ending || !Object.hasOwn(options, op)) return '当前不可用'
  if ('id' in o !== (plea(op) || ['ban', 'betray', 'labs', 'shield'].includes(op))) return '无效提案'
  if (op === 'unlock') {
    if (e.unlocked || h.tech < 4) return e.unlocked ? '已研发' : '需要科技 4 级'
  } else if (op === 'abort') {
    if (!e.ascent) return '工程未启动'
  } else if ('id' in o) {
    if (plea(op)) {
      const a = e.appeals.find((x) => x.id === o.id)
      if (!a || a.pending || a.outcome || g.year >= a.until) return '窗口关闭'
      if (op === 'verify' && a.proof) return '已核验'
    } else {
      if (!g.contacts.includes(o.id)) return '尚未接触'
      const active = e.accords.find((a) => a.id === o.id)
      if (active?.pending) return '谈判中'
      if (op === 'betray' && !w.allies.includes(o.id)) return '需要盟约'
      if (active && op !== 'betray' && op !== 'ban') return '条约生效中'
      if (op === 'ban' && active?.op === 'ban') return '已封锁'
    }
  } else {
    const c = e.crisis
    if (!c || c.loss !== undefined || g.year >= c.due) return '窗口关闭'
    if (c.solution && c.solution !== op) return '路线已锁定'
    if (c.phase >= 3) return '已就绪'
    if (c.funded === Math.floor(g.year / 10)) return '下回合可继续'
    if (op === 'link' && !network(g)) return '需要同盟或两个畅通殖民港'
  }
  const [, power, mass, science] = options[op]
  if (h.energy < power || h.matter < mass || h.science < science) return '储备不足'
}
function relay(g: Game, from: number, to: number, msg: Message, speed = 1) {
  const due = send(g, 'politics', from, to, from ? 0 : g.human.tech, speed)
  g.queue[g.queue.length - 1].message = msg
  return due
}
function breakPact(g: Game, id: number) {
  const w = g.world
  w.allies = w.allies.filter((i) => i !== id)
  if (w.allies.length < 3) w.allianceTurns = 0
}
export function resolve(game: Game, o: Resolution) {
  if (impediment(game, o)) return game
  const g = copyGame(game),
    w = g.world,
    e = w.era,
    h = g.human,
    op = o.op
  const [title, power, mass, science] = options[op]
  h.energy -= power
  h.matter -= mass
  h.science -= science
  h.used.push('politics')
  let text: string = title
  if (op === 'unlock') {
    e.unlocked = true
    text = origins[e.origin][2] + '已上线'
  } else if (op === 'abort') e.ascent = null
  else if ('id' in o) {
    const { id, op } = o
    if (op === 'deny') {
      e.appeals.find((a) => a.id === id)!.outcome = '已拒绝。通道关闭。'
    } else {
      h.exposure = Math.min(100, h.exposure + 15)
      h.silent = false
      if (op === 'rescue' || op === 'proxy' || op === 'sell' || op === 'verify') {
        const a = e.appeals.find((a) => a.id === id)!
        const to = op === 'sell' ? a.rival : a.from
        const arrives = relay(g, 0, to, { type: 'answer', id, op })
        a.pending = op
        a.until = arrives + transit(distance(g.stars[to], g.stars[0]), op === 'rescue' ? 0.7 : 1) + 10
        text += ' · 预计 ' + arrives + ' 年送达，最迟等待至 ' + a.until + ' 年'
      } else {
        if (op === 'ban' || op === 'betray') breakPact(g, id)
        if (op === 'betray') h.science += 100
        const due = relay(g, 0, id, { type: 'offer', op })
        e.accords = e.accords.filter((x) => x.id !== id)
        e.accords.push({ id, op, pending: true, until: 2 * due - g.year + 1 })
        text += ' · 预计 ' + (2 * due - g.year) + ' 年收到回执'
      }
    }
  } else {
    const c = e.crisis!
    c.solution = o.op as Solution
    c.phase++
    c.funded = Math.floor(g.year / 10)
    if (op === 'break') {
      h.exposure = Math.min(100, h.exposure + 30)
      flare(g)
    }
    text += ' · 施工 ' + c.phase + '/3'
  }
  record(g, text + '。', true, 'info')
  return g
}

export type Plot = { from: number; rival: number; trap: boolean }
function strike(g: Game, c: Civil) {
  send(g, 'warn', c.id, 0, c.tech)
  send(g, 'strike', c.id, 0, c.tech, 0.56)
  c.cooldown = g.year + 80
  record(g, g.stars[c.id].name + '锁定异常源，派出打击舰队。')
}
export function broadcastSOS(g: Game, c: Civil) {
  const rival = Object.keys(c.intel)
    .map(Number)
    .filter((id) => id && id !== c.id && c.intel[id]?.tech && !c.intel[id]?.human)
    .sort(
      (a, b) =>
        (c.life.relations[b]?.hate ?? 0) - (c.life.relations[a]?.hate ?? 0) ||
        c.intel[b]!.tech - c.intel[a]!.tech,
    )[0]
  if (!rival) return
  const id = g.plots.length
  const trap =
    random({ rng: (c.life.rng ^ g.year) >>> 0 }) <
    (c.trait === '清除者' ? 0.88 : c.life.policy === '复仇' ? 0.48 : 0.14)
  g.plots.push({ from: c.id, rival, trap })
  relay(g, c.id, 0, { type: 'sos', id, rival })
  record(g, g.stars[c.id].name + (trap ? '用伪造船籍广播求救诱饵。' : '发出难民转移请求。'))
}
export function receivePolitics(g: Game, p: Packet, c?: Civil) {
  const m = p.message
  if (!m) return
  const w = g.world,
    e = w.era,
    h = g.human,
    name = g.stars[p.from].name
  if (m.type === 'sos') {
    if ((g.known[p.from]?.year ?? 0) > p.sent && g.known[p.from]?.tech === 0) return
    e.appeals.push({
      id: m.id,
      from: p.from,
      rival: m.rival,
      sent: p.sent,
      received: g.year,
      until: g.year + 50,
    })
    record(
      g,
      name + '的求救信号已航行 ' + (g.year - p.sent) + ' 年。船籍未经核实，请在星际议会裁决。',
      true,
      'alert',
      p.from,
    )
  } else if (m.type === 'report') {
    const a = e.appeals.find((a) => a.id === m.id)
    if (!a || a.pending !== m.op) return
    delete a.pending
    if (m.proof) {
      a.proof = m.proof
      a.until = g.year + 40
    } else a.outcome = m.text
    if (m.reward) {
      if (m.op === 'rescue') {
        e.rescued++
        h.population += 16
        h.science += 65
        h.stability = Math.min(100, h.stability + 8)
      }
      if (m.op === 'sell') h.matter += 100
    }
    record(g, name + ' · ' + m.text, true, m.reward ? 'good' : 'alert', p.from)
  } else if (m.type === 'signed') {
    const a = e.accords.find((a) => a.id === p.from && a.pending && a.op === m.op)
    if (!a) return
    a.pending = false
    if (m.ok && m.op !== 'betray') {
      a.until = m.op === 'ban' ? p.sent + 100 : g.year + 100
      if (m.op === 'shield' && !w.allies.includes(p.from)) {
        w.allies.push(p.from)
        w.achievements.pact = true
      }
    } else e.accords = e.accords.filter((x) => x !== a)
    record(
      g,
      name +
        ' · ' +
        options[m.op][0] +
        (m.op === 'betray' ? '已确认。' : m.ok ? '生效至 ' + a.until + ' 年。' : '遭到拒绝。'),
      true,
      m.ok && m.op !== 'betray' ? 'good' : 'alert',
      p.from,
    )
  } else if (c && c.id === p.to) {
    const r = bond(c, 0)
    if ((c.intel[0]?.year ?? 0) <= p.sent)
      c.intel[0] = { year: p.sent, tech: p.tech, origin: '信号', human: true }
    if (m.type === 'flare') {
      if (
        c.cooldown <= g.year &&
        !c.friends.includes(0) &&
        r.truce <= g.year &&
        r.trust < 70 &&
        (c.trait === '清除者' || c.trait === '守望者' || r.hate >= 45)
      )
        strike(g, c)
    } else if (m.type === 'offer') {
      const hostile = m.op === 'ban' || m.op === 'betray'
      const ok =
        hostile ||
        c.friends.includes(0) ||
        (r.hate < 40 && r.trust + r.profit >= (m.op === 'shield' ? 45 : 22))
      if (hostile) {
        c.friends = c.friends.filter((i) => i !== 0)
        r.trust = 0
        r.hate = 95
        if (m.op === 'ban') c.life.embargo = g.year + 100
        if (c.cooldown <= g.year && r.truce <= g.year) strike(g, c)
      } else if (ok) {
        if (m.op === 'shield' && !c.friends.includes(0)) c.friends.push(0)
        if (m.op === 'labs') c.life.budget += 30
        r.trust = Math.min(100, r.trust + 18)
      } else r.hate = Math.min(100, r.hate + 8)
      relay(g, c.id, 0, { type: 'signed', op: m.op, ok })
    } else if (m.type === 'answer') {
      const { op, id } = m,
        plot = g.plots[id]
      if (!plot) return
      const report = (text: string, reward = 0, proof?: Appeal['proof']) =>
        relay(
          g,
          c.id,
          0,
          { type: 'report', op, id, text, reward, proof },
          reward && op === 'rescue' ? 0.7 : 1,
        )
      if (op === 'verify')
        report(
          plot.trap ? '核验异常。多个呼号共用同一座火控阵列。' : '船籍吻合。确认有平民生命活动。',
          0,
          plot.trap ? 'trap' : 'real',
        )
      else if (op === 'sell' || op === 'proxy') {
        const target = op === 'sell' ? plot.from : plot.rival
        if (
          c.friends.includes(target) ||
          bond(c, target).truce > g.year ||
          c.life.witnessed.includes(target)
        ) {
          report('对方拒绝攻击该坐标。')
          return
        }
        send(g, 'war', c.id, target, c.tech, 0.6, op === 'sell' ? 3 : 5)
        bond(c, target).hate = 80
        c.life.capital = Math.max(0, c.life.capital - 12)
        record(g, g.stars[c.id].name + '收到人类情报，向' + g.stars[target].name + '发动代理战争。')
        report('攻击舰队已出发。' + (op === 'sell' ? '收到 100 物质。' : '未知战果。'), op === 'sell' ? 1 : 0)
      } else if (plot.trap) {
        r.hate = 85
        if (!c.friends.includes(0) && r.truce <= g.year) strike(g, c)
        report('难民频道转为锁定脉冲。避难坐标已泄露。')
      } else {
        r.trust = Math.min(100, r.trust + 45)
        r.profit += 20
        report('难民抵达。人口 +16，科研 +65，稳定度 +8。', 1)
      }
    }
  }
}
export function flare(g: Game) {
  for (const a of g.aliens) relay(g, 0, a.id, { type: 'flare' })
}
export function tickSenate(g: Game) {
  const e = g.world.era
  for (const a of e.appeals)
    if (!a.outcome && a.until <= g.year) {
      a.outcome = a.pending ? '未收到回音，搜救频道已关闭。' : '求救窗口已过。'
      delete a.pending
      record(g, g.stars[a.from].name + ' · ' + a.outcome, true, 'info')
    }
  for (const a of e.accords)
    if (a.until === g.year)
      record(
        g,
        g.stars[a.id].name + ' · ' + options[a.op][0] + (a.pending ? '未收到回执。' : '已到期。'),
        true,
        'info',
      )
  e.accords = e.accords.filter((a) => a.until > g.year)
  // Stagger independent broadcasts. Neither sender needs to know the listener exists.
  for (const c of g.aliens)
    if (c.alive && g.year === { 探索者: 2490, 清除者: 2570, 贸易者: 2680, 守望者: 2790, 隐匿者: 0 }[c.trait])
      broadcastSOS(g, c)
}
