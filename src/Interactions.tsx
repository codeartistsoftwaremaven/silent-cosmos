import { useState } from 'react'
import {
  Activity,
  Waves,
  Eclipse,
  Fingerprint,
  RadioTower,
  VolumeX,
  Landmark,
  Rocket,
  Shield,
  Clock3,
  type LucideIcon,
  Radio,
  Satellite,
  Orbit,
  Telescope,
  Zap,
  X,
  Factory,
  MessageSquare,
  Handshake,
  AudioLines,
  ChevronRight,
  Scan,
  Navigation,
  Hourglass,
} from 'lucide-react'
import { Opinions } from './Council'
import { opinions, council } from './advisers'
import { useGame } from './store'
import { effectsLabel, incidents, insufficient, rewards } from './engine/decisions'
import { channel, match } from './engine/receiver'
import { projects, type Project } from './engine/campaign'
import { costs, orders, type PublicGame, type Order } from './engine/simulation'
import { distance, transit } from './engine/galaxy'

const icons: Record<string, LucideIcon> = {
  遗迹: Waves,
  守灯: RadioTower,
  天象: Eclipse,
  异闻: Fingerprint,
  航行: Satellite,
  暴露: RadioTower,
  静默: VolumeX,
  接触: Handshake,
  殖民: Landmark,
  舰队: Shield,
  方舟: Rocket,
  巨构: Factory,
  异常: Clock3,
}
function EventIcon({ id }: { id: number }) {
  const Icon = icons[incidents[id].tag ?? ''] ?? Activity
  return <Icon aria-hidden="true" />
}
export function Decision() {
  const { game, decision, open } = useGame()
  const [active, setActive] = useState(0)
  const g = game!,
    id = g.decisions.current
  if (id === null) return null
  const item = incidents[id]
  const pair = opinions[item.title]
  const [speaker, choice] = pair[active]
  return (
    <div className="event-layout">
      <Opinions pair={pair} active={active} onChange={setActive} />
      <section>
        <div className="event-heading">
          <div className="event-emblem">
            <EventIcon id={id} />
          </div>
          <div>
            <small className="alert">
              {item.tag ?? '文明'}
              {item.sequel ? ' · 续篇' : ''}　/　{g.year} 年
            </small>
            <h3>{item.title}</h3>
          </div>
          <small>
            本回合有效
            <br />
            不占指令
          </small>
        </div>
        <p>{item.body}</p>
        {g.world.beacon > 0 && item.choices.some((c) => c.now.exposure || c.later?.exposure) && (
          <small className="alert">守灯期间暴露锁定在 100，暴露变化不生效。</small>
        )}
        {item.choices.map((option, i) => (
          <button
            className={i === choice ? 'proposal recommended' : 'proposal'}
            aria-description={i === choice ? council[speaker].name + '建议' : undefined}
            key={i}
            disabled={insufficient(g.human, option)}
            onClick={() => decision(i)}
          >
            <span>
              {option.title}
              {option.risk && <em>成功率 {option.risk.success}%</em>}
              <ChevronRight />
            </span>
            <small>
              {i === choice && <b className="vote">{council[speaker].name}建议　</b>}立即　
              {effectsLabel(option.now)}
            </small>
            {option.later && (
              <div className="future">
                <small>
                  {g.year + 20} 年{option.risk ? '揭晓' : '兑现'}
                </small>
                <small className="good">
                  {option.risk ? '成功　' : ''}
                  {effectsLabel(option.later)}
                  {option.bonus &&
                    '　' +
                      ((option.bonus === 'plant' && g.human.plants >= 6) ||
                      (option.bonus === 'station' && g.human.stations >= 6)
                        ? '满级回收 35 物质'
                        : rewards[option.bonus])}
                  {option.next !== undefined && (g.world.full ? 3000 : 2700) - g.year >= 40
                    ? '　开启续篇'
                    : ''}
                </small>
                {option.risk && <small className="hazard">失败　{effectsLabel(option.risk.miss)}</small>}
              </div>
            )}
            {insufficient(g.human, option) && <small className="alert">储备或稳定度不足</small>}
          </button>
        ))}
        <button className="later" onClick={() => open(null)}>
          稍后决定 · 推进十年将自动放弃
        </button>
      </section>
    </div>
  )
}
function path(f: number, p: number) {
  return Array.from({ length: 301 }, (_, i) => {
    const a = ((i / 300) * (1.5 + f * 0.034) + p / 120) * Math.PI * 2
    const y = 64 + Math.sin(a) * (34 + 10 * Math.sin(i * 0.044)) + Math.sin(a * 3.0) * 5
    return (i === 0 ? 'M' : 'L') + (i * 1.4).toFixed(1) + ' ' + y.toFixed(2)
  }).join(' ')
}
const hz = (v: number) => (1410 + v * 0.2).toFixed(1) + ' MHz'
export function Tuner() {
  const { game, tune } = useGame()
  const g = game!,
    stage = g.world.decode
  const target = channel(g.seed, stage)
  const [f, setF] = useState(5),
    [p, setP] = useState(0)
  const score = match(g.seed, stage, f, p),
    ready = score >= 94
  return (
    <div className="receiver">
      <div>
        <b>天苑四　/　第 {stage + 1} 段</b>
        <strong className={ready ? 'good' : 'alert'}>吻合 {score}%</strong>
      </div>
      <svg viewBox="0 0 420 128" aria-label="信号波形">
        <path d={path(target.frequency, target.phase)} stroke="#edb978" strokeDasharray="4 4" />
        <path d={path(f, p)} stroke={ready ? '#86ffd5' : '#82e4ff'} />
      </svg>
      <p>拖动{stage ? '频率与相位' : '频率'}，让蓝线贴合琥珀色虚线。达到 94% 即可锁定。</p>
      <label>
        频率{' '}
        <input
          type="range"
          aria-label="频率"
          min="0"
          max="100"
          value={f}
          onChange={(e) => setF(+e.target.value)}
        />
        <em>{hz(f)}</em>
      </label>
      {stage > 0 && (
        <label>
          相位{' '}
          <input
            type="range"
            aria-label="相位"
            min="0"
            max="100"
            value={p}
            onChange={(e) => setP(+e.target.value)}
          />
          <em>{3 * p}°</em>
        </label>
      )}
      <small>
        {Math.abs(f - target.frequency) > 2
          ? f < target.frequency
            ? '增加频率 ↑'
            : '降低频率 ↓'
          : ready
            ? '同步完成，信号已稳定。'
            : p < target.phase
              ? '增加相位 ↑'
              : '降低相位 ↓'}
      </small>
      <button className="wide" disabled={!ready || g.human.used.length >= 2} onClick={() => tune(f, p)}>
        锁定信号　·　消耗 1 指令
      </button>
    </div>
  )
}

const shortcuts = {
  probe: [Satellite, '探测'],
  signal: [Radio, '发信'],
  plant: [Zap, '供能'],
  station: [Telescope, '观测站'],
  mine: [Factory, '采矿'],
  colony: [Navigation, '殖民'],
  trade: [MessageSquare, '交换'],
  ally: [Handshake, '结盟'],
} as const
type Shortcut = keyof typeof shortcuts
export function QuickActions() {
  const { game, selected, pick, quick, open, can, command, build } = useGame()
  if (!game || !quick) return null
  const g = game,
    star = g.stars[selected],
    d = distance(star, g.stars[0])
  const actions: Shortcut[] = selected ? ['probe', 'signal'] : ['plant', 'station']
  if (selected && g.world.full) {
    if (star.report?.tech === 0)
      actions.push(g.world.levels[5] && !g.world.colonies.includes(selected) ? 'colony' : 'mine')
    if (g.contacts.includes(selected))
      actions.push(g.world.traded.includes(selected) && !g.world.allies.includes(selected) ? 'ally' : 'trade')
  }
  return (
    <div className="quick" role="group" aria-label="星图指令">
      <div>
        <strong>{star.name}</strong>
        <small>{selected ? d.toFixed(1) + ' 光年' : g.world.nomad ? '母星遗址' : '人类母星'}</small>
        <button title="查看轨道" onClick={() => open('system')}>
          <Orbit />
        </button>
        <button title="取消选中菜单" onClick={() => pick(null)}>
          <X />
        </button>
      </div>
      <section>
        {actions.map((k) => {
          const [Icon, title] = shortcuts[k]
          const disabled = can(k),
            project = k in projects
          const values = project ? projects[k as Project].slice(1, 4) : costs[k as Order]
          const price = values
            .map((v, i) => (v ? String(v) + [' 能源', ' 物质', ' 科研'][i] : ''))
            .filter(Boolean)
            .join(' · ')
          const name = project ? projects[k as Project][0] : orders[k as Order]
          return (
            <button
              key={k}
              disabled={!!disabled}
              aria-label={name}
              title={disabled ?? price}
              onClick={() => (project ? build(k as Project) : command(k as Order))}
            >
              <Icon />
              {title}
              <small>
                {disabled
                  ? disabled.replace('本回合指令已用尽', '无剩余指令').replace('前次任务仍在途中', '在途')
                  : selected
                    ? g.year + transit(d, ['signal', 'trade', 'ally'].includes(k) ? 1 : g.speed) + ' 年抵达'
                    : price}
              </small>
              {selected > 0 && !disabled && <small className="price-tag">{price}</small>}
            </button>
          )
        })}
      </section>
      {selected > 0 && <small>探测暴露 +10　 /　 发信暴露 +24</small>}
    </div>
  )
}

export function Flight({ route, g }: { route: PublicGame['routes'][number]; g: PublicGame }) {
  const { select } = useGame()
  const s = g.stars[route.to],
    t = (g.year - route.sent) / (route.due - route.sent)
  const name =
    route.kind === 'scan'
      ? '数据回传'
      : route.kind === 'signal'
        ? '信号'
        : route.kind === 'probe'
          ? '探测器'
          : projects[route.kind as Project]?.[0]
  return (
    <button className="flight" onClick={() => select(s.id, true)}>
      <span>
        <Navigation />
        {s.name} · {name}
        <em>余 {route.due - g.year} 年</em>
      </span>
      <span className="progress">
        <i style={{ width: t * 100 + '%' }} />
      </span>
      <small>
        {route.due} 年{route.kind === 'scan' ? '传回太阳系' : '抵达'}
        {route.kind === 'probe' ? '　/　' + (route.due + transit(distance(g.stars[0], s))) + ' 年回传' : ''}
      </small>
    </button>
  )
}
export function ContextBar({ g }: { g: PublicGame }) {
  const { open, quick, selected, tab } = useGame()
  const id = g.decisions.current
  if (quick) return null
  const follow = g.decisions.followup
  const route = g.routes.find((r) => r.to === selected) ?? g.routes[0]
  const h = g.human
  if (id !== null)
    return (
      <button className="context decision" onClick={() => open('decision')}>
        <EventIcon id={id} />
        <span>
          <small>
            临时提案　·　{incidents[id].sequel ? '故事续篇' : (incidents[id].tag ?? '本回合有效')}
          </small>
          {incidents[id].title}
        </span>
        <ChevronRight />
      </button>
    )
  if (follow)
    return (
      <button className="context" onClick={() => open('log')}>
        <Hourglass />
        <span>
          <small>{follow.due} 年追踪结果</small>
          {incidents[follow.id].choices[follow.choice].title}
        </span>
        <ChevronRight />
      </button>
    )
  if (g.world.full && selected === 1 && g.world.decode < 3 && h.used.length < 2)
    return (
      <button className="context" onClick={() => open('tune')}>
        <AudioLines />
        <span>
          <small>天苑四脉冲　·　已解码 {g.world.decode}/3</small>手动调谐信号
        </span>
        <ChevronRight />
      </button>
    )
  if (route)
    return (
      <button className="context" onClick={() => tab('fleet')}>
        <Navigation />
        <span>
          <small>在途任务　·　{g.routes.length} 项</small>
          {g.stars[route.to].name} · 余 {route.due - g.year} 年
        </span>
        <ChevronRight />
      </button>
    )
  if (h.used.length < 2 && !h.plants)
    return (
      <button className="context" onClick={() => tab('civil')}>
        <Zap />
        <span>
          <small>母星发展　·　可用指令 {2 - h.used.length}</small>扩建能源设施
        </span>
        <ChevronRight />
      </button>
    )
  if (g.world.full && g.contacts.length)
    return (
      <button className="context" onClick={() => tab('intel')}>
        <Scan />
        <span>
          <small>星际联络　·　已接触 {g.contacts.length} 个文明</small>查看情报
        </span>
        <ChevronRight />
      </button>
    )
  return null
}
