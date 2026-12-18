import { useEffect, useState } from 'react'
import {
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
import { ContextBar, QuickActions, Flight } from './Interactions'
import { ContactCard } from './Council'
import { AlertStrip } from './Frontier'
import { eligible } from './engine/relics'
import { urgent } from './engine/defense'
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
          <span key={i}>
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
          {g.world.full && report?.tech === 0 && <Action id="colony" />}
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
    <aside>
      <header>
        <Icon />
        {items[2]}
        <small>剩余指令　{2 - h.used.length} / 2</small>
        <button title="收起" onClick={() => tab(null)}>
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
    </aside>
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
export function Hud({ game: g }: { game: PublicGame }) {
  const {
    modal,
    panel,
    focus,
    quality,
    selected,
    select,
    tab,
    open,
    next,
    skip,
    pick,
    quick,
    message,
    storageError,
  } = useGame()
  const [auto, setAuto] = useState(false)
  const [layer, setLayer] = useState('信号')
  useEffect(() => {
    if (!auto) return
    if (modal || g.ending || quick) {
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
  }, [auto, g, modal, next, quick])
  const turns = g.world.full ? 60 : 30
  return (
    <main className="hud">
      <Status g={g} />
      <div className="middle">
        <nav>
          {nav.map(([k, Icon, title]) =>
            k === 'diplo' && !g.world.full ? null : (
              <button
                key={k}
                onClick={() => tab(k === panel ? null : k)}
                className={panel === k ? 'active' : ''}
              >
                <Icon />
                {title}
              </button>
            ),
          )}
          <button className="relic-nav" onClick={() => open('relic')} title="失落航标（R）">
            <Gem />
            遗迹
          </button>
          <button
            className={urgent(g) ? 'alert-nav' : ''}
            onClick={() => open('defense')}
            title="行星防线（D）"
          >
            <ShieldCheck />
            防线
          </button>
          <button className="crew-entry" onClick={() => open('council')}>
            <UsersRound />
            顾问
          </button>
          <button onClick={() => open('log')}>
            <History />
            日志
          </button>
        </nav>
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
          {!modal && message && !storageError && !g.ending && (
            <div role="status" className="hud-feedback" key={message}>
              {message}
            </div>
          )}
          <AlertStrip g={g} />
          <QuickActions />
          <ContextBar g={g} />
          <div className="layers">
            {['信号', '资源', '军事', '外交'].map((k) => (
              <button key={k} className={k === layer ? 'active' : ''} onClick={() => setLayer(k)}>
                {k}
              </button>
            ))}
          </div>
        </section>
        <Sidebar game={g} />
      </div>
      <footer>
        <button className="journal" onClick={() => open('log')}>
          <AudioLines />
          观测日志
        </button>
        <div className="ticker">
          {g.log.slice(0, 2).map((e, i) => (
            <button
              key={i}
              onClick={() =>
                e.target != null
                  ? select(e.target, true)
                  : g.decisions.current !== null && e.text.startsWith('收到临时提案')
                    ? open('decision')
                    : open('log')
              }
            >
              <em>{e.year}</em>
              <span className={e.level}>{e.text}</span>
            </button>
          ))}
        </div>
        <div className="turn">
          <small>
            回合　{Math.min(turns, (g.year - 2400) / 10 + 1)} / {turns}
          </small>
          <div>
            <i style={{ width: ((g.year - 2400) / 10 / turns) * 100 + '%' }} />
          </div>
        </div>
        <button
          className="skip"
          title="跳至下一事件，最多五回合"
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
          className={auto ? 'active' : ''}
          onClick={() => setAuto(!auto)}
        >
          {auto ? <Pause /> : <Signal />}
          {auto ? '停止' : '自动'}
        </button>
        <button
          className="next"
          onClick={() => {
            setAuto(false)
            next()
          }}
        >
          推进 10 年<ChevronsRight />
        </button>
      </footer>
    </main>
  )
}
