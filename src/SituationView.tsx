import type { CSSProperties } from 'react'
import {
  ShieldAlert,
  ShieldCheck,
  Sun,
  Swords,
  Orbit,
  Landmark,
  Pickaxe,
  Gem,
  Radio,
  Store,
  Rocket,
  MessagesSquare,
  History,
  ChevronRight,
  X,
  Crosshair,
  Radar,
  ScanLine,
  type LucideIcon,
} from 'lucide-react'
import type { PublicGame } from './engine/simulation'
import { maskCost } from './engine/hunt'
import { warContact, banners, battlePlan, canDefend, raidCost, market, offerBlock } from './engine/war'
import { force, lenses, remaining, tint, type Spot, type Lens } from './situation'
import { useGame } from './store'
import { MapTabs } from './Expedition'
import { portName } from './PortPicker'

const icons: Record<Spot['kind'], LucideIcon> = {
  assembly: MessagesSquare,
  recon: Radio,
  battle: Swords,
  raid: ShieldAlert,
  strike: ShieldAlert,
  tide: Sun,
  home: Orbit,
  colony: Landmark,
  mine: Pickaxe,
  site: Gem,
  signal: Radio,
  trader: Store,
  event: MessagesSquare,
  follow: History,
  flight: Rocket,
}
export const accent = (s: Spot) => ({ '--ink': tint(s) }) as CSSProperties
export function SpotIcon({ s }: { s: Spot }) {
  const Glyph = s.secured ? ShieldCheck : icons[s.kind]
  return <Glyph aria-hidden />
}

export function Balance({ s }: { s: Spot }) {
  const f = s.front
  if (!f || f.winner) return null
  const blue = force(f, 'blue'),
    red = force(f, 'red')
  return (
    <span className="battle-balance" aria-label={'预计战力，星环联约 ' + blue + '，赤潮军团 ' + red}>
      <b>{blue}</b>
      <span>
        <i style={{ width: (100 * blue) / (blue + red) + '%' }} />
      </span>
      <b>{red}</b>
    </span>
  )
}

function pinText(s: Spot, g: PublicGame) {
  if (!s.due) return s.caption
  const years = s.due - g.year + '年'
  if (s.kind === 'battle') return years + (s.front!.clash > g.year ? '后交战' : '后收报')
  if (s.kind === 'trader') return years + '后离港'
  if (s.kind === 'tide') return (s.secured ? '已部署' : '预报') + ' · ' + years
  if (s.kind === 'flight') return s.caption
  if (s.kind === 'raid' || s.kind === 'strike') return (s.secured ? '已防护' : '来袭') + ' · ' + years
  return s.caption + ' · ' + years
}
export function SpotPin({
  s,
  g,
  active,
  bind,
  choose,
}: {
  s: Spot
  g: PublicGame
  active: boolean
  bind: (el: HTMLButtonElement | null) => void
  choose: () => void
}) {
  return (
    <button
      className="spot-pin"
      data-kind={s.kind}
      data-urgent={s.urgent}
      aria-pressed={active}
      style={accent(s)}
      aria-label={'定位' + s.title + ' · ' + s.caption + ' ' + remaining(g, s)}
      ref={bind}
      onClick={choose}
    >
      <SpotIcon s={s} />
      <span>
        <strong>{s.title}</strong>
        <small>{pinText(s, g)}</small>
      </span>
      <Balance s={s} />
    </button>
  )
}

type Props = { g: PublicGame; items: Spot[]; active?: Spot }

export function SituationLink({ g, items }: { g: PublicGame; items: Spot[] }) {
  const overview = useGame((s) => s.overview)
  const alert = items.find((s) => s.urgent)
  const fights = items.filter((s) => s.front && !s.front.winner).length
  return (
    <button
      className="situation-link"
      title="星区态势 (G)"
      onClick={() => overview(alert?.key)}
      data-danger={!!alert}
    >
      {alert ? <ShieldAlert /> : <Radar />}星区态势
      {alert ? (
        <b>
          {alert.caption} · {remaining(g, alert)}
        </b>
      ) : (
        g.world.full && <b>{fights ? fights + ' 处战线' : g.war.fronts.length ? '战报已达' : '监听中'}</b>
      )}
    </button>
  )
}

export function SituationList({ g, items, active, review }: { review?: () => void } & Props) {
  const { lens, overview } = useGame()
  return (
    <section className="scroll plot-panel situation-panel">
      <MapTabs g={g} />
      <div className="situation-heading">
        <h3>
          {lens === 'all' ? '星区动态' : lenses[lens] + '动态'}
          <small>{items.length}</small>
        </h3>
        {review && (
          <button onClick={review}>
            查看建议
            <ChevronRight />
          </button>
        )}
      </div>
      {items.length === 0 && (
        <div className="empty-signals">
          <ScanLine />
          暂无{lenses[lens]}动态
        </div>
      )}
      <div className="situation-feed">
        {items.map((s) => (
          <button
            key={s.key}
            style={accent(s)}
            data-kind={s.kind}
            aria-pressed={active === s}
            onClick={() => overview(s.key, lens)}
          >
            <span className="spot-glyph">
              <SpotIcon s={s} />
            </span>
            <span className="spot-summary">
              <strong>{s.title}</strong>
              <small>
                {s.caption}
                {s.front?.sorties.length ? ' · 已派 ' + s.front.sorties.length + ' 队' : ''}
              </small>
            </span>
            <span className="spot-time">
              {s.due ? '余 ' + remaining(g, s) : ''}
              <Balance s={s} />
            </span>
            <Crosshair />
          </button>
        ))}
      </div>
    </section>
  )
}

function Operations({ g, s }: { g: PublicGame; s: Spot }) {
  const { battle, actWar, port, fleet, open, plot, systemAt, select, tab } = useGame()
  const { front: f, raid: r, id } = s
  const localFront = g.war.fronts.find((t) => t.id === id)
  const inspect = localFront ? (
    <button onClick={() => battle(id)}>{localFront.winner ? '查看战报' : '查看战线'}</button>
  ) : null
  if (s.kind === 'recon') {
    const cost = maskCost(g.world.levels[4])
    const poor = g.human.energy < cost.energy || g.human.science < cost.science
    return (
      <>
        <button onClick={() => tab('research')}>研究隐匿</button>
        <button
          className="spot-action"
          disabled={s.secured || poor}
          onClick={() => actWar({ kind: 'mask', id, due: s.due! })}
        >
          {s.secured ? '已干扰' : poor ? '储备不足' : '干扰扫描'}
        </button>
      </>
    )
  }
  if (f) {
    const plan = battlePlan(g, f, port, fleet)
    return (
      <>
        <button onClick={() => battle(id)}>
          {f.winner ? '查看战报' : g.year >= f.clash ? '战线详情' : '阵营与编队'}
          <ChevronRight />
        </button>
        {!f.winner && g.year < f.clash && (
          <button
            className="spot-action"
            disabled={!!plan.reason}
            onClick={() => actWar({ kind: 'sortie', id, port, fleet })}
          >
            {plan.reason ?? (plan.power ? '派出增援' : '派观测舰')}
            <small>
              {plan.energy} 能源 · {plan.matter} 物质
            </small>
          </button>
        )}
      </>
    )
  }
  if (r)
    return (
      <>
        <button onClick={() => battle()}>查看战局</button>
        {!r.guarded && (
          <button
            className="spot-action"
            disabled={!canDefend(g, r)}
            onClick={() => actWar({ kind: 'defend', raid: r.id })}
          >
            {canDefend(g, r) ? '部署护航' : '护航储备不足'}
            <small>
              {raidCost.energy} 能源 · {raidCost.matter} 物质
            </small>
          </button>
        )}
      </>
    )
  switch (s.kind) {
    case 'assembly':
      return <button onClick={() => open('assembly')}>进入星际议会</button>
    case 'strike':
    case 'tide':
      return (
        <button onClick={() => open('defense')}>
          查看防线
          <ChevronRight />
        </button>
      )
    case 'event':
      return (
        <button onClick={() => open('decision')}>
          处理提案
          <ChevronRight />
        </button>
      )
    case 'follow':
      return <button onClick={() => open('log')}>追溯日志</button>
    case 'trader': {
      const { prices } = market(g)
      return (
        <>
          {(['fuel', 'ore'] as const).map((item) => {
            const reason = offerBlock(g, item)
            const label = item === 'fuel' ? '兑换能源' : '兑换物质'
            return (
              <button
                className="spot-barter"
                key={item}
                disabled={!!reason}
                onClick={() => actWar({ kind: 'barter', item })}
              >
                {label}
                <small>
                  {reason ??
                    (item === 'fuel'
                      ? '物质 −30　能源 +' + prices.fuel[0]
                      : '能源 −35　物质 +' + prices.ore[1])}
                </small>
              </button>
            )
          })}
          <button onClick={() => battle(undefined, true)}>
            商队交易
            <ChevronRight />
          </button>
        </>
      )
    }
    case 'flight':
      return (
        <button onClick={() => plot('flight', id)}>
          追踪航线
          <ChevronRight />
        </button>
      )
    case 'signal':
      return (
        <>
          {g.world.full && (
            <button
              onClick={() => {
                select(id)
                tab('diplo')
              }}
            >
              外交档案
            </button>
          )}
          <button onClick={() => plot('contact', id)}>
            规划联络
            <ChevronRight />
          </button>
        </>
      )
    case 'mine':
    case 'site':
      return (
        <>
          {inspect ?? <button onClick={() => systemAt(id)}>星系详情</button>}
          <button onClick={() => plot('industry', id)}>
            {g.world.blockades[id] ? '开发限制' : '规划开发'}
            <ChevronRight />
          </button>
        </>
      )
    case 'colony':
    case 'home':
      return (
        <>
          {inspect ?? <button onClick={() => systemAt(id)}>查看行星</button>}
          {id ? (
            <button onClick={() => plot('colonies', id)}>
              管理殖民地
              <ChevronRight />
            </button>
          ) : (
            <button onClick={() => tab('civil')}>
              管理文明
              <ChevronRight />
            </button>
          )}
        </>
      )
  }
}

export function SituationOverlay({ g, items, active: s }: Props) {
  const { overview, lens, battle, port, fleet } = useGame()
  const plan = s?.front && s.front.clash > g.year ? battlePlan(g, s.front, port, fleet) : null
  const alert = items.find((i) => i.urgent)
  return (
    <>
      <nav className="situation-lenses" aria-label="星区态势筛选">
        {(Object.keys(lenses) as Lens[]).map((k) => (
          <button
            key={k}
            aria-label={lenses[k] + '态势'}
            data-alert={k === 'war' && !!alert}
            aria-pressed={k === lens}
            onClick={() => overview(undefined, k)}
          >
            {k === 'all' && <Radar />}
            {lenses[k]}
            <small>{k === 'all' ? items.length : items.filter((i) => i.lens === k).length}</small>
          </button>
        ))}
      </nav>
      {s ? (
        <section aria-label="星图动态详情" className="spot-detail" style={accent(s)} key={s.key}>
          <button className="spot-close" title="关闭动态详情" onClick={() => overview(undefined, lens)}>
            <X />
          </button>
          <div className="spot-copy">
            <div>
              <SpotIcon s={s} />
              <strong>{s.title}</strong>
              <em>
                {s.caption} {s.due ? ' · 余 ' + remaining(g, s) : ''}
              </em>
              <Balance s={s} />
            </div>
            <p>{s.detail}</p>
            {plan && !plan.reason && (
              <small>
                {portName(g, plan.from)}出发 · {plan.due} 年抵达 ·{' '}
                {plan.power ? banners[plan.side] + '战力 +' + plan.power + '，暴露 +8' : '观测回报 +36 科研'}
              </small>
            )}
          </div>
          <div className="spot-options">
            <Operations s={s} g={g} />
          </div>
        </section>
      ) : (
        <div className="situation-legend">
          {alert ? (
            <button className="spot-alarm" onClick={() => overview(alert.key)}>
              <ShieldAlert />
              {alert.title} · {alert.caption}　余 {remaining(g, alert)}
              <ChevronRight />
            </button>
          ) : g.world.full && warContact(g.war) && (lens === 'all' || lens === 'war') ? (
            <button className="score-link" onClick={() => battle()} title="进入战局">
              <i />
              星环联约{' '}
              <b>
                {g.war.score.blue} ∶ {g.war.score.red}
              </b>{' '}
              赤潮军团
              <i />
              <ChevronRight />
            </button>
          ) : null}
          <small>点标记查看动态，点恒星规划航线</small>
        </div>
      )}
    </>
  )
}
