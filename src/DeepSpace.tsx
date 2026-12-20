import { restriction } from './engine/conflict'
import { useState } from 'react'
import { Orbit, ShieldCheck, Rocket, Wrench, RadioTower, ChevronRight, Zap, Boxes, Atom } from 'lucide-react'
import { useGame } from './store'
import type { PublicGame } from './engine/simulation'
import {
  biome,
  districts,
  orbits,
  schemes,
  shipOrders,
  domainBlock,
  planetYield,
  type District,
  type Scheme,
  type ShipOrder,
} from './engine/domain'
import { baseFor } from './engine/ports'
import { distance, transit } from './engine/galaxy'
import { tactics, counters, type Tactic, type Front, battlePlan } from './engine/war'
import { tideLoss } from './engine/defense'
type Props = { g: PublicGame }
const cost = (c: readonly number[]) =>
  c.flatMap((n, i) => (n ? [n + ' ' + ['能源', '物质', '科研'][i]] : [])).join(' · ')
export function Worlds({
  g,
  id,
  orbit,
  choose,
}: {
  g: PublicGame
  id: number
  orbit: number
  choose: (i: number) => void
}) {
  const { action } = useGame()
  const star = g.stars[id],
    zone = g.world.domain.sites.filter((s) => s.id === id),
    current = zone.find((s) => s.orbit === orbit)
  const completion = g.year + 10 + 2 * transit(distance(g.stars[0], star))
  const icons = { grid: Zap, yard: Boxes, lab: Atom, dome: ShieldCheck }
  const type = biome(g, id, orbit)
  return (
    <section className="worlds">
      <div className="heading">
        <b>
          <Orbit />
          行星开发
        </b>
        <small>
          已规划 {zone.length} / {orbits(id)}
        </small>
      </div>
      <div className="orbit-strip">
        {Array.from({ length: orbits(id) }, (_, i) => {
          const site = zone.find((s) => s.orbit === i)
          return (
            <button
              key={i}
              aria-pressed={i === orbit}
              aria-label={'选择 ' + (i + 1) + ' 号行星'}
              onClick={() => choose(i)}
            >
              <i data-terrain={biome(g, id, i)} />
              {i + 1} 号
              <small>
                {site
                  ? g.world.blockades[id]
                    ? site.ready
                      ? site.kind === 'dome'
                        ? '中断'
                        : '减产'
                      : '暂停'
                    : site.ready
                      ? '投产'
                      : '建设中'
                  : biome(g, id, i)}
              </small>
            </button>
          )
        })}
      </div>
      <div className="heading">
        <b>
          {type}行星 · {orbit + 1} 号
        </b>
        <small>
          {restriction(g.world, id) ??
            (current
              ? current.ready
                ? '项目已投产'
                : current.due + ' 年完工回报'
              : completion + ' 年完工回报')}
        </small>
      </div>
      {current ? (
        <div className="project-note">
          {districts[current.kind].name}　
          {!current.ready
            ? g.world.blockades[id]
              ? '暂停施工'
              : '建设中'
            : current.kind === 'dome' && g.world.blockades[id]
              ? '支援中断'
              : current.kind === 'dome'
                ? '抵御辐射潮 −3'
                : '每回合 +' +
                  (g.world.blockades[id] ? Math.floor(current.yield / 2) : current.yield) +
                  ' ' +
                  { grid: '能源', yard: '物质', lab: '科研' }[current.kind]}
        </div>
      ) : (
        <div className="developments">
          {(Object.keys(districts) as District[]).map((key) => {
            const order = { kind: 'planet', id, orbit, district: key } as const,
              reason = domainBlock(g, order),
              obj = districts[key],
              Icon = icons[key],
              amount = planetYield(
                { id, orbit, kind: key, due: completion, ready: false, yield: 0 },
                star.type,
              )
            return (
              <button
                disabled={!!reason}
                key={key}
                title={reason ?? obj.effect}
                onClick={() => action(order)}
              >
                <strong>
                  <Icon />
                  {obj.name}
                </strong>
                <span>
                  {key === 'dome'
                    ? '潮汐损伤 −3'
                    : { grid: '能源', yard: '物质', lab: '科研' }[key] + ' +' + amount + ' / 回合'}
                </span>
                <small>{reason && reason !== '可用资源不足' ? reason : cost(obj.cost)}</small>
              </button>
            )
          })}
        </div>
      )}
      <p>每颗行星可建一项永久设施。熔岩与气态行星适合采能，岩质行星利于造船，冰封行星利于科研。</p>
    </section>
  )
}
export function IntelGame({ g, id }: Props & { id: number }) {
  const { action, port } = useGame()
  const [op, pick] = useState<Scheme>('verify')
  if (!g.world.full) return null
  if (!g.contacts.includes(id)) {
    if (!id || !g.stars[id]?.report?.tech || g.world.colonies.includes(id)) return null
    const order = { kind: 'intrigue', id, op: 'aid', port } as const,
      reason = domainBlock(g, order)
    return (
      <section className="deep-card">
        <div className="heading">
          <b>
            <RadioTower />
            援助接触
          </b>
        </div>
        <p>
          {g.world.domain.dispatches[id]?.text ??
            '已收到文明信号。即使对方保持沉默，也可先赠送物资争取署名回执。'}{' '}
          暴露 +10，解除静默。
        </p>
        <button className="do-order" disabled={!!reason} onClick={() => action(order)}>
          <b>{reason ?? '派遣援助特使'}</b>
          <small>{cost(schemes.aid.cost)}</small>
        </button>
      </section>
    )
  }
  const d = g.world.domain,
    known = d.dispatches[id]
  const order = { kind: 'intrigue', op, id, port } as const,
    reason = domainBlock(g, order)
  const arrival = g.year + 2 * transit(distance(g.stars[baseFor(g, id, port)], g.stars[id]))
  return (
    <section className="deep-card">
      <div className="heading">
        <b>
          <RadioTower />
          情报博弈
        </b>
        <small>{known ? known.sent + ' 年情报' : '暂无评估'}</small>
      </div>
      {known && (
        <>
          <p>{known.text}</p>
          <div className="gauges">
            {(['trust', 'fear', 'hate', 'profit'] as const).map((k, i) => (
              <div key={k}>
                {['信任', '恐惧', '仇恨', '利益'][i]} {known[k]}
                <span>
                  <i style={{ width: known[k] + '%' }} />
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="sub-tabs">
        {(Object.keys(schemes) as Scheme[]).map((k) => (
          <button key={k} aria-pressed={op === k} onClick={() => pick(k)}>
            {schemes[k].name}
          </button>
        ))}
      </div>
      <p>{schemes[op].effect}。暴露 +10，解除静默。</p>
      <button className="do-order" disabled={!!reason} onClick={() => action(order)}>
        <b>{reason ?? '派出特使'}</b>
        <small>{cost(schemes[op].cost)}</small>
      </button>
      {!reason && <small>预计 {arrival} 年回报 · 关系读数取自回信发出时</small>}
    </section>
  )
}
export function Ark({ g }: Props) {
  const { action } = useGame()
  const [armed, set] = useState(false)
  const a = g.world.domain.ship
  if (!g.world.ark) return null
  return (
    <section className="deep-card">
      <div className="heading">
        <b>
          <Rocket />
          方舟指挥舱
        </b>
        <small>{g.world.nomad ? '已流浪 ' + (g.world.nomad - 1) * 10 + ' 年' : '停泊太阳系'}</small>
      </div>
      <div className="gauges">
        {(['food', 'hull'] as const).map((k, i) => (
          <div key={k} className={a[k] <= 20 ? 'critical' : ''}>
            {i ? '船体' : '补给'} {a[k]}%
            <span>
              <i style={{ width: a[k] + '%' }} />
            </span>
          </div>
        ))}
      </div>
      <p>
        流浪每十年消耗 {a.modules.includes('garden') ? 3 : 9} 补给、{a.modules.includes('drive') ? 3 : 6}{' '}
        船体。维持百年且能源至少 120 可完成流浪，也可在舰队面板重建家园。
      </p>
      {(Object.keys(shipOrders) as ShipOrder[]).map((op) => {
        const order = { kind: 'ark', op } as const,
          reason = domainBlock(g, order),
          m = shipOrders[op]
        if (op === 'depart' && g.world.nomad) return null
        return (
          <button
            key={op}
            disabled={!!reason}
            className={'module-line ' + (op === 'depart' ? 'departure' : '')}
            onClick={() => {
              if (op === 'depart' && !armed) {
                set(true)
                return
              }
              action(order)
              set(false)
            }}
          >
            <span>
              <b>{op === 'depart' && armed ? '确认放弃地球' : m.name}</b>
              <small>{m.effect}</small>
            </span>
            <small>{reason ?? cost(m.cost)}</small>
          </button>
        )
      })}
    </section>
  )
}
export function Tide({ g }: Props) {
  const { open } = useGame()
  if (!g.world.full) return null
  const w = g.world,
    f = w.domain.forecast,
    lo = tideLoss(w, 0, w.tidePlan ?? undefined),
    hi = tideLoss(w, 11, w.tidePlan ?? undefined)
  return (
    <button className="map-link forecast-link" onClick={() => open('defense')}>
      <ShieldCheck />
      <span>
        {f.due} 年 · {f.kind}
        <small>
          预计稳定度 −{lo} 至 −{hi}　{w.tidePlan ? '已部署' : f.due - 20 + ' 年可部署'}
        </small>
      </span>
      <ChevronRight />
    </button>
  )
}
export function ArkLink({ g }: Props) {
  const { tab } = useGame()
  const a = g.world.domain.ship
  return (
    <button className="map-link" onClick={() => tab('civil')}>
      <Wrench />
      方舟管理 · 补给 {a.food}%　船体 {a.hull}%<ChevronRight />
    </button>
  )
}
export function Squadron({ g, f }: Props & { f: Front }) {
  const { fleet, setFleet, port } = useGame()
  const plan = battlePlan(g, f, port, fleet)
  return (
    <section className="squadron">
      <div className="heading">
        <b>舰队编制</b>
        <small>航速 {plan.speed.toFixed(2)}c</small>
      </div>
      <div className="ship-count">
        {(['light', 'heavy'] as const).map((k) => (
          <label key={k}>
            {k === 'light' ? '轻舰' : '重舰'}
            <select
              aria-label={k === 'light' ? '轻舰数量' : '重舰数量'}
              value={fleet[k]}
              onChange={(e) => setFleet({ ...fleet, [k]: Number(e.target.value) })}
            >
              {Array.from({ length: k === 'light' ? 5 : 4 }, (_, i) => (
                <option key={i} value={i}>
                  {i} 艘
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="sub-tabs">
        {(Object.keys(tactics) as Tactic[]).map((k) => (
          <button key={k} aria-pressed={k === fleet.tactic} onClick={() => setFleet({ ...fleet, tactic: k })}>
            {tactics[k]}
          </button>
        ))}
      </div>
      <small>
        敌方采用{tactics[plan.enemy]}，{tactics[fleet.tactic]}克制{tactics[counters[fleet.tactic]]}。战术修正{' '}
        {plan.bonus > 0 ? '+' : ''}
        {plan.bonus}。
      </small>
      <small>
        {fleet.tactic === 'screen' && fleet.light >= 3
          ? '拦截屏障已就绪，本舰队能阻止追击。'
          : '重舰火力强、航速低。至少三艘轻舰采用拦截可阻止本次追击。'}
      </small>
    </section>
  )
}
