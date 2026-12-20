import { Assembly, OriginPicker } from './Assembly'
import { type Origin, origins } from './engine/assembly'
import { Chronicle } from './Chronicle'
import { Worlds } from './DeepSpace'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpen,
  ChevronsRight,
  CircleHelp,
  History,
  Maximize,
  Minimize,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Telescope,
  Volume2,
  VolumeX,
  X,
  Orbit,
  House,
  Satellite,
  RadioTower,
} from 'lucide-react'
import { initialize, useGame } from './store'
import { Space } from './renderer/Space'
import { controller } from './controller'
import { sound, soundtrack } from './audio'
import { endings } from './engine/simulation'
import { spectra } from './engine/galaxy'
import { Hud } from './Hud'
import { Decision, Tuner } from './Interactions'
import './style.css'
import './interactions.css'
import { FirstBrief, Council, ReplayLeaders } from './Council'
import './council.css'
import { Relics, Defense } from './Frontier'
import './frontier.css'
import './desk.css'
import './expedition.css'
import './era.css'
import './tree.css'
import './situation.css'
import './assembly.css'

const freshSeed = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
function Tools() {
  const { volume, quality, settings } = useGame()
  const [full, setFull] = useState(false)
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement)
    changed()
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  return (
    <div className="tools">
      <button title={volume ? '静音' : '开启声音'} onClick={() => settings(volume ? 0 : 32, quality)}>
        {volume ? <Volume2 /> : <VolumeX />}
      </button>
      {document.fullscreenEnabled && (
        <button
          title={full ? '退出全屏' : '全屏'}
          onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      )}
    </div>
  )
}
function Wave() {
  return (
    <span className="wave">
      {Array.from({ length: 45 }, (_, i) => (
        <i
          key={i}
          style={{
            height: 2 + Math.sin(i * 0.82) ** 2 * (4 + 18 * Math.sin(i * 0.13) ** 8),
            animationDelay: i * -0.3 + 's',
          }}
        />
      ))}
    </span>
  )
}
function Menu() {
  const { open, slots } = useGame()
  return (
    <main className="landing">
      <Tools />
      <div className="launch">
        <div className="titlemark">
          <span />
          <img src="./mark.svg" alt="" />
          <span />
        </div>
        <h1>寂静星海</h1>
        <div className="subtitle">SILENT COSMOS</div>
        <nav>
          <button className="primary" onClick={() => open('setup')}>
            <Play />
            新的旅程
            <ChevronsRight />
          </button>
          <button onClick={() => open('archives')} disabled={!slots.auto && !slots.manual}>
            <History />
            继续游戏
            <ChevronsRight />
          </button>
          <button onClick={() => open('settings')}>
            <Settings />
            游戏设置
            <ChevronsRight />
          </button>
          <button onClick={() => open('about')}>
            <CircleHelp />
            关于游戏
            <ChevronsRight />
          </button>
        </nav>
      </div>
      <div className="edition">
        <b />
        版本 3.2.0 <span /> 群星歧途
      </div>
      <div className="frequency">
        <Wave /> 1420.4 MHz
      </div>
    </main>
  )
}
function Setup() {
  const [seed, setSeed] = useState(freshSeed)
  const [full, setFull] = useState(true)
  const [origin, setOrigin] = useState<Origin>('earth')
  const { start, slots } = useGame()
  return (
    <>
      <p className="quote">
        我们终于听见了宇宙的声音。
        <br />
        但我们是否应该让宇宙听见我们？
      </p>
      <div className="choices">
        <button className={full ? 'active' : ''} onClick={() => setFull(true)}>
          完整战役 · 60 回合
        </button>
        <button className={!full ? 'active' : ''} onClick={() => setFull(false)}>
          初次接触 · 30 回合
        </button>
      </div>
      <p>
        {full
          ? '复原失落航标、建立同盟或飞升。每百年一次的辐射潮将考验你的防线。'
          : '精简试玩。专注观测与通信，让人类延续到 2700 年。'}
      </p>
      {full && <OriginPicker origin={origin} set={setOrigin} />}
      <label className="line">
        星图种子
        <input
          inputMode="numeric"
          aria-label="星图种子"
          value={seed}
          onChange={(e) => setSeed(e.target.value.replace(/\D/g, '').slice(0, 9))}
        />
        <button title="随机种子" onClick={() => setSeed(freshSeed())}>
          <RefreshCw />
        </button>
      </label>
      {slots.auto && <small>新旅程将替换自动存档，手动存档会保留。</small>}
      <button className="wide" disabled={!seed} onClick={() => start(Number(seed), full, origin)}>
        进入星海 <ArrowRight />
      </button>
    </>
  )
}
function SettingsView() {
  const { volume, quality, settings, music, toggleMusic } = useGame()
  return (
    <>
      <label className="line">
        主音量{' '}
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(e) => settings(+e.target.value, quality)}
        />
        <em>{volume}%</em>
      </label>
      <button className="row" aria-pressed={music} onClick={toggleMusic}>
        动态配乐 · 远帆<small>{music ? '开启' : '关闭'}</small>
      </button>
      <h4>渲染画质</h4>
      <div className="choices">
        {['流畅', '均衡', '精细'].map((x, i) => (
          <button key={x} onClick={() => settings(volume, i)} className={quality === i ? 'active' : ''}>
            {x}
          </button>
        ))}
      </div>
      <p>画质会调整渲染分辨率、星尘密度与星图刷新率。更改即时生效。</p>
    </>
  )
}
function Signal() {
  const { choose } = useGame()
  return (
    <>
      <div className="signal-band">
        <Radio />
        <Wave />
        <b>天苑四　/　50 光年</b>
      </div>
      <FirstBrief />
      <button className="row" onClick={() => choose('signal')}>
        <RadioTower />
        回复信号 <small>12 能源 · 暴露 +24</small>
      </button>
      <button className="row" onClick={() => choose('probe')}>
        <Satellite />
        派遣探测器调查 <small>18 能源 · 25 物质</small>
      </button>
      <button className="row" onClick={() => choose('ignore')}>
        <Telescope />
        暂时忽略 <small>稍后再处理</small>
      </button>
    </>
  )
}
function Archives() {
  const { slots, resume } = useGame()
  return (
    <>
      {(['auto', 'manual'] as const).map((key) => {
        const g = slots[key]
        return (
          <button key={key} className="row" disabled={!g} onClick={() => resume(key)}>
            <Save />
            {key === 'auto' ? '自动存档' : '手动存档'}
            <small>{g ? g.year + ' 年 · 星图 ' + g.seed : '空白'}</small>
          </button>
        )
      })}
      <p>读取后将从所选进度继续自动保存。存档仅保存在此浏览器、此网址下。</p>
    </>
  )
}
function Pause() {
  const { open, manual, home } = useGame()
  return (
    <>
      <button className="row" onClick={() => open(null)}>
        <Play />
        继续旅程
      </button>
      <button className="row" onClick={manual}>
        <Save />
        手动存档
      </button>
      <button className="row" onClick={() => open('archives')}>
        <History />
        读取存档
      </button>
      <button className="row" onClick={() => open('settings')}>
        <Settings />
        游戏设置
      </button>
      <button className="row" onClick={() => open('help')}>
        <BookOpen />
        航行手册
      </button>
      <button className="row" onClick={home}>
        <House />
        返回主菜单
      </button>
    </>
  )
}
function SystemView() {
  const { game, selected, plot } = useGame()
  const [orbit, choose] = useState(0)
  const owned = game!.world.colonies.includes(selected)
  const canBuild = game!.world.full && (owned || (!selected && !game!.world.nomad))
  const s = game!.stars[selected],
    count = 3 + (s.id % 5)
  return (
    <>
      <div className={canBuild ? 'orbital-view' : undefined}>
        <div className="system" style={{ color: spectra[s.type][1] }}>
          <b />
          {Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              className={
                canBuild && i === orbit ? 'selected-path' : owned && i === 1 ? 'inhabited' : undefined
              }
              style={{
                width: ((i + 1) * 88) / count + '%',
                animationDuration: 12 + i * 9 + 's',
                animationDelay: -(i * 3 + s.id) + 's',
              }}
            >
              <i />
            </span>
          ))}
        </div>
        <p>
          {canBuild && (
            <strong>
              {s.name} · {orbit + 1} 号行星
            </strong>
          )}
          {spectra[s.type][0]}　·　{count} 条行星轨道　·　
          {s.report?.richness ? '资源丰度 ' + s.report.richness + '%' : '资源尚未探明'}
        </p>
      </div>
      {canBuild && <Worlds g={game!} id={selected} orbit={orbit} choose={choose} />}
      {owned && (
        <button className="wide" onClick={() => plot('colonies', selected)}>
          管理殖民星 · {game!.world.settlements[selected]?.name ?? s.name + ' II'}
        </button>
      )}
    </>
  )
}
function ArchiveLog({ truth = false }: { truth?: boolean }) {
  const { game, select } = useGame()
  const g = game!
  const [filter, setFilter] = useState<'全部' | '隐秘' | '人类'>('全部')
  const history = g.replay?.history.filter(
    (e) =>
      filter === '全部' || (filter === '人类') === g.log.some((l) => l.year === e.year && l.text === e.text),
  )
  return (
    <>
      {truth && <Chronicle g={g} />}
      {truth && <ReplayLeaders g={g} />}
      {truth && (
        <div className="choices">
          {(['全部', '隐秘', '人类'] as const).map((f) => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
              {f === '全部' ? '完整历史' : f === '隐秘' ? '未曾获知' : '人类记录'}
            </button>
          ))}
        </div>
      )}
      <section className="records">
        {(truth ? history! : g.log).map((e, i) => {
          const body = (
            <>
              <em>{e.year}</em>
              <span className={e.level}>{e.text}</span>
            </>
          )
          return !truth && e.target != null ? (
            <button key={i} onClick={() => select(e.target!, true)}>
              {body}
              <ArrowRight />
            </button>
          ) : (
            <div key={i}>{body}</div>
          )
        })}
      </section>
    </>
  )
}
function Guide() {
  const g = useGame((s) => s.game)!
  return (
    <>
      <h4>时间与行动</h4>
      <p>
        每回合 10 年，行动不限次数，资源足够即可继续下令。滚轮缩放，拖动平移，双击恒星查看轨道。空格推进，Esc
        暂停。点击日志可定位事件。
      </p>
      <p>
        在星图中央翻看顾问建议。采纳会执行指令或进入对应玩法。拒绝只收起这一条，不会扣费。点「星图行动」或按
        M，点击星图编号，或从太阳系拖到恒星预览航线。确认派遣才消耗资源。按 Esc 返回列表，按 C
        回到指挥台。准备好后点「推进 10 年」。按 1 至 6 切换面板，按 H 回到母星。星图可双指缩放。
      </p>
      <h4>文明发展树</h4>
      <p>
        按 T 或点「全部操作」。点左侧分支名进入操作，点右侧节点查看进度和条件。完整战役按 3
        展开六条科研路线。查看技术不会扣费，只有按下研究按钮才会消耗资源。
      </p>
      <h4>测绘与开发</h4>
      <p>
        探测器抵达后还要等待数据传回。首次测绘距太阳系至少 24 或 48 光年的恒星分别多得 12 或 25 科研。收到第
        1、3、5 份不同星系的报告还有阶段奖励。点击回传报告，可根据已知情报继续开发或联络。
      </p>
      <h4>殖民港与建设</h4>
      <p>
        完整战役中，先研究文明工程第 1
        级，派遣殖民舰到已探明的无人星系。收到回执后，从「星图行动」中的「殖民地」选择星球。可连续安排电站、精炼厂或研究院，各有三级。下令时扣费，建设消息往返各走一段光程，收到回执后提高每回合产量。
      </p>
      <p>
        在人类领地点「从这里出发」，再选目标和任务。出发港可选太阳系、殖民星或自动就近，往返时间按实际航程计算。
      </p>
      <h4>银河战局与商队</h4>
      <p>
        完整战役中按
        W，点编号查看会战。中立可派观测舰获取科研。加入阵营后可编组轻舰和重舰。齐射克制包抄，包抄克制拦截，拦截克制齐射。至少三艘轻舰组成拦截屏障能阻止追击。发信后暴露达到
        50% 时，即使保持中立也可能被赤潮军团追踪。收到警报后可部署护航。
      </p>
      <p>
        在「战局」打开「商队交易」。每 30
        年换一支商队，可交换能源、物质，出售已完成的测绘报告，或委托商队侦察。
      </p>
      <h4>行星、方舟与文明记忆</h4>
      <p>
        文明面板可开发太阳系行星。殖民星的「轨道」里可以开发当地行星。气态与熔岩行星擅长采能，岩质行星适合船坞，冰封行星适合研究。单颗行星只能建设一项永久设施。
      </p>
      <p>
        观察防线预报。用避难所抵御磁暴，拦截网应对碎星雨，分布式通信应对通信风暴。盟友、殖民地、避难城和近期测绘会减轻损害。
      </p>
      <p>
        发现信号源后可以先赠送物资，争取署名回执。双向接触后在「外交」派出特使，试探实力或赠送物资。威慑失败或虚报被识破可能使对方撕毁盟约。关系读数只反映回信发出时的状态。
      </p>
      <p>
        文明工程升至 3
        级后，可在舰队页建造方舟。进入文明面板安装舱室，手动启航或等待母星陷落。维持补给、船体和能源，或者寻找新家园。游戏结束后，在宇宙复盘里拖动年份回看各文明的兴衰。
      </p>
      <h4>提案与顾问</h4>
      <p>
        琥珀色临时提案通常间隔三至五回合，只在当回合有效。高风险方案会列出成功率，二十年后揭晓结果，有些还会开启续篇。手动调谐让两条波形吻合后，可省去解析脉冲的能源与科研费用。
      </p>
      <p>下一事件会跳过空闲回合，遇到任务抵达、提案、警报或重要报告时停止，一次最多五回合。</p>
      <h4>顾问与联络</h4>
      <p>
        在「全部操作」中点「顾问」可查看本回合建议。临时提案中点击不同头像可以对比理由，亮边标出当前顾问支持的方案。查看意见免费。收到外星领袖回信后，在星系或顾问团内可阅读译文。旅程结束时，点击复盘中的人物即可查看完整档案。
      </p>
      <h4>遗迹与防线</h4>
      <p>
        按 R
        打开遗迹。从蓝色起点出发，点击相邻格，按编号接通所有核心，再到达金色终点。点击已走过的格子可撤回。每章永久保留一件装置。观测站、探测器和侦察舰可以带回更多光谱。
      </p>
      <p>
        按 D
        进入防线。来袭警报送达后可拦截、疏散、诱敌或请求联合救援。完整战役中，提前二十年可以防护辐射潮或采集能量。每项预案只对指定的一次危机生效。
      </p>
      <h4>光速与暴露</h4>
      <p>
        青色虚线内是观测范围。信号每年传播 1 光年，探测器抵达后仍需回传数据。向天苑四发信，最快 100
        年后完成接触。暴露越高越容易被截获，静默不能撤回信号。
      </p>
      <h4>生存与结局</h4>
      <p>
        能源不足会消耗稳定度。稳定度或人口归零，文明覆灭。存活至 {g.world.full ? 3000 : 2700}{' '}
        年可达成寂静永存或群星回响。
      </p>
      {g.world.full && (
        <>
          <p>
            复原四章遗迹、解析三段脉冲、建成两座观测站后，可以在遗迹档案中点燃长夜灯塔。保持广播一百年且守住母星，达成守灯人的结局。
          </p>
          <p>
            每百年有辐射潮。采能环若未部署匹配的防护，会过载并额外损失 36
            稳定度。探明无人星系后可派采矿船和殖民舰。
          </p>
          <p>
            与三个文明结盟并维持三回合，消灭清除者与守望者，或完成全部科技、采能环、殖民或技术交换后启动终极工程，可提前获胜。
          </p>
          <p>
            工程三级后建造方舟。母星陷落后可在舰队面板重建家园，或流浪百年并储备 120
            能源，保持补给和船体高于零。抵达 3000 年前需完成重建或自给。
          </p>
        </>
      )}
    </>
  )
}
const titles = {
  setup: '新的旅程',
  assembly: '星际议会',
  relic: '失落航标',
  defense: '行星防线',
  settings: '游戏设置',
  about: '关于游戏',
  pause: '已暂停',
  archives: '读取存档',
  signal: '第一次来信',
  decision: '临时提案',
  council: '顾问团与星际联络',
  contact: '顾问团与星际联络',
  tune: '手动调谐',
  log: '观测日志',
  help: '航行手册',
  replay: '宇宙复盘',
  system: '恒星系',
}
function close() {
  const { game, modal, open } = useGame.getState()
  if (modal === 'signal') return
  open(game && !game.ending && ['settings', 'archives'].includes(modal ?? '') ? 'pause' : null)
}
function Overlay() {
  const { game, modal, open, selected, home } = useGame()
  const end = game?.ending
  if (!modal && !end) return null
  const content = () => {
    switch (modal) {
      case 'assembly':
        return <Assembly g={game!} />
      case 'relic':
        return <Relics />
      case 'defense':
        return <Defense />
      case 'setup':
        return <Setup />
      case 'settings':
        return <SettingsView />
      case 'archives':
        return <Archives />
      case 'pause':
        return <Pause />
      case 'signal':
        return <Signal />
      case 'council':
      case 'contact':
        return <Council />
      case 'decision':
        return <Decision />
      case 'tune':
        return <Tuner />
      case 'system':
        return <SystemView />
      case 'help':
        return <Guide />
      case 'replay':
        return <ArchiveLog truth />
      case 'log':
        return <ArchiveLog />
      case 'about':
        return (
          <>
            <p>《寂静星海》是一款原创单人星际生存策略游戏。每一束光，都来自一个无法确认的过去。</p>
            <p>
              版本 3.2.0　·　群星歧途
              <br />
              实时渲染　Three.js　 /　 图标　Lucide
              <br />
              原创生成贴图　·　动态配乐《远帆》
            </p>
          </>
        )
      default:
        return (
          end && (
            <>
              <div className={'finale ' + end}>
                <Orbit />
              </div>
              <p>{endings[end][1]}</p>
              {game.replay?.stats.cause && <p>最后记录　{game.replay.stats.cause}</p>}
              {game.world.full && (
                <p>
                  {origins[game.world.era.origin][0]}　·　接纳 {game.world.era.rescued} 批难民　·　飞升进度{' '}
                  {game.world.era.ascent?.steps ?? 0}/10
                </p>
              )}
              <p>
                公元 {game.year} 年　·　双向接触 {game.contacts.length}　·　科技 {game.human.tech} 级
              </p>
              {game.world.relics.length > 0 && (
                <p>
                  复原遗迹 {game.world.relics.length} / 4　·　主动探测 {game.world.scans.length} 个星系
                </p>
              )}
              <button className="row" onClick={() => open('replay')}>
                <History />
                查看宇宙复盘
              </button>
              <button
                className="row"
                onClick={() => useGame.getState().start(game.seed, game.world.full, game.world.era.origin)}
              >
                <RotateCcw />
                重试同一星图
              </button>
              <button className="row" onClick={home}>
                <RotateCcw />
                返回主菜单
              </button>
            </>
          )
        )
    }
  }
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <article role="dialog" aria-modal="true" aria-labelledby="dialog-title" data-screen={modal}>
        <header>
          <h2 id="dialog-title">
            {modal === 'system' ? game!.stars[selected].name : modal ? titles[modal] : endings[end!][0]}
          </h2>
          {modal && modal !== 'signal' && (
            <button title="关闭" onClick={close}>
              <X />
            </button>
          )}
        </header>
        {content()}
      </article>
    </div>
  )
}
function App() {
  const { game, quality, message, storageError, modal, music } = useGame()
  const tense =
    !!game &&
    !game.ending &&
    (game.world.warnings.length > 0 ||
      (!!game.world.era.crisis && game.world.era.crisis.loss === undefined) ||
      !!game.world.era.ascent)
  useEffect(() => soundtrack(music, tense), [music, tense])
  useEffect(controller, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = useGame.getState()
      if (e.target instanceof HTMLInputElement && e.target.closest('.colony-banner')) return
      if (e.target instanceof HTMLSelectElement && e.key !== 'Escape') return
      if (e.key === 'Escape') {
        if (s.quick) s.pick(null)
        else if (s.modal) close()
        else if (s.panel === 'research') s.tab(s.dock)
        else if (s.panel === 'all') s.tab('bridge')
        else if (s.panel === 'war') s.front === null ? s.tab('bridge') : s.battle()
        else if (s.panel === 'overview') s.spot ? s.overview(undefined, s.lens) : s.tab('bridge')
        else if (s.panel === 'plot') s.waypoint === null ? s.tab('bridge') : s.plot(s.sector)
        else if (s.game && !s.game.ending) s.open('pause')
      }
      if (s.game && !s.modal && !s.game.ending && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'KeyT') s.tab('all')
        if (e.code === 'KeyR') s.open('relic')
        if (e.code === 'KeyP' && s.game.world.full) s.open('assembly')
        if (e.code === 'KeyD') s.open('defense')
        if (e.code === 'KeyC') s.tab('bridge')
        if (e.code === 'KeyW' && s.game.world.full) s.battle()
        if (e.code === 'KeyG') s.overview()
        if (e.code === 'KeyM') s.plot('survey')
        if (e.code === 'KeyH') s.select(0, true)
        const panel = (['star', 'civil', 'research', 'fleet', 'diplo', 'intel'] as const)[Number(e.key) - 1]
        if (panel && (panel !== 'diplo' || s.game.world.full)) s.tab(panel)
      }
      if (
        e.code === 'Space' &&
        e.target instanceof HTMLButtonElement &&
        e.target.closest(
          '.advice-screen,.planning,.situation-view .spot-options,.situation-view .situation-lenses,.situation-view .spot-pin,.situation-view .situation-feed,.speed-menu,.tree-board,.tree-inspector,.tree-heading',
        )
      )
        return
      if (e.code === 'Space' && s.game && !s.modal && !e.repeat && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        s.next()
      }
    }
    const audio = () => sound(useGame.getState().volume, true)
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', audio)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', audio)
    }
  }, [])
  return (
    <>
      <Space menu={!game} quality={quality} seed={game?.seed ?? 2400} />
      <div inert={!!modal || !!game?.ending}>{game ? <Hud game={game} /> : <Menu />}</div>
      <Overlay />
      {((message && (!game || modal)) || storageError) && (
        <div role="status">{message || '存储不可用，本局无法保存'}</div>
      )}
    </>
  )
}
void initialize()
createRoot(document.getElementById('root')!).render(<App />)
