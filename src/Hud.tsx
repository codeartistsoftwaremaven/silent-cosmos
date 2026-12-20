import { battlePlan } from './engine/war'
import { AssemblyLink } from './Assembly'
import { IntelGame, Ark, ArkLink, Tide } from './DeepSpace'
import { PortPicker, portName } from './PortPicker'
import { baseFor } from './engine/ports'
import { WarPanel, WarOverlay } from './WarPanel'
import { useEffect, useState, useMemo } from 'react'
import { situations } from './situation'
import { SituationList, SituationLink, SituationOverlay } from './SituationView'
import { TreeBoard, TreeInspector, useTree } from './DevelopmentTree'
import {
  MessagesSquare,
  Check,
  Minimize2,
  Maximize2,
  Atom,
  AudioLines,
  BookOpen,
  Box,
  ChevronRight,
  ChevronsRight,
  Eye,
  Handshake,
  HeartPulse,
  History,
  Landmark,
  Orbit,
  Pause,
  RadioTower,
  Rocket,
  Satellite,
  ScanLine,
  Signal,
  StepForward,
  Sun,
  Telescope,
  Users,
  ShieldCheck,
  Gem,
  VolumeX,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useGame, type Panel } from './store'
import { costs, orders, production, type Order, type PublicGame } from './engine/simulation'
import { fragments, projects, type Project } from './engine/campaign'
import { distance, spectra, transit } from './engine/galaxy'
import { ColonyDesk } from './ColonyDesk'
import { colonyName, facilities, type Facility } from './engine/colony'
import { Flight } from './Interactions'
import { ContactCard } from './Council'
import { AdviceScreen, useAdvice, type AdviceState } from './AdviceScreen'
import { objective, threat, type Goal } from './guide'
import { incidents } from './engine/decisions'
import { eligible } from './engine/relics'
import { LaunchBar, PlanPanel } from './Expedition'
import { targets, eta, routeName, recentScan, destinationSummary } from './navigation'
import Chart from './renderer/Chart'

const dockNames = { bridge: '指挥台', plot: '星图行动', war: '战局', all: '全部操作' } as const
const nav: [Panel, LucideIcon, string][] = [
  ['star', Orbit, '星系'],
  ['civil', Landmark, '文明'],
  ['research', Atom, '科研'],
  ['fleet', Rocket, '舰队'],
  ['diplo', Handshake, '外交'],
  ['intel', ScanLine, '情报'],
]
const actions: Record<Order, [LucideIcon, string]> = {
  plant: [Zap, '能源 +14，物质 +2 / 回合 · 暴露 +5'],
  station: [Telescope, '观测 +14 光年，科研 +4 / 回合 · 能源 −5'],
  research: [Atom, '提升航速与防御，有概率科技跃迁'],
  probe: [Satellite, '暴露 +10，抵达后光速回传'],
  signal: [RadioTower, '暴露 +24，传播速度 1 光年 / 年'],
  silence: [VolumeX, '暴露 −16，持续至下次发信'],
}
function Cost({ values }: { values: readonly number[] }) {
  return (
    <span className="cost">
      {values.map((v, i) => {
        const Icon = [Zap, Box, Atom][i]
        return v ? (
          <span key={i} title={['能源', '物质', '科研点'][i]}>
            <Icon />
            {v}
          </span>
        ) : null
      })}
    </span>
  )
}
function Action({ id }: { id: Order | Project }) {
  const { can, command, build, port, selected } = useGame()
  const disabled = can(id, selected, port),
    isProject = id in projects
  const project = projects[id as Project]
  const [Icon, desc] = isProject ? [Rocket, project[4]] : actions[id as Order]
  return (
    <button
      className="act"
      disabled={!!disabled}
      title={disabled ?? desc}
      onClick={() =>
        isProject ? build(id as Project, selected, port) : command(id as Order, selected, port)
      }
    >
      <span>
        <Icon />
        {isProject ? project[0] : orders[id as Order]}
        <Cost values={isProject ? (project.slice(1, 4) as number[]) : costs[id as Order]} />
      </span>
      <small>
        {disabled && disabled !== '需要前置科技' && disabled !== '可用资源不足' ? disabled : desc}
      </small>
    </button>
  )
}
function Readout({ game: g }: { game: PublicGame }) {
  const { selected, open, port } = useGame()
  const s = g.stars[selected],
    d = distance(s, g.stars[0]),
    report = s.report
  const colony = g.world.colonies.includes(selected)
  const from = baseFor(g, selected, port),
    trip = distance(g.stars[from], s)
  return (
    <>
      <div className="portrait" style={{ color: spectra[s.type][1] }}>
        <i />
        <b />
        <span />
      </div>
      <div className="star-title">
        <h3>{s.name}</h3>
        <button title="恒星系视角" onClick={() => open('system')}>
          <Orbit />
        </button>
      </div>
      <small>
        {spectra[s.type][0]}　 /　{' '}
        {selected ? d.toFixed(1) + ' 光年' : g.world.nomad ? '母星遗址' : '人类母星'}
      </small>
      <div className="stats">
        <div>
          资源丰度<b>{report?.richness ? report.richness + '%' : '未探明'}</b>
        </div>
        <div>
          文明迹象
          <b>
            {!selected
              ? g.world.nomad
                ? '方舟'
                : '人类'
              : colony
                ? '人类殖民地'
                : !report
                  ? '观测盲区'
                  : report.tech
                    ? '科技 ' + report.tech + ' 级'
                    : '未发现'}
          </b>
        </div>
        {selected > 0 && (
          <div>
            情报来源
            <b className={report ? 'alert' : ''}>
              {report ? report.origin + ' · ' + report.year + ' 年' : '尚无情报'}
            </b>
          </div>
        )}
      </div>
      {eligible(g.world, selected, d, report?.richness) && (
        <button className="relic-link" onClick={() => open('relic')}>
          <Gem />
          复原此处光谱
          <ChevronRight />
        </button>
      )}
      {colony ? (
        <ColonyDesk g={g} id={selected} />
      ) : selected ? (
        <>
          {g.routes
            .filter((r) => r.to === selected)
            .map((r, i) => (
              <Flight key={i} route={r} g={g} />
            ))}
          <ContactCard g={g} id={selected} />
          <IntelGame g={g} id={selected} />
          <h4>星际行动</h4>
          <PortPicker g={g} target={selected} />
          <Action id="probe" />
          <Action id="signal" />
          {g.world.full && report?.tech === 0 && (
            <>
              <Action id="mine" />
              <Action id="colony" />
            </>
          )}
          {g.world.full && g.contacts.includes(selected) && (
            <>
              <Action id="trade" />
              <Action id="ally" />
            </>
          )}
          <p>
            从{portName(g, from)}发信，最快 {g.year + 2 * transit(trip)} 年收到回音。探测数据预计于{' '}
            {g.year + transit(trip, g.speed) + transit(trip)} 年传回。
          </p>
        </>
      ) : (
        <>
          <Action id="plant" />
          <Action id="station" />
        </>
      )}
      <Action id="silence" />
    </>
  )
}
function Sidebar({ game: g }: { game: PublicGame }) {
  const { panel, dock, tab, selected, select, open } = useGame()
  if (!panel) return null
  const h = g.human,
    w = g.world
  const s = g.stars[selected]
  const items = nav.find((n) => n[0] === panel)!
  const Icon = items[1]
  return (
    <>
      <header>
        <Icon />
        {items[2]}
        <button className="back-desk" onClick={() => tab(dock)}>
          返回{dockNames[dock]}
          <ChevronRight />
        </button>
      </header>
      <section key={panel + selected} className="scroll">
        {panel === 'star' && <Readout game={g} />}
        {panel === 'civil' && (
          <>
            <h3 className="civil-title">{w.nomad ? '流浪舰队' : '人类文明'}</h3>
            <div className="stats">
              <div>
                能源设施<b>{h.plants} / 6</b>
              </div>
              <div>
                深空观测站<b>{h.stations} / 6</b>
              </div>
              <div>
                观测范围<b>{g.radius} 光年</b>
              </div>
              <div>
                通信状态<b>{h.silent ? '静默' : '开启'}</b>
              </div>
              {w.nomad > 0 && (
                <div>
                  流浪时间<b>{(w.nomad - 1) * 10} 年</b>
                </div>
              )}
              {w.full && (
                <>
                  <div>
                    矿场 / 殖民地
                    <b>
                      {w.mines.length} / {w.colonies.length}
                    </b>
                  </div>
                  <div>
                    护卫舰<b>{w.guards} 艘</b>
                  </div>
                  <div>
                    方舟<b>{w.ark ? '已就绪' : '未建造'}</b>
                  </div>
                </>
              )}
            </div>
            {w.full && !w.nomad && (
              <button
                className="map-link planet-access"
                onClick={() => {
                  select(0)
                  open('system')
                }}
              >
                <Orbit />
                开发太阳系行星
                <ChevronRight />
              </button>
            )}
            <Ark g={g} />
            {w.colonies.length > 0 && (
              <>
                <h4>人类殖民地</h4>
                {w.colonies.map((id) => (
                  <button key={id} className="row" onClick={() => select(id, true)}>
                    {colonyName(g, id)}
                    <small>管理领地</small>
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
            {!w.nomad && <Action id="plant" />}
            {!w.nomad && <Action id="station" />}
            <Action id="silence" />
            {w.full && !w.nomad && (
              <>
                <Action id="dyson" />
                <Action id="ascend" />
                <p>
                  飞升需掌握全部科技、建造采能环，并至少建立一处殖民地或完成一次技术交换。每百年发生辐射潮。基础物理、文明工程和护卫舰可降低稳定度损失。
                </p>
              </>
            )}
          </>
        )}
        {panel === 'research' && (
          <>
            <h3>科技等级　{h.tech}</h3>
            <p>
              航速 {g.speed.toFixed(2)}c　·　科研储备 {h.science}
            </p>
            <Action id="research" />
          </>
        )}
        {panel === 'fleet' && (
          <>
            <h3>{s.name}</h3>
            <p>点击星图可直接切换目标。航速 {g.speed.toFixed(2)}c</p>
            <PortPicker g={g} target={selected} />
            <Action id="probe" />
            {w.full && (
              <>
                {w.nomad > 0 && <Action id="settle" />}
                {(['mine', 'colony', 'scout', 'guard', 'attack', 'ark'] as const).map((id) => (
                  <Action key={id} id={id} />
                ))}
              </>
            )}
          </>
        )}
        {panel === 'diplo' && w.full && <AssemblyLink g={g} />}
        {panel === 'diplo' &&
          (w.colonies.includes(selected) ? (
            <>
              <h3>{s.name}</h3>
              <ColonyDesk g={g} id={selected} />
            </>
          ) : (
            <>
              <h3>{s.name}</h3>
              <p>
                {w.allies.includes(selected)
                  ? '同盟关系'
                  : g.contacts.includes(selected)
                    ? '已建立双向接触'
                    : '尚未建立联系'}
                　·　盟友 {w.allies.length} / 3
              </p>
              <ContactCard g={g} id={selected} />
              <PortPicker g={g} target={selected} />
              <Action id="signal" />
              <Action id="trade" />
              <Action id="ally" />
              <IntelGame g={g} id={selected} />
              <p>结盟需要先发信，收到回应后交换技术，再提议结盟。所有往来都受光速限制。</p>
            </>
          ))}
        {panel === 'intel' && (
          <>
            <h3>深空信号</h3>
            {w.full && (
              <>
                <p>
                  {fragments[w.decode - 1] ?? '天苑四原始信号尚未解析。'}　{w.decode}/3
                </p>
                {w.decode < 3 && (
                  <button className="row manual-tune" aria-label="手动调谐信号" onClick={() => open('tune')}>
                    <AudioLines />
                    手动调谐<small>免能源与科研</small>
                  </button>
                )}
                <Action id="decode" />
              </>
            )}
            <h4>已获情报</h4>
            {g.stars
              .filter((s) => s.id && s.report)
              .sort((a, b) => b.report!.tech - a.report!.tech)
              .map((s) => (
                <button className="row" key={s.id} onClick={() => select(s.id, true)}>
                  {s.name}
                  <small>
                    {w.colonies.includes(s.id)
                      ? '人类殖民地'
                      : s.report!.tech
                        ? '科技 ' + s.report!.tech + ' 级'
                        : '无人'}{' '}
                    · {s.report!.year} 年
                  </small>
                </button>
              ))}
          </>
        )}
        {panel !== 'intel' && panel !== 'star' && g.routes.length > 0 && (
          <>
            <h4>在途任务</h4>
            {g.routes.map((r, i) => (
              <Flight g={g} route={r} key={r.to + '-' + r.sent + '-' + i} />
            ))}
          </>
        )}
      </section>
    </>
  )
}

function Status({ g }: { g: PublicGame }) {
  const { open } = useGame()
  const h = g.human,
    inc = production(h, g.world)
  const items: [LucideIcon, string, string | number, number?][] = [
    [Zap, '能源', h.energy, inc.energy],
    [Box, '物质', h.matter, inc.matter],
    [Atom, '科研点', h.science, inc.science],
    [Users, '人口', h.population + ' 亿'],
    [HeartPulse, '稳定度', h.stability + '%'],
    [Eye, '暴露度', h.exposure + '%'],
  ]
  return (
    <div className="status">
      <div className="year">
        <Sun />
        <b>{g.year}</b> 年
      </div>
      {items.map(([Icon, name, value, delta]) => (
        <div key={name}>
          <Icon />
          <span>
            {name}
            <b key={value} className="resource-value">
              {value}{' '}
              {delta != null && (
                <em>
                  {delta >= 0 ? '+' : ''}
                  {delta}
                </em>
              )}
            </b>
          </span>
        </div>
      ))}
      <button title="航行手册" onClick={() => open('help')}>
        <BookOpen />
      </button>
      <button title="暂停" onClick={() => open('pause')}>
        <Pause />
      </button>
    </div>
  )
}
function Notices({ g }: { g: PublicGame }) {
  const { open, battle, panel, trading, overview } = useGame()
  const windowFront = g.war.fronts.find(
    (f) => f.detected && f.detected > g.year - 10 && !battlePlan(g, f, null).reason,
  )
  const intruder = g.world.intruders.find((s) => !s.masked)
  const raid = g.war.raids.filter((r) => !r.guarded).sort((a, b) => a.due - b.due)[0]
  const id = g.decisions.current,
    wave = threat(g)
  return (
    <>
      {id !== null && (
        <button className="desk-notice decision" onClick={() => open('decision')}>
          <RadioTower />
          <span>
            <small>临时提案{incidents[id].sequel ? ' · 故事续篇' : ''}　推进将放弃</small>
            {incidents[id].title}
          </span>
          <ChevronRight />
        </button>
      )}
      {windowFront && panel === 'bridge' && !intruder && !raid && !wave && (
        <button className="desk-notice" onClick={() => battle(windowFront.id)}>
          <Rocket />
          <span>
            {g.stars[windowFront.id].name} · 可派{g.war.side === 'neutral' ? '观测舰' : '增援舰'}　
            {windowFront.clash} 年交战
          </span>
          <ChevronRight />
        </button>
      )}
      {intruder && panel !== 'overview' && (
        <button
          className="desk-notice front-alert"
          onClick={() => overview('recon-' + intruder.id + '-' + intruder.due, 'war')}
        >
          <RadioTower />
          <span>
            {portName(g, intruder.id)}发现侦察器 · 余 {intruder.due - g.year} 年　干扰扫描
          </span>
          <ChevronRight />
        </button>
      )}
      {raid && (panel !== 'war' || trading) && (
        <button className="desk-notice front-alert" onClick={() => battle()}>
          <ShieldCheck />
          <span>
            {portName(g, raid.to)}遭袭 · 余 {raid.due - g.year} 年　部署护航
          </span>
          <ChevronRight />
        </button>
      )}
      {wave && (
        <button className="desk-notice front-alert" onClick={() => open('defense')}>
          <ShieldCheck />
          <span>
            {wave.from ? '舰队来袭' : '辐射潮'} · 还有 {wave.due - g.year} 年　查看防线
          </span>
          <ChevronRight />
        </button>
      )}
    </>
  )
}

function Bridge({
  g,
  goal,
  setGoal,
  deck,
}: {
  g: PublicGame
  goal: Goal
  setGoal: (goal: Goal) => void
  deck: AdviceState
}) {
  const { open, plot } = useGame()
  const follow = g.decisions.followup
  const used = g.human.used
  const labels = {
    planet: '行星开发',
    voyage: '方舟指令',
    intrigue: '派遣特使',
    politics: '议会决议',
    sortie: '战区派遣',
    barter: '商队交易',
    mask: '干扰扫描',
    escort: '港口护航',
    relic: '遗迹复原',
    beacon: '灯塔点火',
    prepare: '防线部署',
    ...orders,
  }
  const done = used
    .slice(-2)
    .map((key) =>
      key in facilities
        ? facilities[key as Facility].name
        : key in projects
          ? projects[key as Project][0]
          : key === 'research' && g.world.full
            ? '科技研究'
            : labels[key as keyof typeof labels],
    )
  const flight = g.routes.slice().sort((a, b) => a.due - b.due)[0]
  const scan = recentScan(g)
  const report = scan?.target !== undefined ? g.stars[scan.target] : undefined
  const latest = g.log.find(
    (e) => e.level !== 'info' && e.year > g.year - 10 && e !== scan && e !== g.log.at(-1),
  )
  const urgent =
    g.decisions.current !== null ||
    !!threat(g) ||
    g.world.intruders.some((s) => !s.masked) ||
    g.war.raids.some((r) => !r.guarded)
  const finish = deck.short
  const title = g.world.intruders.some((s) => !s.masked)
    ? '应对未知侦察器'
    : g.war.raids.some((r) => !r.guarded)
      ? '安排港口护航'
      : g.decisions.current !== null
        ? '决定如何回应提案'
        : threat(g)
          ? '检查防线预案'
          : finish
            ? '推进到 ' + (g.resumeYear ?? g.year + 10) + ' 年'
            : deck.visible && deck.current
              ? deck.current.kind === 'order' && deck.current.id === 'silence'
                ? '决定是否保持静默'
                : '决定是否' + deck.current.title
              : '选一颗星，规划航线'
  return (
    <section className="scroll bridge" key={g.year}>
      <div className="next-task" aria-live="polite">
        <small>{urgent ? '优先处理' : '下一步'}</small>
        <h3>{title}</h3>
        <p>
          {finish && !urgent
            ? '点击下方「推进 10 年」，结算产出和在途任务。'
            : deck.visible && !deck.short
              ? '在大屏上采纳或拒绝建议，也可以自己选目标。'
              : urgent
                ? '点击上方通知查看方案。'
                : '进入星图行动，点击编号查看航程和消耗。'}
        </p>
        {!!used.length && (
          <div className="turn-actions">
            <Check />
            {used.length > 2 ? '最近两项' : '已执行'}　{done.join('、')}
          </div>
        )}
      </div>
      {g.world.full && <AssemblyLink g={g} />}
      {g.world.ark && <ArkLink g={g} />}
      {report && scan ? (
        <button
          className="map-link scan-result"
          onClick={() =>
            plot(report.report?.tech ? 'contact' : g.world.full ? 'industry' : 'survey', report.id)
          }
        >
          <ScanLine />
          <span>
            {report.name} · 查看报告与行动<small>{scan.text}</small>
          </span>
          <ChevronRight />
        </button>
      ) : (
        !finish && (
          <button className="map-link" onClick={() => plot('survey')}>
            <Orbit />
            去星图选目标
            <ChevronRight />
          </button>
        )
      )}
      {g.world.colonies.length > 0 && (
        <button className="map-link colony-link" onClick={() => plot('colonies')}>
          <Landmark />
          管理殖民地 · {g.world.colonies.length} 处<ChevronRight />
        </button>
      )}
      {deck.reviewable && !deck.visible && (
        <button className="reopen" onClick={deck.review}>
          <MessagesSquare />
          {deck.short ? '查看资源提醒' : deck.count ? '查看建议' : '重新听取建议'}
          <ChevronRight />
        </button>
      )}
      {flight && (
        <button className="track-link" onClick={() => plot('flight', flight.to)}>
          <Rocket />
          <div>
            追踪{g.stars[flight.to].name} · {routeName(flight)}
            <small>
              {eta(g, flight)}
              {g.routes.length > 1 ? '　共 ' + g.routes.length + ' 项在途' : ''}
            </small>
          </div>
          <ChevronRight />
        </button>
      )}
      {follow && (
        <button className="report" onClick={() => open('log')}>
          <em>{follow.due}</em>年追踪结果 · {incidents[follow.id].choices[follow.choice].title}
        </button>
      )}
      <Tide g={g} />
      {latest && (
        <button className="report" onClick={() => open('log')}>
          <History />
          <span>{latest.text}</span>
        </button>
      )}
      <div className="objective">
        <div>
          <small>长期目标</small>
          <b>{objective(g, goal)}</b>
        </div>
        {g.world.full && !g.world.nomad && !g.world.beacon && (
          <select aria-label="切换目标" value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
            <option value="survive">生存发展</option>
            <option value="lighthouse">长夜灯塔</option>
            <option value="ascend">科技飞升</option>
          </select>
        )}
      </div>
    </section>
  )
}
export function Hud({ game: g }: { game: PublicGame }) {
  const {
    modal,
    panel,
    dock,
    focus,
    quality,
    selected,
    tab,
    open,
    next,
    skip,
    pick,
    quick,
    message,
    storageError,
    plot,
    sector,
    waypoint,
    overview,
    spot,
    lens,
    front,
    battle,
    port,
    mission,
  } = useGame()
  const [goal, setGoal] = useState<Goal>('survive')
  const pending =
    g.decisions.current !== null ||
    !!threat(g) ||
    g.world.intruders.some((s) => !s.masked) ||
    g.war.raids.some((r) => !r.guarded)
  const [auto, setAuto] = useState(false)
  const deck = useAdvice(g, goal)
  const lab = panel === 'research' && g.world.full
  const tree = useTree(g, panel === 'all' || lab, lab)
  const displaying =
    !!panel && !tree && (panel === 'bridge' || deck.short) && !auto && !modal && !g.ending && deck.visible
  const surveying = panel === 'overview' && !displaying
  const allSpots = useMemo(() => situations(g), [g])
  const items = lens === 'all' ? allSpots : allSpots.filter((s) => s.lens === lens)
  const active = items.find((s) => s.key === spot)
  const review = deck.reviewable
    ? () => {
        deck.review()
        tab('bridge')
      }
    : undefined
  const planning = panel === 'plot' && !displaying
  const war = panel === 'war' && !displaying
  const ids = war ? g.war.fronts.map((f) => f.id) : planning ? targets(g, sector, port) : []
  const mapId = war ? front : waypoint
  const tracking = !war && sector === 'flight'
  const base = tracking
    ? (g.routes.find((r) => r.to === (mapId ?? ids[0]))?.from ?? 0)
    : !war && (sector === 'colonies' || mission === 'settle')
      ? 0
      : mapId
        ? baseFor(g, mapId, port)
        : (port ?? 0)
  const [hovered, highlight] = useState<number | null>(null)
  const preview = mapId === null && hovered !== null && ids.includes(hovered) ? hovered : null
  useEffect(() => highlight(null), [panel, sector, mapId, port])
  const explore = () => overview()
  const [speedMenu, setSpeedMenu] = useState(false)
  useEffect(() => setSpeedMenu(false), [panel, g.year, modal, pending])
  const [layer, setLayer] = useState('信号')
  useEffect(() => {
    if (!auto) return
    if (
      !panel ||
      panel === 'war' ||
      panel === 'overview' ||
      panel === 'plot' ||
      modal ||
      g.ending ||
      quick ||
      pending
    ) {
      setAuto(false)
      return
    }
    const timer = setTimeout(() => {
      if (document.hidden) {
        setAuto(false)
        return
      }
      next()
      const updated = useGame.getState().game!
      if (
        updated.log
          .slice(0, updated.log.length - g.log.length)
          .some((e) => e.level !== 'info' || e.target !== undefined)
      )
        setAuto(false)
    }, 1700)
    return () => clearTimeout(timer)
  }, [auto, g, modal, next, quick, pending, panel])
  const turns = g.world.full ? 60 : 30
  return (
    <main className="hud">
      <Status g={g} />
      <div
        className={
          tree
            ? 'middle tree-room'
            : displaying
              ? 'middle with-advice'
              : surveying
                ? 'middle situation-view'
                : war
                  ? 'middle planning war-room'
                  : planning
                    ? 'middle planning'
                    : 'middle'
        }
      >
        <section className="viewport">
          <Chart
            hidden={!!tree}
            inspectWar={(key) => overview(key, 'war')}
            situation={surveying ? { lens, items, active, choose: (key) => overview(key, lens) } : undefined}
            game={g}
            selected={selected}
            quality={quality}
            planning={
              planning || war
                ? {
                    base,
                    war,
                    autoPort: port === null,
                    ids: ids.slice(0, 3),
                    preview,
                    highlight,
                    target: mapId,
                    tracking,
                    caption: war ? '银河战局' : waypoint ? g.stars[waypoint].name : '星图行动',
                  }
                : undefined
            }
            track={(id) => plot('flight', id)}
            onPick={(id) => {
              if (surveying) {
                if (id === null) {
                  if (spot) overview(undefined, lens)
                  return
                }
                const event = items.find(
                  (s) =>
                    s.id === id &&
                    (s.urgent || s.kind === 'battle' || s.kind === 'home' || s.kind === 'colony'),
                )
                if (event && active !== event) {
                  overview(event.key, lens)
                  return
                }
                if (id === 0) overview('port-0', 'industry')
                else
                  plot(
                    g.world.colonies.includes(id)
                      ? 'colonies'
                      : g.stars[id].report?.tech
                        ? 'contact'
                        : g.world.full && g.stars[id].report?.tech === 0
                          ? 'industry'
                          : 'survey',
                    id,
                  )
                return
              }
              if (war) {
                battle(id && ids.includes(id) ? id : undefined)
                return
              }
              if (
                !planning &&
                !displaying &&
                layer === '军事' &&
                id &&
                g.war.fronts.some((f) => f.id === id)
              ) {
                battle(id)
                return
              }
              if (planning && id !== 0) {
                if (id === null) plot(sector)
                else if (g.world.colonies.includes(id) && sector !== 'flight') plot('colonies', id)
                else
                  plot(
                    sector === 'colonies' || (sector === 'flight' && !g.routes.some((r) => r.to === id))
                      ? 'survey'
                      : sector,
                    id,
                  )
              } else if (id && panel === 'bridge')
                plot(g.world.colonies.includes(id) ? 'colonies' : 'survey', id)
              else pick(id)
            }}
            quick={quick}
            focus={focus}
            layer={
              war
                ? '军事'
                : planning
                  ? sector === 'industry'
                    ? '资源'
                    : sector === 'contact'
                      ? '外交'
                      : '信号'
                  : layer
            }
            system={() => open('system')}
          />
          {!tree && panel !== 'bridge' && !displaying && !modal && message && !storageError && !g.ending && (
            <div role="status" className="hud-feedback" key={message}>
              {message}
            </div>
          )}
          {tree ? (
            <TreeBoard
              tree={tree}
              back={() => {
                deck.hide()
                tab('bridge')
              }}
            />
          ) : surveying ? (
            <SituationOverlay g={g} items={allSpots} active={active} />
          ) : war ? (
            <WarOverlay g={g} />
          ) : planning ? (
            <>
              <SituationLink g={g} items={allSpots} />
              <div className="plot-tip">
                {preview
                  ? g.stars[preview].name + '　·　' + destinationSummary(g, preview, sector, port)
                  : waypoint
                    ? sector === 'flight'
                      ? '在途任务 · 点击空白处返回'
                      : g.world.colonies.includes(waypoint)
                        ? '人类领地 · 点击星体切换目标'
                        : '点击其他星体可更换目标'
                    : sector === 'colonies'
                      ? '选择人类殖民地，安排建设'
                      : ids.length
                        ? '点击编号，或从' + portName(g, base) + '拖到目标'
                        : '点击星体查看可用行动'}
              </div>
              <LaunchBar g={g} />
            </>
          ) : (
            <div className="layers">
              <SituationLink g={g} items={allSpots} />
              {['信号', '资源', '军事', '外交'].map((k) => (
                <button
                  aria-label={k + '图层'}
                  key={k}
                  className={k === layer ? 'active' : ''}
                  onClick={() => setLayer(k)}
                >
                  {k}
                </button>
              ))}
            </div>
          )}
          {displaying && <AdviceScreen g={g} deck={deck} explore={explore} />}
        </section>
        <aside className={'command-dock' + (!panel ? ' collapsed' : '')} aria-label="回合指挥台">
          <div className={g.world.full ? 'dock-tabs with-war' : 'dock-tabs'}>
            {(['bridge', 'plot', 'war', 'all'] as const)
              .filter((k) => k !== 'war' || g.world.full)
              .map((k) => (
                <button
                  key={k}
                  aria-pressed={!!panel && dock === k}
                  onClick={() => (k === 'plot' ? explore() : k === 'war' ? battle() : tab(k))}
                >
                  {dockNames[k]}
                </button>
              ))}
            <button title={panel ? '收起' : '展开指挥台'} onClick={() => tab(panel ? null : 'bridge')}>
              {panel ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          {panel && (
            <>
              {!surveying && <Notices g={g} />}
              {panel === 'bridge' ? (
                <Bridge
                  g={g}
                  goal={goal}
                  deck={deck}
                  setGoal={(v) => {
                    deck.reset()
                    setGoal(v)
                  }}
                />
              ) : panel === 'overview' ? (
                <SituationList g={g} items={items} active={active} review={review} />
              ) : panel === 'plot' ? (
                <PlanPanel preview={preview} highlight={highlight} g={g} ids={ids} review={review} />
              ) : panel === 'war' ? (
                <WarPanel g={g} highlight={highlight} preview={preview} />
              ) : tree ? (
                <TreeInspector tree={tree} />
              ) : (
                <Sidebar game={g} />
              )}
              <div className="desk-clock">
                <div className="clock-readout">
                  <span>
                    回合　{Math.min(turns, Math.floor((g.year - 2400) / 10) + 1)} / {turns}
                  </span>
                  <span>已执行 {g.human.used.length} 次　·　不限次数</span>
                </div>
                <div className="time-controls">
                  {auto ? (
                    <button className="active" title="停止自动推进" onClick={() => setAuto(false)}>
                      <Pause />
                      停止
                    </button>
                  ) : (
                    <>
                      <button aria-expanded={speedMenu} onClick={() => setSpeedMenu(!speedMenu)}>
                        <ChevronsRight />
                        快进
                      </button>
                      {speedMenu && (
                        <div className="speed-menu">
                          <button
                            title="跳至下一事件，最多五回合"
                            disabled={pending}
                            onClick={() => {
                              setSpeedMenu(false)
                              skip()
                            }}
                          >
                            <StepForward />
                            下一事件
                          </button>
                          <button
                            title="自动推进"
                            disabled={pending}
                            onClick={() => {
                              setSpeedMenu(false)
                              if (panel === 'war' || panel === 'plot' || panel === 'overview') tab('bridge')
                              setAuto(true)
                            }}
                          >
                            <Signal />
                            自动推进
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  <button
                    className={
                      'next' + ((!deck.short && deck.visible && !surveying) || pending ? ' secondary' : '')
                    }
                    onClick={() => {
                      setSpeedMenu(false)
                      setAuto(false)
                      next()
                    }}
                  >
                    {g.resumeYear ? '继续至 ' + g.resumeYear : '推进 10 年'}
                    <ChevronsRight />
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}
