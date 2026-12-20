import { useState } from 'react'
import {
  ChevronRight,
  Orbit,
  Radio,
  Landmark,
  ShieldAlert,
  Compass,
  Check,
  type LucideIcon,
} from 'lucide-react'
import { useGame } from './store'
import {
  origins,
  options,
  cultures,
  impediment,
  upkeep,
  network,
  type Origin,
  type Resolution,
} from './engine/assembly'
import type { PublicGame } from './engine/simulation'
import { distance, transit } from './engine/galaxy'

export function OriginPicker({ origin, set }: { origin: Origin; set: (o: Origin) => void }) {
  const spec = origins[origin]
  return (
    <div className="heritage">
      <h4>选择起源</h4>
      <div>
        {(Object.keys(origins) as Origin[]).map((k, i) => (
          <button
            key={k}
            onClick={() => set(k)}
            className={k === origin ? 'active' : ''}
            aria-pressed={origin === k}
          >
            <i data-orbit={i} />
            {origins[k][0]}
          </button>
        ))}
      </div>
      <p>
        {spec[1]}　·　专属科技 <b>{spec[2]}</b>
        <br />
        {spec[3]}
      </p>
    </div>
  )
}
type Props = { g: PublicGame }
function priority(g: PublicGame) {
  const e = g.world.era,
    c = e.crisis
  const plea = e.appeals.find((x) => !x.pending && !x.outcome)
  if (
    c &&
    c.loss === undefined &&
    (c.phase < 3 || (c.solution === 'link' && !network(g))) &&
    (!plea || c.due - g.year <= 40)
  )
    return 'filter'
  if (plea) return 'sos'
  if (e.ascent || g.year < 2470) return 'home'
  return g.contacts.length ? 'talk' : e.appeals.length ? 'sos' : 'home'
}
export function AssemblyLink({ g }: Props) {
  const { open } = useGame()
  const e = g.world.era,
    c = e.crisis,
    mode = priority(g),
    count = e.appeals.filter((x) => !x.pending && !x.outcome).length
  const active = count > 0 || mode === 'filter'
  return (
    <button
      className={'map-link senate-link' + (active ? ' urgent' : '')}
      onClick={() => open('assembly')}
      title="星际议会（P）"
    >
      <Landmark />
      <span>
        星际议会
        <small>
          {mode === 'filter'
            ? '大过滤器 · 余 ' + (c!.due - g.year) + ' 年'
            : count
              ? count + ' 份求救待裁决'
              : e.ascent
                ? '飞升 ' + e.ascent.steps + '/10 · ' + (e.ascent.stalled ? '缺少储备' : '供能中')
                : g.year < 2470
                  ? '新手指引 · 起源科技'
                  : '求救通讯 · 条约 · 起源'}
        </small>
      </span>
      <ChevronRight />
    </button>
  )
}
function Vote({ g, order }: { g: PublicGame; order: Resolution }) {
  const { resolution } = useGame()
  const { op } = order
  const [name, power, mass, science, desc] = options[op]
  const block = impediment(g, order)
  const cost = [power && power + ' 能源', mass && mass + ' 物质', science && science + ' 科研']
    .filter(Boolean)
    .join(' · ')
  return (
    <button className="vote" data-op={op} disabled={!!block} onClick={() => resolution(order)}>
      <b>{name}</b>
      <span>{desc}</span>
      <small>
        {cost || '无需资源'}
        {block && '　/　' + block}
      </small>
    </button>
  )
}
const tabs = {
  home: ['文明起源', Compass],
  sos: ['求救通讯', Radio],
  talk: ['条约谈判', Landmark],
  filter: ['宇宙危机', ShieldAlert],
} satisfies Record<string, [string, LucideIcon]>
type Tab = keyof typeof tabs
const reports = ['每一次选择都将写入文明档案。', '航线暴露后，无法召回已经发出的信号。']
export function Assembly({ g }: Props) {
  const w = g.world,
    e = w.era,
    h = g.human,
    c = e.crisis,
    spec = origins[e.origin]
  const { open, tab, plot } = useGame()
  const spot = useGame((s) => (s.panel === 'overview' ? s.spot : null))
  const [page, go] = useState<Tab>(() =>
    spot === 'filter'
      ? 'filter'
      : spot === 'ascent'
        ? 'home'
        : spot?.startsWith('appeal-')
          ? 'sos'
          : priority(g),
  )
  const [id, choose] = useState(g.contacts[0])
  const delegate = g.delegates[id],
    treaty = e.accords.find((x) => x.id === id)
  const alerts = e.appeals.filter((x) => !x.pending && !x.outcome).length
  const warning = page === 'filter' && c && c.loss === undefined
  const milestones: [string, boolean, () => void][] = [
    ['在科研面板投入第一项技术', w.levels.some((n) => n > 0), () => tab('research')],
    ['派探测器带回一份星系报告', w.scans.length > 0, () => plot('survey')],
    ['在辐射潮前 20 年部署防线', w.achievements.deployed, () => open('defense')],
    ['与一个文明建立双向联系', w.achievements.contact, () => plot('contact')],
  ]
  return (
    <div className="assembly">
      <nav>
        {(Object.keys(tabs) as Tab[]).map((k) => {
          const [label, Icon] = tabs[k]
          return (
            <button key={k} className={page === k ? 'active' : ''} onClick={() => go(k)}>
              <Icon />
              {label}
              {k === 'sos' && alerts > 0 && ' ' + alerts}
            </button>
          )
        })}
      </nav>
      <div className={'relay-art ' + page}>
        <div>
          <small>
            公元 {g.year} 年　/　{spec[0]}
          </small>
          <h3>
            {page === 'home'
              ? spec[2]
              : page === 'sos'
                ? alerts
                  ? '收到求救广播'
                  : '远方的回声'
                : page === 'talk'
                  ? '星际协定'
                  : c
                    ? '织网者 · 大过滤器'
                    : '深空监视'}
          </h3>
          <span>
            {warning ? '距清洗波抵达还有 ' + (c.due - g.year) + ' 年' : reports[page === 'sos' ? 1 : 0]}
          </span>
        </div>
        <div className="orbital-clip" aria-hidden="true">
          <div className="eclipse">
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
      <div className="treasury">
        <span>能源 {h.energy}</span>
        <span>物质 {h.matter}</span>
        <span>科研 {h.science}</span>
        <span>暴露 {h.exposure}%</span>
      </div>
      {page === 'home' && (
        <>
          {e.ascent && (
            <>
              <h4>
                飞升阵列 · {e.ascent.steps}/10　{e.ascent.stalled ? '停工待补给' : '恒星异常已暴露'}
              </h4>
              <p>每期扣除 112 能源、52 物质、54 科研。储备不足会停工，至 3000 年截止。</p>
              <Vote g={g} order={{ op: 'abort' }} />
            </>
          )}
          <h4>
            {spec[2]}　·　{e.unlocked ? '已上线' : '待研发'}
          </h4>
          <p>
            {spec[3]}。当前隐匿维护消耗 {upkeep(w)} 能源 / 回合，已从产出扣除。
          </p>
          {!e.unlocked && <Vote g={g} order={{ op: 'unlock' }} />}
          <h4>第一次远航　·　{milestones.filter((s) => s[1]).length}/4</h4>
          {milestones.map(([name, done, action]) => (
            <button
              className="row"
              key={name}
              onClick={() => {
                open(null)
                action()
              }}
            >
              {done ? <Check /> : <Orbit />}
              {name}
              <small>{done ? '完成' : '前往'}</small>
            </button>
          ))}
        </>
      )}
      {page === 'sos' && (
        <>
          {!e.appeals.length && (
            <p>还没有收到求救信号。光速限制了你的视野，远方的沉默也许只是消息尚在途中。</p>
          )}
          {e.appeals
            .slice()
            .sort(
              (a, b) =>
                Number(spot === 'appeal-' + b.id) - Number(spot === 'appeal-' + a.id) ||
                Number(!!a.outcome) - Number(!!b.outcome) ||
                b.received - a.received,
            )
            .map((a) => (
              <section key={a.id} className="appeal-file">
                <h4>
                  {g.stars[a.from].name} · {a.sent} 年发信，{a.received} 年抵达
                </h4>
                <p>
                  “{g.stars[a.rival].name}
                  {
                    [
                      '的舰队在追我们。我们把孩子们送进了冷眠舱。请给我们一条可以降落的航线。',
                      '切断了我们的补给。最后一艘渡船还剩三次变轨燃料。收到请回传引导脉冲。',
                      '的先遣舰抹去了中继站。我们愿交出航路图，换一个能安放穹顶的地方。',
                      '已经突破外层防线。这里是第七医院船，我们还带着一整座城市的胚胎库。',
                    ][a.id % 4]
                  }
                  ”
                </p>
                <strong>
                  {a.outcome ||
                    (a.pending
                      ? options[a.pending][0] + ' · 等待至 ' + a.until + ' 年'
                      : (a.proof === 'trap'
                          ? '呼号共用火控阵列，疑似诱饵'
                          : a.proof
                            ? '已核实平民信号'
                            : '未经核实 · 信号抵达时已过去 ' + (a.received - a.sent) + ' 年') +
                        '　/　' +
                        a.until +
                        ' 年关闭')}
                </strong>
                {!a.pending && !a.outcome && (
                  <>
                    <p>
                      核验往返约 {2 * transit(distance(g.stars[0], g.stars[a.from]))} 年，核验后另有 40
                      年裁决。除拒绝外，发送指令均解除静默并增加 15 暴露。
                    </p>
                    <div className="ballot">
                      {(['rescue', 'verify', 'sell', 'proxy', 'deny'] as const).map((op) => (
                        <Vote key={op} g={g} order={{ id: a.id, op }} />
                      ))}
                    </div>
                  </>
                )}
              </section>
            ))}
        </>
      )}
      {page === 'talk' &&
        (!g.contacts.length ? (
          <>
            <p>只有已建立双向联系的文明才能谈判。已知信号可能来自数十年前。</p>
            <button
              className="row"
              onClick={() => {
                open(null)
                plot('contact')
              }}
            >
              前往联络星图
              <ChevronRight />
            </button>
          </>
        ) : (
          <>
            <div className="delegations">
              {g.contacts.map((i) => (
                <button key={i} onClick={() => choose(i)} className={i === id ? 'active' : ''}>
                  {g.stars[i].name}
                </button>
              ))}
            </div>
            {delegate && (
              <p>
                {delegate.trait} · {cultures[delegate.trait].join('　')}
              </p>
            )}
            <h4>
              {w.allies.includes(id) ? '盟友' : '双向接触'}　·　
              {treaty
                ? options[treaty.op][0] + (treaty.pending ? ' · 等待回执' : ' · 至 ' + treaty.until + ' 年')
                : '尚无专项协定'}
            </h4>
            <p>
              往返回信约需 {2 * transit(distance(g.stars[0], g.stars[id]))} 年。发信解除静默并增加 15
              暴露。交换技术有助建立互信。
            </p>
            <div className="ballot">
              {(['labs', 'shield', 'ban', 'betray'] as const).map((op) => (
                <Vote key={op} order={{ op, id }} g={g} />
              ))}
            </div>
          </>
        ))}
      {page === 'filter' &&
        (!c ? (
          <p>深空观测正常。尚未收到河外异常信号。</p>
        ) : (
          <>
            <h4>
              {c.due} 年 　·　
              {c.loss !== undefined
                ? '已过境 · 稳定度 −' + c.loss
                : c.solution
                  ? options[c.solution][0] + ' · ' + c.phase + '/3'
                  : '选择应对路线'}
            </h4>
            <p>“每一颗点亮的恒星都是伤口。我们来缝合它们。”</p>
            {c.loss === undefined && (
              <>
                <p>
                  清洗波将扫过整个星区。首期投入会锁定路线，每回合可施工一次，共三期。未完成会损失稳定度，隐匿科技和已完成的进度可减轻损伤。
                </p>
                {c.solution === 'link' && !network(g) && (
                  <strong>网络中断。过境前请恢复盟约或殖民港。</strong>
                )}
                <div className="ballot">
                  {(['shade', 'link', 'break'] as const).map((op) => (
                    <Vote key={op} g={g} order={{ op }} />
                  ))}
                </div>
              </>
            )}
          </>
        ))}
    </div>
  )
}
