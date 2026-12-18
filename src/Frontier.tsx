import { useState } from 'react'
import {
  ArrowRight,
  Atom,
  Box,
  ChevronRight,
  Gem,
  ShieldCheck,
  ShieldAlert,
  Sun,
  RadioTower,
  Satellite,
  Lightbulb,
  RotateCcw,
  Undo2,
  Zap,
  Check,
  LockKeyhole,
  CircleDot,
  Orbit,
  Sparkles,
  BatteryCharging,
  Hexagon,
  Crosshair,
} from 'lucide-react'
import { useGame } from './store'
import { Face } from './Council'
import { type PublicGame } from './engine/simulation'
import {
  plans,
  outlook,
  urgent,
  tideLoss,
  attackLoss,
  planBlock,
  type Plan,
  type Warning,
} from './engine/defense'
import {
  beaconBlock,
  beaconCost,
  blueprints,
  chapters,
  cols,
  rows,
  eligible,
  energyCost,
  hint,
  rangeToHome,
  reconstruct,
  relicBlock,
  requirements,
  trace,
  type Tile,
} from './engine/relics'

const symbols = {
  start: [CircleDot, '起点'],
  finish: [RadioTower, '终点'],
  wall: [LockKeyhole, '封锁'],
  storm: [Sun, '风暴 −3'],
  battery: [BatteryCharging, '补给 +3'],
  ore: [Box, '物质 +22'],
  data: [Atom, '科研 +16'],
  key: [Hexagon, '核心'],
  clear: [Crosshair, '通道'],
} as const
const x = (i: number) => (i % cols) * 100 + 50
const y = (i: number) => Math.floor(i / cols) * 100 + 50

function Circuit({ g, id, onDone }: { g: PublicGame; id: number; onDone: () => void }) {
  const restore = useGame((s) => s.recover)
  const stage = g.world.relics.length
  const board = reconstruct(g.seed, id, stage)
  const sketch = useGame((s) => s.sketch)
  const draft = g.world.sketches[id]
  const path = draft?.route ?? [board.start],
    boost = draft?.boost ?? false
  const [tip, setTip] = useState<number | null>(null)
  const t = trace(board, path, boost)!
  const current = path[path.length - 1]
  const chapter = chapters[stage],
    block = relicBlock(g, boost)
  function move(i: number) {
    const at = path.indexOf(i)
    const route = at < 0 ? [...path, i] : path.slice(0, at + 1)
    if (!trace(board, route, boost)) return
    setTip(null)
    sketch({ id, route, boost })
  }
  const next = t.progress === board.keys.length ? '金色终点' : t.progress + 1 + ' 号核心'
  const moves = board.tiles.map((_, i) => !!trace(board, [...path, i], boost))
  const stuck = !t.complete && !moves.includes(true)
  return (
    <div className={'circuit' + (t.complete ? ' connected' : '')}>
      <div className="matrix-side">
        <div className="trace-stats">
          <span>
            <Zap />
            余电 <b>{t.charge}</b>
          </span>
          <span>
            <Gem />
            核心{' '}
            <b>
              {t.progress} / {board.keys.length}
            </b>
          </span>
          <span>
            <Atom />+{t.science}
          </span>
          <span>
            <Box />+{t.matter}
          </span>
        </div>
        <div className="matrix" role="group" aria-label="光谱路径">
          <svg aria-hidden="true" className="circuit-lines" viewBox={'0 0 ' + cols * 100 + ' ' + rows * 100}>
            <polyline points={path.map((i) => x(i) + ',' + y(i)).join(' ')} />
          </svg>
          {board.tiles.map((tile, i) => {
            const visited = path.includes(i)
            const Icon = symbols[tile][0]
            const label = tile === 'key' ? board.keys.indexOf(i) + 1 + ' 号核心' : symbols[tile][1]
            const position = String.fromCharCode(65 + (i % cols)) + (Math.floor(i / cols) + 1)
            return (
              <button
                key={i}
                className={[
                  'node',
                  tile,
                  visited ? 'visited' : '',
                  i === current ? 'cursor' : '',
                  i === tip ? 'hinted' : '',
                  moves[i] ? 'reachable' : '',
                ].join(' ')}
                disabled={!visited && !moves[i]}
                onClick={() => move(i)}
                aria-label={position + ' ' + label}
                title={position + ' · ' + label}
              >
                {tile === 'key' ? <b>{board.keys.indexOf(i) + 1}</b> : <Icon />}
              </button>
            )
          })}
        </div>
        <div className="route-tools">
          <button onClick={() => move(board.start)} disabled={path.length < 2}>
            <RotateCcw />
            重置
          </button>
          <button onClick={() => move(path.at(-2)!)} disabled={path.length < 2}>
            <Undo2 />
            撤回
          </button>
          <button onClick={() => setTip(hint(board, path, boost) ?? -1)} disabled={t.complete}>
            <Lightbulb />
            提示一步
          </button>
        </div>
        <div className="keyring">
          {(['storm', 'battery', 'ore', 'data', 'wall'] as Tile[]).map((key) => {
            const [Icon, title] = symbols[key]
            return (
              <span key={key} className={key}>
                <Icon />
                {title}
              </span>
            )
          })}
        </div>
      </div>
      <section className="trace-panel">
        <div className="chapter-brief">
          <Face person="lin" />
          <div>
            <small>档案 0{stage + 1}　/　林澈</small>
            <h3>{chapter.title}</h3>
          </div>
        </div>
        <p className="story">{chapter.brief}</p>
        <div className="trace-prompt" aria-live="polite">
          {t.complete
            ? block
              ? block + '，路线已保存'
              : '已接通，选择一项永久升级'
            : tip === -1 || stuck
              ? '此路不通，试试撤回或超频'
              : tip !== null
                ? '点击发光的金色格子'
                : '下一站　' + next}
        </div>
        <p className="rule">
          从蓝圈开始，点相邻亮格。按序连接编号，再到金色天线。普通格耗 1 电，风暴耗 3
          电。点击走过的格子可回退。
        </p>
        <button
          className="boost"
          aria-pressed={boost}
          disabled={!boost && g.human.matter < 25}
          onClick={() => {
            sketch({ id, route: boost && !trace(board, path, false) ? [board.start] : path, boost: !boost })
            setTip(null)
          }}
        >
          <Zap />
          {boost ? '关闭超频' : '超频 +3 电'}{' '}
          <small>{boost && !trace(board, path, false) ? '关闭将重置路径' : '提交时消耗 25 物质'}</small>
        </button>
        <div className="relic-price">选一项即复原　·　{energyCost(stage)} 能源 / 1 指令</div>
        {chapter.options.map((module) => (
          <button
            key={module}
            className="module-pick"
            disabled={!t.complete || !!block}
            onClick={() => {
              restore({ id, route: path, boost, module })
              onDone()
            }}
          >
            <div>
              <strong>{blueprints[module][0]}</strong>
              <small>{blueprints[module][1]}</small>
            </div>
            <ChevronRight />
          </button>
        ))}
        {block && !t.complete && <small className="alert">{block}，路线可跨回合保留。</small>}
      </section>
    </div>
  )
}

function Archive({ g, back }: { g: PublicGame; back: () => void }) {
  const { ignite, open, tab } = useGame()
  const w = g.world,
    block = beaconBlock(g)
  return (
    <div className="relic-archive">
      <div className="beacon-banner">
        <div className="beacon-emblem">
          <RadioTower />
        </div>
        <div>
          <small>
            {w.beacon ? '广播中　/　' + (w.beacon - g.year) + ' 年后完成' : '特殊结局　/　完整战役'}
          </small>
          <h3>长夜灯塔</h3>
          <p>
            让太阳成为一座灯塔，把失落的档案送往群星。点火后暴露度锁定在 100，无法静默。守住母星 100
            年即可完成。
          </p>
        </div>
      </div>
      <div className="relic-ledger">
        {chapters.map((c, i) => {
          const r = w.relics[i]
          return (
            <div key={i} className={r ? 'restored' : ''}>
              <small>
                0{i + 1}　·　
                {r
                  ? g.stars[r.id].name + '　/　' + r.year + ' 年'
                  : i === w.relics.length
                    ? '待复原'
                    : '未解锁'}
              </small>
              <strong>
                {c.title}
                {r && <Check />}
              </strong>
              {r ? <span>{blueprints[r.module].join(' · ')}</span> : <span>{requirements[i]}</span>}
            </div>
          )
        })}
      </div>
      {w.full && (
        <div className="beacon-steps">
          <button onClick={back} disabled={w.relics.length === chapters.length}>
            <Gem />
            遗迹 {w.relics.length}/4
          </button>
          <button
            onClick={() => {
              open(null)
              tab('intel')
            }}
          >
            <Satellite />
            解码 {w.decode}/3
          </button>
          <button
            onClick={() => {
              open(null)
              tab('civil')
            }}
          >
            <Orbit />
            观测站 {g.human.stations}/2
          </button>
        </div>
      )}
      {w.full && !w.beacon && (
        <button className="wide" disabled={!!block} onClick={ignite}>
          点燃灯塔　{block ?? '消耗 1 指令'}
          <ArrowRight />
        </button>
      )}
      {w.full && !w.beacon && (
        <p className="archive-cost">
          需要 {beaconCost.energy} 能源、{beaconCost.matter} 物质、{beaconCost.science} 科研。最晚 2900
          年点火。
        </p>
      )}
      {!w.full && <p>初次接触模式保留遗迹升级。灯塔结局在完整战役中开放。</p>}
    </div>
  )
}

function MoreData({ g }: { g: PublicGame }) {
  const { select, tab, open } = useGame()
  const scan = g.world.relics.length === 2 && !g.world.scans.length
  const targets = g.stars
    .filter(
      (s) =>
        s.id &&
        !g.world.relics.some((r) => r.id === s.id) &&
        (scan || !s.report?.richness) &&
        (g.world.relics.length !== 3 || rangeToHome(g.stars, s.id) >= 24),
    )
    .sort((a, b) => rangeToHome(g.stars, a.id) - rangeToHome(g.stars, b.id))
  return (
    <div className="more-data">
      <Satellite />
      <h3>等待新的光谱</h3>
      <p>
        {requirements[g.world.relics.length]}。
        {scan
          ? '被动观测无法提供校准数据。请发射探测器，等待完整回传。'
          : '可以扩建观测站，也可以派出探测器。只有回传抵达后才能使用。'}
      </p>
      {targets.slice(0, 3).map((s) => (
        <button className="row" key={s.id} onClick={() => select(s.id, true)}>
          {s.name}
          <small>
            {rangeToHome(g.stars, s.id).toFixed(1)} 光年　·　
            {g.routes.some((r) => r.to === s.id && ['probe', 'scout', 'scan'].includes(r.kind))
              ? '任务在途'
              : '定位星系'}
          </small>
          <ChevronRight />
        </button>
      ))}
      {!scan && (
        <button
          className="profile-action"
          onClick={() => {
            open(null)
            tab('civil')
          }}
        >
          前往观测站建设
          <ArrowRight />
        </button>
      )}
    </div>
  )
}

export function Relics() {
  const { game, selected } = useGame()
  const g = game!,
    n = g.world.relics.length
  const sites = g.stars.filter((s) => eligible(g.world, s.id, rangeToHome(g.stars, s.id), s.report?.richness))
  const [site, setSite] = useState(
    () =>
      sites.find((s) => s.id === selected)?.id ?? sites.find((s) => g.world.sketches[s.id])?.id ?? selected,
  )
  const [archive, setArchive] = useState(false)
  const id = sites.find((s) => s.id === site)?.id ?? sites[0]?.id
  const ledger = archive || n === chapters.length
  return (
    <>
      <div className="front-tabs">
        <button aria-pressed={!ledger} disabled={n === chapters.length} onClick={() => setArchive(false)}>
          <Sparkles />
          光谱复原
        </button>
        <button aria-pressed={ledger} onClick={() => setArchive(true)}>
          灯塔档案　{n}/4
        </button>
        {!ledger && id != null && (
          <select aria-label="选择光谱" value={id} onChange={(e) => setSite(Number(e.target.value))}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {g.world.sketches[s.id] ? '▸ ' : ''}
                {s.name} · {s.id ? s.report!.year + ' 年光谱' : '月背样本'}
              </option>
            ))}
          </select>
        )}
      </div>
      {ledger ? (
        <Archive g={g} back={() => setArchive(false)} />
      ) : id == null ? (
        <MoreData g={g} />
      ) : (
        <Circuit g={g} id={id} key={id} onDone={() => setArchive(true)} />
      )}
    </>
  )
}

function estimate(g: PublicGame, w: Warning, plan?: Plan) {
  if (!w.from) {
    const lo = tideLoss(g.world, 0, plan),
      hi = tideLoss(g.world, 11, plan)
    return '稳定损失 ' + (lo === hi ? lo : lo + ' 至 ' + hi)
  }
  const loss = attackLoss(g, w.tech, plan)
  return '稳定损失 ' + loss + '　人口损失 ' + (plan === 'evacuate' ? 0 : Math.ceil(loss / 3)) + ' 亿'
}

export function Defense() {
  const { game, deploy } = useGame()
  const g = game!,
    waves = outlook(g)
  return (
    <>
      <div className="defense-chief">
        <Face person="zhao" />
        <div>
          <small>赵衡　/　舰队司令</small>
          <p>
            当前稳定度 {g.human.stability}%，人口 {g.human.population} 亿。
            {waves.length ? '每次威胁可部署一项预案，占用一条指令，抵达时生效。' : '目前没有收到来袭警报。'}
          </p>
        </div>
      </div>
      {waves.map((w, i) => {
        const options: Plan[] = w.from ? ['intercept', 'evacuate'] : ['shelter', 'harvest']
        return (
          <section key={i} className="wave-report">
            <div className="hazard-time">
              <span>
                {w.from ? <ShieldAlert /> : <Sun />}
                {w.from ? g.stars[w.from].name + '来袭' : '星际辐射潮'}
              </span>
              <small>
                {w.due} 年　/　余 {w.due - g.year} 年
              </small>
            </div>
            <p>预计{estimate(g, w, w.plan)}</p>
            {w.plan ? (
              <strong className="deployed">
                <Check />
                已部署　{plans[w.plan].title}
              </strong>
            ) : (
              <div className="response-options">
                {options.map((plan) => {
                  const d = plans[plan],
                    block = planBlock(g, w, plan)
                  return (
                    <button
                      key={plan}
                      disabled={!!block}
                      onClick={() => deploy({ plan, from: w.from, due: w.due })}
                    >
                      <strong>{d.title}</strong>
                      <small>{d.detail}</small>
                      <span>{estimate(g, w, plan)}</span>
                      <small>
                        {d.energy} 能源　{d.matter} 物质
                      </small>
                      {block && <small className="alert">{block}</small>}
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
      <p>按现有防御与已收到的情报估算。升级科技、增建观测站或护卫舰会改变结果。预案确认后无法撤回。</p>
    </>
  )
}

export function AlertStrip({ g }: { g: PublicGame }) {
  const { open, quick } = useGame()
  if (quick || (!urgent(g) && !g.world.beacon)) return null
  const waves = outlook(g)
  const wave = waves.find((w) => !w.plan && (w.from || w.due - g.year <= 20)) ?? waves[0]
  if (urgent(g))
    return (
      <button className={'front-alert' + (wave.plan ? ' ready' : '')} onClick={() => open('defense')}>
        {wave.plan ? <ShieldCheck /> : <ShieldAlert />}
        {wave.from ? '舰队来袭' : '辐射潮'} · {wave.due - g.year} 年　{wave.plan ? '已部署' : '部署防线'}
        <ChevronRight />
      </button>
    )
  return (
    <button className="front-alert ready" onClick={() => open('relic')}>
      <RadioTower />
      灯塔广播中 · 余 {g.world.beacon - g.year} 年<ChevronRight />
    </button>
  )
}
