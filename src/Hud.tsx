import { Fragment, useEffect, useState } from 'react'
import {
  ArrowDown,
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
  UsersRound,
  ShieldCheck,
  Gem,
  VolumeX,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useGame, type Panel } from './store'
import { costs, orders, production, type Order, type PublicGame } from './engine/simulation'
import { branches, fragments, projects, researchCost, type Project } from './engine/campaign'
import { distance, spectra, transit } from './engine/galaxy'
import { Flight } from './Interactions'
import { ContactCard, Face } from './Council'
import { council } from './advisers'
import { guide, objective, threat, type Goal } from './guide'
import { incidents } from './engine/decisions'
import { eligible } from './engine/relics'
import Chart from './renderer/Chart'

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
  const { can, command, build } = useGame()
  const disabled = can(id),
    isProject = id in projects
  const project = projects[id as Project]
  const [Icon, desc] = isProject ? [Rocket, project[4]] : actions[id as Order]
  return (
    <button
      className="act"
      disabled={!!disabled}
      title={disabled ?? desc}
      onClick={() => (isProject ? build(id as Project) : command(id as Order))}
    >
      <span>
        <Icon />
        {isProject ? project[0] : orders[id as Order]}
        <Cost values={isProject ? (project.slice(1, 4) as number[]) : costs[id as Order]} />
      </span>
      <small>{disabled && disabled !== '需要前置科技' ? disabled : desc}</small>
    </button>
  )
}
function Readout({ game: g }: { game: PublicGame }) {
  const { selected, open } = useGame()
  const s = g.stars[selected],
    d = distance(s, g.stars[0]),
    report = s.report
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
      {selected ? (
        <>
          {g.routes
            .filter((r) => r.to === selected)
            .map((r) => (
              <Flight key={r.kind} route={r} g={g} />
            ))}
          <ContactCard g={g} id={selected} />
          <h4>星际行动</h4>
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
            现在发信，最快 {g.year + 2 * transit(d)} 年收到回音。探测数据预计于{' '}
            {g.year + transit(d, g.speed) + transit(d)} 年传回。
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
  const { panel, tab, selected, select, research, open } = useGame()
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
        <button className="back-desk" onClick={() => tab('bridge')}>
          返回指挥台
          <ChevronRight />
        </button>
      </header>
      <section key={panel + selected} className="scroll">
        {panel === 'star' && <Readout game={g} />}
        {panel === 'civil' && (
          <>
            <h3>{w.nomad ? '流浪舰队' : '人类文明'}</h3>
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
            <Action id="plant" />
            <Action id="station" />
            <Action id="silence" />
            {w.full && (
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
            {w.full ? (
              branches.map((b, i) => {
                const n = w.levels[i],
                  cost = researchCost(h.tech, n)
                return (
                  <button
                    className="act tech"
                    key={i}
                    disabled={h.used.length >= 2 || n >= 3 || h.energy < 20 || h.science < cost}
                    onClick={() => research(i)}
                  >
                    <span>
                      {b[0]}　{n}/3 {n < 3 && <Cost values={[20, 0, cost]} />}
                    </span>
                    <strong>{n < 3 ? '研究 ' + b[n + 1] : '已掌握 ' + b[3]}</strong>
                    <small>{b[4]}</small>
                  </button>
                )
              })
            ) : (
              <Action id="research" />
            )}
          </>
        )}
        {panel === 'fleet' && (
          <>
            <h3>{s.name}</h3>
            <p>点击星图可直接切换目标。航速 {g.speed.toFixed(2)}c</p>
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
        {panel === 'diplo' && (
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
            <Action id="signal" />
            <Action id="trade" />
            <Action id="ally" />
            <p>结盟需要先发信，收到回应后交换技术，再提议结盟。所有往来都受光速限制。</p>
          </>
        )}
        {panel === 'intel' && (
          <>
            <h3>深空信号</h3>
            {w.full && (
              <>
                <p>
                  {fragments[w.decode - 1] ?? '天苑四原始信号尚未解析。'}　{w.decode}/3
                </p>
                {w.decode < 3 && (
                  <button
                    className="row manual-tune"
                    onClick={() => open('tune')}
                    disabled={h.used.length >= 2}
                  >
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
                    {s.report!.tech ? '科技 ' + s.report!.tech + ' 级' : '无人'} · {s.report!.year} 年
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
const menu = [
  ['civil', Landmark, '文明', '建设与静默'],
  ['research', Atom, '科研', '研究新技术'],
  ['fleet', Rocket, '舰队', '探测与远征'],
  ['diplo', Handshake, '外交', '通信与结盟'],
  ['intel', ScanLine, '情报', '解码与报告'],
  ['relic', Gem, '遗迹', '复原与升级'],
  ['defense', ShieldCheck, '防线', '应对危机'],
  ['council', UsersRound, '顾问', '人物与意见'],
  ['log', History, '日志', '查看历史'],
] as const
function Menu({ g }: { g: PublicGame }) {
  const { tab, open } = useGame()
  return (
    <section className="scroll directory">
      <h4>管理文明</h4>
      {menu.map(([key, Icon, title, desc], i) => {
        if (key === 'diplo' && !g.world.full) return null
        const go = () => {
          if (key === 'relic' || key === 'defense' || key === 'council' || key === 'log') open(key)
          else tab(key)
        }
        return (
          <Fragment key={key}>
            {i === 4 && <h4>探索与防御</h4>}
            {i === 7 && <h4>咨询与回顾</h4>}
            <button aria-label={title} onClick={go}>
              <Icon />
              <span>
                {title}
                <small>{desc}</small>
              </span>
            </button>
          </Fragment>
        )
      })}
    </section>
  )
}

function Notices({ g }: { g: PublicGame }) {
  const { open } = useGame()
  const id = g.decisions.current,
    wave = threat(g)
  return (
    <>
      {id !== null && (
        <button className="desk-notice decision" onClick={() => open('decision')}>
          <RadioTower />
          <span>
            <small>临时提案{incidents[id].sequel ? ' · 故事续篇' : ''}　不占指令 · 推进将放弃</small>
            {incidents[id].title}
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

function Bridge({ g, goal, setGoal }: { g: PublicGame; goal: Goal; setGoal: (goal: Goal) => void }) {
  const { can, command, build, research, open, tab, select } = useGame()
  const s = guide(g, goal, can),
    person = council[s.by],
    follow = g.decisions.followup
  const decision = g.decisions.current !== null
  const run = () => {
    switch (s.kind) {
      case 'order':
        command(s.id, s.target)
        break
      case 'project':
        build(s.id, s.target)
        break
      case 'study':
        research(s.index)
        break
      case 'open':
        open(s.id)
        break
    }
  }
  const waiting = s.kind === 'wait'
  const showAction = !waiting && !(s.kind === 'open' && s.id === 'defense')
  const tune = g.world.full && g.world.decode < 3
  return (
    <section className="scroll bridge" key={g.year}>
      <div className="objective">
        <div>
          <small>当前目标</small>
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
      {!decision && (
        <div className={'desk-step' + (waiting ? ' done' : '')} aria-live="polite">
          <div className="briefing">
            <Face person={s.by} />
            <div>
              <small>
                {person.role} · {person.name}
              </small>
              <h3>{waiting ? '可以推进了' : s.title}</h3>
            </div>
          </div>
          <p>{s.reason}</p>
          {showAction && (
            <button key={s.title} className="execute" onClick={run}>
              <span>
                {s.kind === 'open' ? '前往' : '执行'} · {s.title.split(' → ')[0]}
              </span>
              <small>1 指令{s.cost.some((n) => n > 0) && <Cost values={s.cost} />}</small>
              <ChevronRight />
            </button>
          )}
          {waiting && (
            <div className="next-hint">
              点击下方「推进 10 年」
              <ArrowDown />
            </div>
          )}
        </div>
      )}
      {decision && (
        <p className="pending-tip">先点上方提案选择方案，不占本回合指令。处理后继续安排下一步。</p>
      )}
      <div className="shortcuts">
        <button onClick={() => tab('research')}>
          <Atom />
          科研
        </button>
        {tune ? (
          <button aria-label="手动调谐信号" disabled={g.human.used.length >= 2} onClick={() => open('tune')}>
            <AudioLines />
            调谐
          </button>
        ) : (
          <button onClick={() => tab('intel')}>
            <ScanLine />
            情报
          </button>
        )}
        <button onClick={() => open('relic')}>
          <Gem />
          遗迹
        </button>
        <button onClick={() => open('council')}>
          <UsersRound />
          顾问
        </button>
      </div>
      <button className="desk-info" onClick={() => open('log')}>
        <History />
        最新动态<span>日志</span>
        <ChevronRight />
      </button>
      {follow && (
        <button className="report" onClick={() => open('log')}>
          <em>{follow.due}</em>年追踪结果 · {incidents[follow.id].choices[follow.choice].title}
        </button>
      )}
      {g.log
        .filter((e) => !e.text.startsWith('收到临时提案'))
        .slice(0, 2)
        .map((e, i) => (
          <button
            key={i}
            className="report"
            onClick={() => (e.target != null ? select(e.target, true) : open('log'))}
          >
            <em>{e.year}</em>
            <span className={e.level}>{e.text}</span>
          </button>
        ))}
      {g.routes.length > 0 && (
        <>
          <button className="desk-info" onClick={() => tab('fleet')}>
            <Rocket />
            在途任务<span>舰队 · {g.routes.length}</span>
            <ChevronRight />
          </button>
          <Flight route={g.routes.reduce((a, b) => (a.due < b.due ? a : b))} g={g} />
        </>
      )}
    </section>
  )
}
export function Hud({ game: g }: { game: PublicGame }) {
  const {
    modal,
    panel,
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
  } = useGame()
  const [goal, setGoal] = useState<Goal>('survive')
  const pending = g.decisions.current !== null || !!threat(g)
  const [auto, setAuto] = useState(false)
  const [layer, setLayer] = useState('信号')
  useEffect(() => {
    if (!auto) return
    if (!panel || modal || g.ending || quick || pending) {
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
      if (updated.log.slice(0, updated.log.length - g.log.length).some((e) => e.level !== 'info'))
        setAuto(false)
    }, 1700)
    return () => clearTimeout(timer)
  }, [auto, g, modal, next, quick, pending, panel])
  const turns = g.world.full ? 60 : 30
  return (
    <main className="hud">
      <Status g={g} />
      <div className="middle">
        <section className="viewport">
          <Chart
            game={g}
            selected={selected}
            quality={quality}
            onPick={pick}
            quick={quick}
            focus={focus}
            layer={layer}
            system={() => open('system')}
          />
          {panel !== 'bridge' && !modal && message && !storageError && !g.ending && (
            <div role="status" className="hud-feedback" key={message}>
              {message}
            </div>
          )}
          <div className="layers">
            <small>图层</small>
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
        </section>
        <aside className={'command-dock' + (!panel ? ' collapsed' : '')} aria-label="回合指挥台">
          <div className="dock-tabs">
            {(
              [
                ['bridge', '指挥台'],
                ['star', '星系'],
                ['all', '全部操作'],
              ] as const
            ).map(([k, title]) => (
              <button
                key={k}
                aria-pressed={panel === k || (k === 'all' && !!panel && !['star', 'bridge'].includes(panel))}
                onClick={() => tab(k)}
              >
                {title}
              </button>
            ))}
            <button title={panel ? '收起' : '展开指挥台'} onClick={() => tab(panel ? null : 'bridge')}>
              {panel ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          {panel && (
            <>
              <Notices g={g} />
              {panel === 'bridge' ? (
                <Bridge g={g} goal={goal} setGoal={setGoal} />
              ) : panel === 'all' ? (
                <Menu g={g} />
              ) : (
                <Sidebar game={g} />
              )}
              <div className="desk-clock">
                <div className="clock-readout">
                  <span>
                    回合　{Math.min(turns, (g.year - 2400) / 10 + 1)} / {turns}
                  </span>
                  <span>
                    剩余指令　{2 - g.human.used.length} / 2{' '}
                    <i className={g.human.used.length < 2 ? 'lit' : ''} />
                    <i className={!g.human.used.length ? 'lit' : ''} />
                  </span>
                </div>
                <div className="time-controls">
                  <button
                    title="跳至下一事件，最多五回合"
                    disabled={pending}
                    onClick={() => {
                      setAuto(false)
                      skip()
                    }}
                  >
                    <StepForward />
                    下一事件
                  </button>
                  <button
                    title={auto ? '停止自动推进' : '自动推进'}
                    disabled={pending}
                    className={auto ? 'active' : ''}
                    onClick={() => setAuto(!auto)}
                  >
                    {auto ? <Pause /> : <Signal />}
                    {auto ? '停止' : '自动'}
                  </button>
                  <button
                    className={'next' + (g.human.used.length < 2 || pending ? ' secondary' : '')}
                    onClick={() => {
                      setAuto(false)
                      next()
                    }}
                  >
                    推进 10 年<ChevronsRight />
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
