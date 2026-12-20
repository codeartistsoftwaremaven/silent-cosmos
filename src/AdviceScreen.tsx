import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Atom,
  AudioLines,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Orbit,
  Radio,
  Zap,
  X,
} from 'lucide-react'
import { adviceForTurn, adviceId, resourceShortage, type Advice } from './advice'
import { council } from './advisers'
import { Face } from './Council'
import { effectsLabel, incidents, rewards } from './engine/decisions'
import { production, type PublicGame } from './engine/simulation'
import type { Goal } from './guide'
import { useGame } from './store'
import './advice.css'

export function useAdvice(g: PublicGame, goal: Goal) {
  const can = useGame((s) => s.can)
  // Rejections are local to this year and never become orders or saved game data.
  const fresh = { year: g.year, hidden: false, dismissedBudget: false, rejected: [] as string[], index: 0 }
  const [stored, update] = useState(fresh)
  const state = stored.year === g.year ? stored : fresh
  const { items, short } = useMemo(() => {
    const items = adviceForTurn(g, goal, can)
    return { items, short: !items.length && resourceShortage(g, can) }
  }, [g, goal, can])
  const active = items.filter((a) => !state.rejected.includes(adviceId(a)))
  const index = state.index < active.length ? state.index : 0
  const current: Advice | undefined = active[index]
  return {
    current,
    short,
    index,
    count: active.length,
    visible: short ? !state.dismissedBudget : !!current && !state.hidden,
    reviewable: !!items.length || short,
    hide: () => update(short ? { ...state, dismissedBudget: true } : { ...state, hidden: true }),
    review: () => update(active.length ? { ...state, hidden: false } : fresh),
    reset: () => update({ ...fresh, dismissedBudget: state.dismissedBudget }),
    move: (delta: number) => update({ ...state, index: (index + delta + active.length) % active.length }),
    decline: () => update({ ...state, index, rejected: [...state.rejected, adviceId(current)] }),
    accepted: () => update({ ...state, index: 0 }),
  }
}
export type AdviceState = ReturnType<typeof useAdvice>

function Terms({ g, step }: { g: PublicGame; step: Advice }) {
  if (step.kind === 'decision') {
    const c = incidents[step.event].choices[step.choice]
    const capped =
      (c.bonus === 'plant' && g.human.plants >= 6) || (c.bonus === 'station' && g.human.stations >= 6)
    return (
      <div className="offer-terms">
        <div>
          <b>立即</b>
          {effectsLabel(c.now)}
        </div>
        {c.later && (
          <div>
            <b>{g.year + 20} 年</b>
            {c.risk ? '成功率 ' + c.risk.success + '%　' : ''}
            {effectsLabel(c.later)}
            {c.bonus ? '　' + (capped ? '满级回收 35 物质' : rewards[c.bonus]) : ''}
            {c.next !== undefined && (g.world.full ? 3000 : 2700) - g.year >= 40 ? '　开启续篇' : ''}
          </div>
        )}
        {c.risk && (
          <div className="alert">
            <b>失败</b>
            {effectsLabel(c.risk.miss)}
          </div>
        )}
        {g.world.beacon > 0 && (c.now.exposure || c.later?.exposure || c.risk?.miss.exposure) ? (
          <div>广播期间暴露度锁定为 100%</div>
        ) : null}
      </div>
    )
  }
  return (
    <div className="offer-cost">
      {!step.cost.some(Boolean) && <span>免费</span>}
      {step.cost.map((n, i) => {
        const Icon = [Zap, Box, Atom][i]
        return n > 0 ? (
          <span key={i}>
            <Icon />
            {n} {['能源', '物质', '科研'][i]}
          </span>
        ) : null
      })}
      {step.kind === 'open' && step.id !== 'tune' && (
        <small>{g.world.relics.length === 4 ? '点火时扣除' : '选定升级后扣除'}</small>
      )}
    </div>
  )
}

export function AdviceScreen({
  g,
  deck,
  explore,
}: {
  g: PublicGame
  deck: AdviceState
  explore: () => void
}) {
  const { open, command, build, research, decision, deploy, actWar, battle, next } = useGame()
  const { current: step, count, index } = deck
  const accept = () => {
    if (!step || g !== useGame.getState().game) return
    deck.accepted()
    switch (step.kind) {
      case 'mask':
        actWar({ kind: 'mask', id: step.id, due: step.due })
        break
      case 'escort':
        actWar({ kind: 'defend', raid: step.raid })
        break
      case 'decision':
        decision(step.choice)
        break
      case 'order':
        command(step.id, step.target)
        break
      case 'project':
        build(step.id, step.target)
        break
      case 'study':
        research(step.index)
        break
      case 'open':
        open(step.id)
        break
      case 'deploy':
        deploy(step.deployment, false)
        break
    }
  }
  if (deck.short) {
    const income = production(g.human, g.world)
    return (
      <div className="advice-screen">
        <section className="budget-note" aria-label="资源提醒" aria-live="polite">
          <Box />
          <h3>资源不足，暂无可执行的行动</h3>
          <p>
            下回合预计产出　能源 {income.energy} · 物质 {income.matter} · 科研 {income.science}
          </p>
          <div>
            <button onClick={deck.hide}>查看星图</button>
            <button className="wide" onClick={next}>
              推进 10 年<ChevronsRight />
            </button>
          </div>
        </section>
      </div>
    )
  }
  if (!step) return null
  const person = council[step.by]
  const event = step.kind === 'decision' ? incidents[step.event] : null
  const urgent = event || step.kind === 'mask' || step.kind === 'escort' || step.kind === 'deploy'
  return (
    <div className="advice-screen">
      <section className={'transmission' + (urgent ? ' priority' : '')} aria-label="顾问建议">
        <div className="transmission-bar">
          <Radio /> <b>{urgent ? '紧急通讯' : '顾问通讯'}</b>
          <small>{g.year} 年</small>
          <button onClick={explore} aria-label="收起建议，查看星图">
            <Orbit />
            查看星图
          </button>
        </div>
        <div className="offer" key={adviceId(step)} aria-live="polite">
          <div className="advisor-visual">
            <Face person={step.by} />
            <div>
              <strong>{person.name}</strong>
              <span>{person.role}</span>
              <AudioLines />
            </div>
          </div>
          <div className="offer-content">
            <div className="offer-type">
              {event ? (
                <button onClick={() => open('decision')}>
                  {event.title} · 查看方案
                  <ArrowRight />
                </button>
              ) : step.kind === 'mask' ? (
                <button
                  onClick={() => useGame.getState().overview('recon-' + step.id + '-' + step.due, 'war')}
                >
                  侦察预警 · 查看星图
                  <ArrowRight />
                </button>
              ) : step.kind === 'escort' ? (
                <button onClick={() => battle()}>
                  港口遇袭 · 查看战局
                  <ArrowRight />
                </button>
              ) : step.kind === 'deploy' ? (
                <button onClick={() => open('defense')}>
                  防线预警 · 查看预案
                  <ArrowRight />
                </button>
              ) : (
                <span>本回合建议</span>
              )}
            </div>
            <h2>{step.title}</h2>
            <p>{step.reason}</p>
            <Terms g={g} step={step} />
          </div>
        </div>
        <div className="offer-actions">
          <div className="cycle">
            {count > 1 ? (
              <>
                <button aria-label="上一条建议" onClick={() => deck.move(-1)}>
                  <ChevronLeft />
                </button>
                <span>
                  {index + 1} / {count}
                </span>
                <button aria-label="下一条建议" onClick={() => deck.move(1)}>
                  <ChevronRight />
                </button>
              </>
            ) : (
              <span>1 / 1</span>
            )}
          </div>
          <button className="decline" onClick={deck.decline} title="本回合收起这条建议，不扣资源">
            <X />
            拒绝建议
          </button>
          <button
            key={adviceId(step)}
            className="adopt"
            onClick={accept}
            title={step.kind === 'open' ? '打开操作界面' : '执行' + step.title}
          >
            <Check />
            采纳建议
          </button>
        </div>
      </section>
    </div>
  )
}
