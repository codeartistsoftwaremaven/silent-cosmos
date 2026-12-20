import { useMemo, useState, type CSSProperties } from 'react'
import {
  Atom,
  ArrowRight,
  ArrowUpRight,
  Landmark,
  Handshake,
  Rocket,
  ScanLine,
  Orbit,
  Gem,
  ShieldCheck,
  History,
  UsersRound,
  CircleCheck,
  CircleDashed,
  BatteryLow,
  LockKeyhole,
  ChevronRight,
  ChevronLeft,
  Timer,
  Network,
  Zap,
  Box,
  Radar,
  Shield,
  EyeOff,
  Building2,
  Sun,
  Waypoints,
  Check,
  Map,
  type LucideIcon,
} from 'lucide-react'
import {
  development,
  technologies,
  stateOf,
  missing,
  nextFor,
  type Department,
  type Destination,
  type Step,
  type Research,
} from './progression'
import { useGame } from './store'
import { branches } from './engine/campaign'
import type { PublicGame } from './engine/simulation'

const offices: Record<Department, [LucideIcon, string]> = {
  civil: [Landmark, '#69e9ca'],
  research: [Atom, '#6adfff'],
  fleet: [Rocket, '#88bfff'],
  diplo: [Handshake, '#efc079'],
  intel: [ScanLine, '#73d7dd'],
  star: [Orbit, '#7eafff'],
  relic: [Gem, '#c19df5'],
  defense: [ShieldCheck, '#eea888'],
}
const disciplines: [LucideIcon, string][] = [
  [Sun, '#efc079'],
  [Waypoints, '#6adfff'],
  [Radar, '#84b5ff'],
  [Shield, '#f3a18b'],
  [EyeOff, '#c19df5'],
  [Building2, '#69e9ca'],
]
const signs = {
  done: CircleCheck,
  ready: CircleDashed,
  locked: LockKeyhole,
  pending: Timer,
  short: BatteryLow,
}
const labels = { done: '已达成', ready: '可推进', locked: '待解锁', pending: '进行中', short: '储备不足' }
type Row = { name: string; key: string; nodes: Step[]; icon: LucideIcon; color: string; visit: () => void }

export function useTree(g: PublicGame, show: boolean, lab: boolean) {
  const { tab, open, plot, setMission } = useGame()
  const [selected, select] = useState([0, 0])
  const [[branch, rank], study] = useState([0, 0])
  const tracks = useMemo(() => (show && !lab ? development(g) : []), [show, g, lab])
  const technologiesByBranch = useMemo(() => (lab ? technologies(g) : []), [lab, g])
  if (!show) return null
  const enter = (panel: Department) => {
    if (panel === 'defense' || panel === 'relic') open(panel)
    else tab(panel)
  }
  const go = (link: Destination) => {
    if ('branch' in link) {
      study([link.branch, link.rank])
      tab('research')
    } else if ('tune' in link) open('tune')
    else if ('sector' in link) {
      plot(link.sector, link.id)
      if (link.mission) setMission(link.mission)
    } else enter(link.panel)
  }
  const rows: Row[] = lab
    ? technologiesByBranch.map((nodes, i) => ({
        key: 'research-' + i,
        name: branches[i][0],
        nodes,
        icon: disciplines[i][0],
        color: disciplines[i][1],
        visit: () => study([i, 0]),
      }))
    : tracks.map(({ key, name, nodes }) => ({
        key,
        name,
        nodes,
        icon: offices[key][0],
        color: offices[key][1],
        visit: () => enter(key),
      }))
  const index = lab ? branch : Math.min(selected[0], rows.length - 1)
  const step = lab ? (rank ? rank - 1 : Math.min(g.world.levels[branch], 2)) : selected[1]
  const row = rows[index]
  const current = row.nodes[step]
  const tech = lab ? technologiesByBranch[branch][step] : undefined
  const pick = (i: number, j: number) => (lab ? study([i, j + 1]) : select([i, j]))
  return { g, rows, index, step, row, current, tech, pick, go, reset: () => study([branch, 0]) }
}
type Tree = NonNullable<ReturnType<typeof useTree>>
const tint = (color: string) => ({ '--tint': color }) as CSSProperties
function displayState(g: PublicGame, item: Step, lab: boolean) {
  const state = stateOf(item)
  return lab && state === 'ready' && missing(g, item.price ?? []).length ? 'short' : state
}
function statusText(item: Step, lab: boolean, state: keyof typeof labels) {
  if (state === 'pending') return item.pending
  return lab && state === 'ready' ? '可研究' : lab && state === 'done' ? '已掌握' : labels[state]
}
export function TreeBoard({ tree, back }: { tree: Tree; back: () => void }) {
  const { rows, index, step, pick, g, tech } = tree
  const tab = useGame((s) => s.tab)
  const completed = rows.flatMap((row) => row.nodes).filter((v) => v.done).length
  return (
    <section className="tree-board" aria-label={tech ? '科研树' : '文明发展树'}>
      <div className="tree-banner">
        <div>
          <h2>{tech ? '科技树' : '文明发展树'}</h2>
          <small>
            {tech ? '已掌握' : '已达成'}　{completed} / {rows.length * 3}
          </small>
        </div>
        <div className="tree-switch">
          {g.world.full && (
            <button onClick={() => tab(tech ? 'all' : 'research')}>
              {tech ? <Network /> : <Atom />}
              {tech ? '发展总览' : '科技树'}
              <ChevronRight />
            </button>
          )}
          <button title="返回星图" onClick={back}>
            <Map />
            <span>返回星图</span>
          </button>
        </div>
      </div>
      <div className="tree-scroll">
        <div className="tree-layout" style={{ '--rows': rows.length } as CSSProperties}>
          <div className="tree-origin">
            <div className="root-globe">
              <span />
              <i />
              <b />
            </div>
            <div>
              {g.world.nomad ? '流浪文明' : '人类文明'}
              <small>科技 {g.human.tech} 级</small>
            </div>
          </div>
          <div className="tree-rows">
            {rows.map(({ key, name, icon: Icon, nodes, color, visit }, i) => (
              <div key={key} className="tree-lane" style={tint(color)} data-current={index === i}>
                <button
                  className="branch-label"
                  onClick={visit}
                  aria-label={name}
                  title={tech ? '查看' + name + '的当前技术' : '打开' + name}
                >
                  <Icon />
                  <b>{name}</b>
                  {tech ? <small>{g.world.levels[i]}/3</small> : <ArrowUpRight />}
                </button>
                {nodes.map((item, j) => {
                  const state = displayState(g, item, !!tech),
                    Mark = signs[state],
                    picked = i === index && step === j
                  return (
                    <div key={j} className="tree-link" data-state={state}>
                      <button
                        className="tree-node"
                        aria-pressed={picked}
                        aria-label={item.title + ' · ' + statusText(item, !!tech, state)}
                        onClick={() => pick(i, j)}
                      >
                        <Mark />
                        <span>{item.title}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="tree-key">
        {(['done', 'ready', 'locked', 'pending', 'short'] as const)
          .filter(
            (k) =>
              (k !== 'pending' && k !== 'short') ||
              rows.some((r) => r.nodes.some((v) => displayState(g, v, !!tech) === k)),
          )
          .map((k) => {
            const Sign = signs[k]
            return (
              <span key={k} data-state={k}>
                <Sign />
                {k === 'ready' && tech ? '可研究' : labels[k]}
              </span>
            )
          })}
        <small>{tech ? '选中技术，确认后开始研究' : '点分支打开操作，点节点查看条件'}</small>
      </div>
    </section>
  )
}
function Price({ g, item, tech }: { g: PublicGame; item: Step; tech?: Research }) {
  if (!item.price || item.done || item.pending) return null
  const lack = missing(g, item.price)
  return (
    <div className="tree-price">
      <div>
        <small>{tech && stateOf(item) === 'locked' ? '本级估算' : tech ? '研究费用' : '单次费用'}</small>
        {item.price.map((amount, i) => {
          const Icon = [Zap, Box, Atom][i]
          return amount ? (
            <span key={i}>
              <Icon />
              {amount} {['能源', '物质', '科研'][i]}
            </span>
          ) : null
        })}
      </div>
      {lack.length > 0 && <small>还缺 {lack.join('、')}</small>}
    </div>
  )
}
export function TreeInspector({ tree }: { tree: Tree }) {
  const { g, row, current: item, tech, go, reset, index, step } = tree
  const { tab, open, dock, research, message } = useGame()
  const state = displayState(g, item, !!tech)
  const next = nextFor(item)
  const cost = missing(g, item.price ?? [])
  const canStudy = tech && (state === 'ready' || state === 'short')
  const Icon = row.icon
  const Mark = signs[state]
  return (
    <>
      <header className="tree-heading">
        {tech ? <Atom /> : <Network />}
        {tech ? '科研' : '目标详情'}
        {tech ? (
          <button className="back-desk" onClick={() => tab(dock)}>
            返回{({ all: '全部操作', bridge: '指挥台', plot: '星图行动', war: '战局' } as const)[dock]}
            <ChevronRight />
          </button>
        ) : (
          <div className="tree-extra">
            <button onClick={() => open('council')}>
              <UsersRound />
              顾问
            </button>
            <button onClick={() => open('log')}>
              <History />
              日志
            </button>
          </div>
        )}
      </header>
      <div className="tree-inspector" style={tint(row.color)}>
        <section className="scroll tree-description" key={row.key + '-' + step}>
          <div className="tree-ident">
            <span>
              <Icon />
            </span>
            <div>
              <small>
                {row.name}　/　{tech ? '第 ' + tech.rank + ' 级' : '阶段 0' + (step + 1)}
              </small>
              <h3>{item.title}</h3>
            </div>
            <em data-state={state}>
              <Mark />
              {statusText(item, !!tech, state)}
            </em>
          </div>
          {tech && message && g.log[0]?.text === message && /^(突破|科技跃迁)/.test(message) && (
            <div aria-live="polite" className="tree-result">
              {message}
            </div>
          )}
          <p>{item.text}</p>
          {tech && <div className="tech-return">{branches[index][4]}</div>}
          <div className="tree-checks">
            <h4>{item.needs.length ? '前置条件' : '起始节点'}</h4>
            {!item.needs.length && (
              <div>
                <Check />
                无前置要求
              </div>
            )}
            {item.needs.map(({ link, met, label }, i) => {
              const content = (
                <>
                  {met ? <Check /> : <LockKeyhole />}
                  <span>{label}</span>
                </>
              )
              return !met && link && !item.pending ? (
                <button key={i} onClick={() => go(link)}>
                  {content}
                  <ChevronRight />
                </button>
              ) : (
                <div key={i}>{content}</div>
              )
            })}
          </div>
          <Price g={g} item={item} tech={tech} />
          {tech && !item.done && tech.rank < 3 && (
            <p className="tree-leap">
              本次有 {12 + Math.min(20, g.world.traded.length * 5)}% 概率连续突破两级。
            </p>
          )}
        </section>
        <div className="tree-actions">
          {canStudy ? (
            <button
              className="tree-confirm"
              disabled={!!cost.length}
              onClick={() => {
                research(index)
                reset()
              }}
            >
              <Atom />
              研究 {item.title}
            </button>
          ) : (
            <button className="tree-confirm" onClick={() => go(next)}>
              {state === 'locked' && tech ? <ChevronLeft /> : null}
              {next.label}
              <ArrowRight />
            </button>
          )}
          {!tech && !('panel' in next && next.panel === row.key) && (
            <button className="tree-secondary" onClick={row.visit}>
              打开{row.name}
              <ArrowUpRight />
            </button>
          )}
        </div>
      </div>
    </>
  )
}
