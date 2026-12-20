import { resolve, type Origin, type Resolution } from './engine/assembly'
import type { Lens } from './situation'
import { domainOrder, type Order2 } from './engine/domain'
import { defaultFleet, type Fleet } from './engine/war'
import type { Port } from './engine/ports'
import { warOrder, type WarOrder } from './engine/war'
import { commission, renameColony, type Facility } from './engine/colony'
import type { Sector, Mission } from './navigation'
import { restore, ignite, plot, type Sketch, type Solution } from './engine/relics'
import { prepare, type Deployment } from './engine/defense'
import { resolveDecision } from './engine/decisions'
import { decodeManual } from './engine/receiver'
import { projectBlock, projects, develop, project, type Project } from './engine/campaign'
import { create } from 'zustand'
import {
  blocked,
  advance,
  untilEvent,
  createGame,
  decide,
  issue,
  type Game,
  type Order,
  visible,
  type PublicGame,
} from './engine/simulation'
import { load, save, type Slot } from './storage'
import { sound } from './audio'

type Overlay =
  | 'setup'
  | 'settings'
  | 'about'
  | 'pause'
  | 'archives'
  | 'log'
  | 'help'
  | 'signal'
  | 'replay'
  | 'system'
  | 'decision'
  | 'tune'
  | 'council'
  | 'contact'
  | 'relic'
  | 'assembly'
  | 'defense'
  | null
type Dock = 'bridge' | 'plot' | 'war' | 'all'
export type Panel = Dock | 'overview' | 'star' | 'civil' | 'research' | 'intel' | 'fleet' | 'diplo' | null
type Slots = Partial<Record<Slot, Game>>
type Store = {
  game?: PublicGame
  slots: Slots
  selected: number
  action: (order: Order2) => void
  fleet: Fleet
  setFleet: (fleet: Fleet) => void
  port: Port
  setPort: (port: Port) => void
  lens: Lens
  spot: string | null
  overview: (spot?: string, lens?: Lens) => void
  systemAt: (id: number) => void
  front: number | null
  trading: boolean
  battle: (id?: number, trading?: boolean) => void
  actWar: (o: WarOrder) => void
  mission: Mission | null
  setMission: (m: Mission) => void
  sector: Sector
  waypoint: number | null
  plot: (sector: Sector, id?: number) => void
  focus: number
  quick: boolean
  decision: (index: number) => void
  tune: (frequency: number, phase: number) => void
  recover: (solution: Solution) => void
  sketch: (draft: Sketch) => void
  deploy: (choice: Deployment, stay?: boolean) => void
  ignite: () => void
  pick: (id: number | null) => void
  // Keep the opening tab while moving between its subpanels.
  dock: Dock
  panel: Panel
  modal: Overlay
  quality: number
  music: boolean
  toggleMusic: () => void
  volume: number
  message: string
  storageError: boolean
  rename: (id: number, name: string) => void
  construct: (id: number, kind: Facility) => void
  build: (key: Project, target?: number, port?: Port) => void
  research: (i: number) => void
  resolution: (order: Resolution) => void
  start: (seed: number, full: boolean, origin?: Origin) => void
  resume: (slot: Slot) => void
  can: (k: Order | Project, target?: number, port?: Port) => string | undefined
  manual: () => Promise<void>
  choose: (order: 'signal' | 'probe' | 'ignore') => void
  command: (order: Order, target?: number, port?: Port) => void
  next: () => void
  skip: () => void
  select: (id: number, center?: boolean) => void
  tab: (p: Panel) => void
  open: (m: Overlay) => void
  home: () => void
  settings: (volume: number, quality: number) => void
}
function pref(key: string, fallback: number, limit: number) {
  try {
    const n = Number(localStorage.getItem('cosmos.' + key) ?? fallback)
    return Number.isInteger(n) && n >= 0 && n <= limit ? n : fallback
  } catch {
    return fallback
  }
}
let state: Game | undefined
let timeout: number
export const useGame = create<Store>((set, get) => {
  const notice = (message: string) => {
    set({ message })
    clearTimeout(timeout)
    timeout = window.setTimeout(() => set({ message: '' }), 2900)
  }
  const persist = async (slot: Slot, g: Game) => {
    try {
      await save(slot, g)
      set((s) => ({ slots: { ...s.slots, [slot]: g } }))
      if (slot === 'manual') notice('已保存至手动存档')
    } catch {
      set({ storageError: true })
      notice('存档失败，请检查浏览器存储权限')
    }
  }
  function show(g: Game, reset = false, keep: Overlay = null) {
    if (!reset && g === state) return
    const old = state
    state = g
    const last = g.log[0]
    if (!keep && !reset && !g.ending && old) {
      if ((g.year === old.year || last.level !== 'info') && !last.text.startsWith('收到临时提案')) {
        notice(last.text)
      } else if (get().message && !get().storageError) set({ message: '' })
    }
    set({
      quick: false,
      game: visible(g),
      ...(g.world.blockades[get().port ?? 0] ? { port: null } : {}),
      modal: g.first ? 'signal' : g.resumeYear && (reset || g.year !== old?.year) ? 'defense' : keep,
      ...(reset || (old && g.year !== old.year)
        ? !reset && get().panel === 'overview' && !g.ending
          ? {}
          : !reset && get().panel === 'war' && !g.ending
            ? {
                front: old?.war.start === g.war.start ? get().front : null,
                trading: get().trading && !g.war.raids.some((r) => !r.guarded),
              }
            : { panel: 'bridge' as const, dock: 'bridge' as const }
        : {}),
      ...(reset
        ? {
            lens: 'all' as const,
            spot: null,
            selected: 1,
            focus: 0,
            port: null,
            fleet: defaultFleet,
            front: null,
            trading: false,
            mission: null,
            sector: 'survey' as const,
            waypoint: null,
          }
        : {}),
    })
    void persist('auto', g)
  }
  return {
    slots: {},
    port: null,
    fleet: defaultFleet,
    setFleet: (fleet) => set({ fleet }),
    action: (order) => {
      if (state) show(domainOrder(state, order), false, order.kind === 'planet' ? 'system' : null)
    },
    setPort: (port) => set({ port }),
    front: null,
    trading: false,
    lens: 'all',
    spot: null,
    overview: (spot, lens = 'all') =>
      set({ panel: 'overview', dock: 'plot', spot: spot ?? null, lens, quick: false, message: '' }),
    systemAt: (selected) => set({ selected, modal: 'system', quick: false, message: '' }),
    battle: (id, trading = false) =>
      set((s) => ({
        trading,
        dock: 'war',
        panel: 'war',
        front: id ?? null,
        selected: id ?? s.selected,
        quick: false,
        message: '',
        modal: null,
      })),
    actWar: (o) => {
      if (state) show(warOrder(state, o))
    },
    quick: false,
    sketch: (draft) => {
      if (state) show(plot(state, draft), false, 'relic')
    },
    recover: (solution) => {
      if (state) show(restore(state, solution), false, 'relic')
    },
    deploy: (choice, stay = true) => {
      if (state) show(prepare(state, choice), false, stay ? 'defense' : null)
    },
    ignite: () => {
      if (state) show(ignite(state))
    },
    decision: (index) => {
      if (state) show(resolveDecision(state, index))
    },
    tune: (frequency, phase) => {
      if (state) show(decodeManual(state, frequency, phase))
    },
    mission: null,
    setMission: (mission) => set({ mission }),
    sector: 'survey',
    waypoint: null,
    plot: (sector, id) =>
      set((s) => ({
        panel: 'plot',
        dock: 'plot',
        sector,
        mission: null,
        waypoint: id ?? null,
        selected: id ?? s.selected,
        quick: false,
        message: '',
        modal: null,
      })),
    pick: (id) => {
      if (id === null) {
        if (get().quick) get().tab(get().dock)
        return
      }
      set((s) => ({
        selected: id,
        quick: true,
        message: '',
        panel: s.panel === 'fleet' || s.panel === 'diplo' ? s.panel : 'star',
      }))
    },
    message: '',
    storageError: false,
    selected: 1,
    focus: 0,
    panel: 'bridge',
    dock: 'bridge',
    modal: null,
    quality: pref('quality', 1, 2),
    music: !!pref('music', 1, 1),
    toggleMusic: () => {
      const music = !get().music
      set({ music })
      try {
        localStorage.setItem('cosmos.music', String(Number(music)))
      } catch {
        /* session only */
      }
    },
    volume: pref('volume', 32, 100),
    can: (k, target = get().selected, port = null) =>
      state &&
      (k in projects
        ? projectBlock(state, k as Project, target, port)
        : blocked(state, k as Order, target, port)),
    rename: (id, name) => {
      if (state) show(renameColony(state, id, name))
    },
    construct: (id, kind) => {
      if (state) show(commission(state, id, kind))
    },
    build: (key, target = get().selected, port = null) => {
      if (state) show(project(state, key, target, port))
    },
    research: (i) => {
      if (state) show(develop(state, i))
    },
    resolution: (order) => {
      if (state) show(resolve(state, order), false, 'assembly')
    },
    start: (seed, full, origin) => show(createGame(seed, full, origin), true),
    resume: (slot) => {
      const g = get().slots[slot]
      if (g) show(g, true)
    },
    manual: async () => {
      if (state) await persist('manual', state)
    },
    choose: (choice) => {
      if (state) show(decide(state, choice))
    },
    command: (order, target = get().selected, port = null) => {
      if (state) show(issue(state, order, target, port))
    },
    skip: () => {
      if (!state) return
      if (state.decisions.current !== null) {
        set({ quick: false, modal: 'decision' })
        return
      }
      show(untilEvent(state))
    },
    next: () => {
      if (state) show(advance(state))
    },
    select: (id, center = false) =>
      set((s) => ({
        quick: false,
        selected: id,
        panel: 'star',
        modal: null,
        focus: s.focus + Number(center),
      })),
    tab: (panel) =>
      set((s) => ({
        panel,
        quick: false,
        dock: panel === 'bridge' || panel === 'all' || panel === 'war' || panel === 'plot' ? panel : s.dock,
        selected: panel === 'plot' ? (s.waypoint ?? s.selected) : s.selected,
      })),
    open: (modal) => set({ modal, quick: false, message: '' }),
    home: () => {
      state = undefined
      set({ game: undefined, modal: null, message: '', quick: false })
    },
    settings: (volume, quality) => {
      set({ quality, volume })
      sound(volume)
      try {
        localStorage.setItem('cosmos.volume', String(volume))
        localStorage.setItem('cosmos.quality', String(quality))
      } catch {
        /* session only */
      }
    },
  }
})
export async function initialize() {
  try {
    const [auto, manual] = await Promise.all([load('auto'), load('manual')])
    if (!state) useGame.setState({ slots: { auto, manual } })
  } catch {
    useGame.setState({ storageError: true })
  }
}
