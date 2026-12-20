import { restriction } from './engine/conflict'
import { useState } from 'react'
import { Atom, Boxes, Building2, Rocket, ChevronRight, Hammer, Orbit, Zap } from 'lucide-react'
import { useGame } from './store'
import { colonyName, colonyOutput, construction, facilities, facilityTypes, maxLevel } from './engine/colony'
import type { PublicGame } from './engine/simulation'
import { distance, transit } from './engine/galaxy'
import { projects } from './engine/campaign'
import './colony.css'

export function ColonyBanner({ g, id }: { g: PublicGame; id: number }) {
  const { rename, battle } = useGame()
  const lock = restriction(g.world, id)
  const frontline = g.war.fronts.some((f) => f.id === id)
  const [editing, edit] = useState(false)
  const name = colonyName(g, id)
  const [draft, setDraft] = useState(name)
  return (
    <div className="launch-bar colony-banner">
      <div className="colony-globe" aria-hidden="true" />
      {editing ? (
        <form
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Escape') edit(false)
          }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!draft.trim()) return
            rename(id, draft)
            edit(false)
          }}
        >
          <input
            autoFocus
            aria-label="殖民星名称"
            value={draft}
            maxLength={12}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button disabled={!draft.trim()}>保存</button>
          <button type="button" onClick={() => edit(false)}>
            取消
          </button>
        </form>
      ) : (
        <>
          <div className="planet-title">
            <strong>{name}</strong>
            <small>{lock ?? g.stars[id].name + ' · 人类殖民星'}</small>
          </div>
          <button
            className="rename"
            onClick={() => {
              setDraft(name)
              edit(true)
            }}
          >
            更名
          </button>
          <button
            className="manage"
            onClick={() =>
              lock && frontline
                ? battle(id)
                : document.getElementById('colony-facilities')?.scrollIntoView({ block: 'start' })
            }
          >
            {lock ? (frontline ? '查看战线' : '查看设施') : '建设设施'}
          </button>
        </>
      )}
    </div>
  )
}

const icons = { array: Zap, refinery: Boxes, campus: Atom }
export function ColonyDesk({ g, id }: { g: PublicGame; id: number }) {
  const lock = restriction(g.world, id)
  const { battle, construct, can, build, open, panel, plot, setPort } = useGame()
  const site = g.world.settlements[id]
  const output = colonyOutput(g.world, id)
  const d = distance(g.stars[0], g.stars[id])
  const reply = g.year + 2 * transit(d)
  const remote = g.routes.find((r) => r.to === id && (r.kind === 'mine' || r.task === 'mine'))
  return (
    <section className="colony-desk" aria-label="殖民地管理">
      <div className="colony-head">
        <Building2 />
        <span>人类领地 · {colonyName(g, id)}</span>
        {panel !== 'plot' ? (
          <button onClick={() => plot('colonies', id)}>星图管理</button>
        ) : (
          <button title="恒星系视角" onClick={() => open('system')}>
            <Orbit />
            轨道
          </button>
        )}
      </div>
      {lock && <p className="blocked-note">{lock}，产出减半，暂停建设和派遣。</p>}
      {g.war.fronts.some((f) => f.id === id) && (
        <button className="map-link" onClick={() => battle(id)}>
          查看战线
          <ChevronRight />
        </button>
      )}
      <button
        disabled={!!lock}
        className="map-link launch-port"
        onClick={() => {
          setPort(id)
          plot('survey')
        }}
      >
        <Rocket />
        从这里出发
        <ChevronRight />
      </button>
      <div className="colony-output">
        <span>
          能源<b>+{output.energy}</b>
        </span>
        <span>
          物质<b>+{output.matter}</b>
        </span>
        <span>
          科研<b>+{output.science}</b>
        </span>
      </div>
      {lock ? (
        <p>以上为封锁期实际产出。解封后自动复工，原有设施无需重建。</p>
      ) : (
        <p>以上产出每回合汇入总储备。现在下令，预计 {reply} 年收到建设回执，届时增加产出。</p>
      )}
      {facilityTypes.map((kind) => {
        const f = facilities[kind],
          job = construction(g, id, kind),
          Icon = icons[kind]
        const capped = job.next > maxLevel
        const label = capped
          ? job.level === maxLevel
            ? '已满级'
            : '已安排至满级'
          : job.next === 1
            ? '建造'
            : '升至 ' + job.next + ' 级'
        return (
          <div
            id={kind === facilityTypes[0] ? 'colony-facilities' : undefined}
            className="facility"
            key={kind}
          >
            <div>
              <Icon />
              <strong>{f.name}</strong>
              <span>
                {job.level} / {maxLevel} 级
              </span>
              <button aria-label={label + f.name} disabled={!!job.reason} onClick={() => construct(id, kind)}>
                {label}
              </button>
            </div>
            <small>
              每级{f.resource} +{f.yield}
              {!capped &&
                '　·　' +
                  [job.energy, job.matter, job.science]
                    .flatMap((v, i) => (v ? [v + ' ' + ['能源', '物质', '科研'][i]] : []))
                    .join(' / ')}
            </small>
            {job.pending.length > 0 && (
              <small className="building">
                <Hammer />
                {job.pending.length} 项在建 · {lock ? '暂停施工' : job.pending[0].due + ' 年起收到回执'}
              </small>
            )}
          </div>
        )
      })}
      {g.world.mines.includes(id) ? (
        <p>{lock ? '轨道矿场停产，物质 +0。' : '轨道矿场已上线，物质 +6 已计入本地总产出。'}</p>
      ) : remote ? (
        <p>
          {remote.task ? '矿场回执' : '采矿船'}在途，预计 {remote.due} 年抵达。
        </p>
      ) : (
        <button className="mine-link" disabled={!!can('mine', id)} onClick={() => build('mine', id)}>
          派遣采矿船
          <small>
            {projects.mine[1]} 能源 / {projects.mine[2]} 物质
          </small>
          <ChevronRight />
        </button>
      )}
      {g.world.nomad > 0 && (
        <button className="mine-link" disabled={!!can('settle', id)} onClick={() => build('settle', id)}>
          在此重建家园<small>40 能源 / 48 物质</small>
          <ChevronRight />
        </button>
      )}
      {site?.work.length ? (
        <small className="awaiting">
          共 {site.work.length} 项建设等待回执，{lock ? '解封后继续。' : '可继续安排。'}
        </small>
      ) : null}
    </section>
  )
}
