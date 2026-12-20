import { drawHull, hullOf, hulls } from './renderer/Ships'
import { interceptRisk } from './engine/war'
import { PortPicker, portName } from './PortPicker'
import type { Port } from './engine/ports'
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Gem,
  MapPin,
  Orbit,
  Radio,
  Rocket,
  Telescope,
} from 'lucide-react'
import { ColonyDesk, ColonyBanner } from './ColonyDesk'
import { colonyName } from './engine/colony'
import { useGame } from './store'
import { distance, spectra, transit } from './engine/galaxy'
import { grants } from './engine/survey'
import { type PublicGame } from './engine/simulation'
import {
  course,
  destinationSummary,
  missionsAt,
  onMap,
  routeName,
  returning,
  surveyInFlight,
  type Mission,
  type Sector,
  type Route,
} from './navigation'

function ShipBadge({ route }: { route: Route }) {
  const type = hullOf(route)
  if (!type) return <Radio />
  return (
    <canvas
      role="img"
      aria-label={hulls[type][0]}
      width={144}
      height={88}
      style={{ width: 63, height: 38 }}
      ref={(el) => {
        const ctx = el?.getContext('2d')
        if (!ctx) return
        ctx.setTransform(2, 0, 0, 2, 86, 44)
        ctx.clearRect(-43, -22, 72, 44)
        drawHull(ctx, type, 46, hulls[type][1], 0)
      }}
    />
  )
}

const modes = { survey: '测绘', industry: '开发', colonies: '殖民地', contact: '联络', flight: '在途' }
const prompts = {
  survey: '选择一颗星进行测绘',
  industry: '寻找可开发的星系',
  colonies: '管理人类殖民地',
  contact: '选择联络对象',
  flight: '追踪在途任务',
}
const empty = {
  survey: '暂无新目标。也可以点击其他恒星。',
  industry: '未收到可用报告。先测绘一颗近星。',
  colonies: '研究「文明工程」第 1 级后，在「开发」中对已探明的无人星系派遣殖民舰。收到回执即可建设。',
  contact: '目前还没有收到文明信号。',
  flight: '目前没有在途任务。',
}
const notes: Record<Mission, string> = {
  attack: '远征将按抵达时的战力结算，幸存的敌军可能反击出发港。',
  probe: '回传后获得星系报告和科研点。',
  scout: '以 0.9 倍光速侦察，不触发对方响应。',
  signal: '回信受光速限制，对方也可能保持沉默。',
  mine: '收到矿场回执后，每回合物质 +6。',
  colony: '收到殖民回执后，每回合能源、物质和科研各 +5。',
  settle: '方舟抵达时若仍无人居住，可重建家园。',
  trade: '收到技术资料后，科研 +90。',
  ally: '收到同意结盟的回信后生效。',
}
function Price({ value }: { value: readonly number[] }) {
  return <>{value.flatMap((n, i) => (n ? [n + ' ' + ['能源', '物质', '科研'][i]] : [])).join(' · ')}</>
}
export function SurveyGoal({ g }: { g: PublicGame }) {
  const n = g.world.scans.length
  const grant = grants.find((m) => m.count > n)
  return (
    <div className="survey-goal">
      <div>
        <Telescope />
        星图测绘
        <span>
          {n} / {grant?.count ?? 99} 处
        </span>
      </div>
      <div className="survey-meter">
        <i style={{ width: (100 * n) / (grant?.count ?? 99) + '%' }} />
      </div>
      <small>
        {grant
          ? '再收到 ' + (grant.count - n) + ' 份新星系报告，获得' + grant.label
          : '阶段奖励已领完，新星系仍可获得科研点。'}
      </small>
    </div>
  )
}
export function MapTabs({ g }: { g: PublicGame }) {
  const { sector, plot, panel, overview } = useGame()
  return (
    <div className="mission-filters">
      <button aria-pressed={panel === 'overview'} onClick={() => overview()}>
        态势
      </button>
      {(Object.keys(modes) as Sector[]).map((k) =>
        (k === 'industry' || k === 'colonies') && !g.world.full ? null : (
          <button key={k} aria-pressed={panel === 'plot' && sector === k} onClick={() => plot(k)}>
            {modes[k]}
          </button>
        ),
      )}
    </div>
  )
}
export function PlanPanel({
  g,
  ids,
  review,
  preview,
  highlight,
}: {
  g: PublicGame
  ids: number[]
  review?: () => void
  preview: number | null
  highlight: (id: number | null) => void
}) {
  const { sector, waypoint: id, plot, select, open, can, port } = useGame()
  const positions = g.stars
  const star = id !== null ? g.stars[id] : null
  return (
    <section className="scroll plot-panel" key={sector + '-' + id}>
      {id === null ? (
        <>
          <MapTabs g={g} />
          <h3>{prompts[sector]}</h3>
          {sector !== 'flight' && sector !== 'colonies' && <PortPicker g={g} />}
          <p className={ids.length ? 'plot-help' : undefined}>
            {!ids.length
              ? empty[sector]
              : sector === 'survey'
                ? '近星回传更快，远星首次测绘有额外科研。'
                : sector === 'industry'
                  ? '以已送达的报告为准。可派采矿船、殖民舰或复原光谱。'
                  : sector === 'colonies'
                    ? '点击领地查看产出，建设电站、精炼厂或研究院。'
                    : sector === 'contact'
                      ? '已收到信号的星系可发信。确认双向接触后可交换技术。'
                      : '选择任务，在星图上查看航线和进度。'}
          </p>
          {ids.map((i, n) => {
            const s = positions[i],
              info = course(
                g,
                i,
                'probe',
                sector === 'flight'
                  ? g.routes.find((r) => r.to === i)?.from
                  : sector === 'colonies'
                    ? 0
                    : port,
              )
            return (
              <button
                className="destination"
                key={i}
                data-highlight={preview === i}
                onMouseEnter={() => highlight(i)}
                onMouseLeave={() => highlight(null)}
                onFocus={() => highlight(i)}
                onBlur={() => highlight(null)}
                onClick={() => plot(sector, i)}
              >
                <span>{n < 3 ? n + 1 : <MapPin />}</span>
                <div>
                  <strong>{sector === 'colonies' ? colonyName(g, i) : s.name}</strong>
                  <small>
                    {sector === 'colonies' ? s.name + ' · ' : ''}
                    {sector !== 'colonies' && g.world.colonies.length > 0
                      ? portName(g, info.from) + ' · '
                      : ''}
                    {info.d.toFixed(1)} 光年
                    {sector === 'survey' && info.bonus > 0 ? ' · 首测 +' + info.bonus + ' 科研' : ''}
                  </small>
                </div>
                <em>{destinationSummary(g, i, sector, port)}</em>
                <ChevronRight />
              </button>
            )
          })}
          {sector === 'survey' && <SurveyGoal g={g} />}
          {sector !== 'survey' && !ids.length && (
            <button className="map-link" onClick={() => plot(sector === 'colonies' ? 'industry' : 'survey')}>
              {sector === 'colonies' ? '前往开发' : '去测绘'}
              <ChevronRight />
            </button>
          )}
        </>
      ) : (
        star && (
          <>
            <button className="back-targets" onClick={() => plot(sector)}>
              <ChevronLeft />
              返回{modes[sector]}列表
            </button>
            <div className="star-title">
              <h3>{star.name}</h3>
              <button onClick={() => select(id)} title="查看星系详情">
                <Orbit />
                星系详情
              </button>
            </div>
            <small>
              {spectra[star.type][0]}　·　距太阳系 {distance(star, g.stars[0]).toFixed(1)} 光年
            </small>
            {sector === 'flight' ? (
              <div className="tracking">
                {g.routes
                  .filter((r) => r.to === id)
                  .map((r, i) => (
                    <div className="route-progress" key={i}>
                      <strong>
                        <ShipBadge route={r} />
                        {routeName(r)}
                        <em>还需 {r.due - g.year} 年</em>
                      </strong>
                      <div className="survey-meter">
                        <i style={{ width: (100 * (g.year - r.sent)) / (r.due - r.sent) + '%' }} />
                      </div>
                      <small>
                        {returning(r)
                          ? star.name + ' → ' + portName(g, r.from)
                          : portName(g, r.from) + ' → ' + star.name}
                        <br />
                        {r.sent} 年出发　·　{r.due} 年{returning(r) ? '传回' : '抵达'}
                      </small>
                      {['probe', 'scout', 'signal', 'mine', 'colony', 'attack', 'contract'].includes(
                        r.kind,
                      ) && (
                        <p>
                          {r.kind === 'signal' ? '最快收到回音' : '预计数据传回'}　
                          {r.due + transit(distance(star, g.stars[r.from]))} 年
                        </p>
                      )}
                    </div>
                  ))}
                <p>任务已出发。可以继续下令，或推进 10 年。</p>
                <button className="map-link" onClick={() => plot('survey')}>
                  <Crosshair />
                  选择其他目标
                </button>
              </div>
            ) : g.world.colonies.includes(id) ? (
              <ColonyDesk g={g} id={id} />
            ) : (
              <>
                <div className="intel-strip">
                  {star.report ? (
                    <>
                      {star.report.year} 年报告　
                      {star.report.tech ? '科技 ' + star.report.tech + ' 级' : '未发现文明'}
                      {star.report.richness ? ' · 丰度 ' + star.report.richness + '%' : ''}
                    </>
                  ) : (
                    '尚无报告 · 资源和文明情况未知'
                  )}
                </div>
                {surveyInFlight(g, id) && (
                  <button className="back-targets" onClick={() => plot('flight', id)}>
                    <Radio />
                    已有探测任务，查看进度
                  </button>
                )}
                {onMap(g, id) && (
                  <button className="relic-link" onClick={() => open('relic')}>
                    <Gem />
                    复原此处光谱
                    <ChevronRight />
                  </button>
                )}
                <MissionChoice g={g} id={id} sector={sector} can={can} />
              </>
            )}
          </>
        )
      )}
      {review && (
        <button className="return-advice" onClick={review}>
          查看建议
        </button>
      )}
    </section>
  )
}
type Props = { g: PublicGame; id: number; sector: Sector; can: ReturnType<typeof useGame.getState>['can'] }
function missionFor(g: PublicGame, id: number, sector: Sector, requested: Mission | null, port: Port) {
  const options = missionsAt(g, id, sector)
  const kind = requested && options.includes(requested) ? requested : options[0]
  return { options, kind, info: course(g, id, kind, port) }
}
function MissionChoice({ g, id, sector, can }: Props) {
  const { mission, setMission, port, battle } = useGame()
  const { options, kind, info } = missionFor(g, id, sector, mission, port)
  const reason = can(kind, id, port)
  return (
    <>
      {kind !== 'settle' && <PortPicker g={g} target={id} />}
      <label className="mission-picker">
        行动
        <select aria-label="航行任务" value={kind} onChange={(e) => setMission(e.target.value as Mission)}>
          {options.map((k) => (
            <option key={k} value={k}>
              {course(g, id, k).label}
            </option>
          ))}
        </select>
      </label>
      <div className="itinerary">
        <div>
          <span>离开{portName(g, info.from)}</span>
          <b>{g.year} 年</b>
        </div>
        <div>
          <span>抵达{g.stars[id].name}</span>
          <b>{info.arrival} 年</b>
        </div>
        {kind !== 'settle' && (
          <div>
            <span>
              {info.radio ? '最早回音' : kind === 'probe' || kind === 'scout' ? '数据传回' : '预计回执'}
            </span>
            <b>{info.reply} 年</b>
          </div>
        )}
      </div>
      <p>
        {!(reason?.includes('封锁') || reason?.includes('交战区')) && notes[kind]}
        {kind === 'signal' && interceptRisk(g, info.from, g.human.exposure + info.exposure) && (
          <strong className="blocked-note">发信后暴露度将达到 50% 以上，赤潮军团可能追踪到出发港。</strong>
        )}
        {info.bonus > 0 ? ' 首次测绘额外获得 ' + info.bonus + ' 科研。' : ''}
      </p>
      {g.war.fronts.some((f) => f.id === id) && (
        <button className="map-link" onClick={() => battle(id)}>
          查看战线与封锁时间
        </button>
      )}
      <div className="fuel">
        <span>{kind === 'signal' && g.human.silent ? '发信将解除静默' : '确认派遣时扣费'}</span>
        <span>暴露 +{info.exposure}</span>
      </div>
      {reason && (
        <small className="blocked-note">
          {reason === '可用资源不足' ? '可切换其他任务或推进时间补给。' : reason}
        </small>
      )}
    </>
  )
}
export function LaunchBar({ g }: { g: PublicGame }) {
  const { waypoint: id, sector, mission, can, command, build, plot, port } = useGame()
  if (id === null || sector === 'flight') return null
  if (g.world.colonies.includes(id)) return <ColonyBanner key={id} g={g} id={id} />
  const { kind, info } = missionFor(g, id, sector, mission, port)
  const reason = can(kind, id, port)
  const launch = () => {
    if (g !== useGame.getState().game || can(kind, id, port)) return
    if (kind === 'probe' || kind === 'signal') command(kind, id, port)
    else build(kind, id, port)
    if (useGame.getState().game !== g) plot('flight', id)
  }
  return (
    <div className="launch-bar">
      <div>
        <strong>
          {portName(g, info.from)} → {g.stars[id].name}
        </strong>
        <small>
          {info.d.toFixed(1)} 光年 · {info.arrival} 年抵达
        </small>
      </div>
      <button
        className="dispatch"
        disabled={!!reason}
        onClick={launch}
        title={reason === '可用资源不足' ? info.label : (reason ?? info.label)}
      >
        <Rocket />
        <span>
          {['mine', 'colony', 'scout'].includes(kind) ? '派遣' + info.label : info.label}
          <small>
            <Price value={info.price} />
          </small>
        </span>
      </button>
    </div>
  )
}
