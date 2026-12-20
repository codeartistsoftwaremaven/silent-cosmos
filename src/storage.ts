import { newEra } from './engine/assembly'
import { vacateHome } from './engine/hunt'
import { searchState } from './engine/hunt'
import { detectFronts } from './engine/war'
import { retire, upgradeLife } from './engine/life'
import { domains } from './engine/domain'
import { startWar } from './engine/war'
import { distance, transit } from './engine/galaxy'
import { emptyDecisions } from './engine/decisions'
import type { Game } from './engine/simulation'
export type Slot = 'auto' | 'manual'
let db: Promise<IDBDatabase> | undefined

function connect() {
  return (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('silent-cosmos', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('journeys')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  }))
}

export async function save(slot: Slot, game: Game) {
  const database = await connect()
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction('journeys', 'readwrite')
    tx.objectStore('journeys').put(game, slot)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}

// Legacy relays had no signature. Reconstruct only documented capital replies,
// using the original transmission date and the light travel delay.
function restoreDelegates(g: Omit<Game, 'version'>) {
  g.delegates = {}
  for (const { id, trait } of g.aliens) {
    const star = g.stars[id]
    const years = new Set(
      g.world.history
        .filter((e) => e.text === star.name + '收到人类的历史信号，选择回应。')
        .map((e) => e.year),
    )
    for (const p of g.queue) {
      if (p.kind === 'reply' && p.from === id && years.has(p.sent)) p.signature = trait
    }
    if (!g.contacts.includes(id)) continue
    const latest = g.log.find((e) => e.target === id && e.text.startsWith(star.name + '确认收到我们的信号。'))
    if (!latest) continue
    const sent = latest.year - transit(distance(star, g.stars[0]))
    if (years.has(sent)) g.delegates[id] = { trait, sent }
  }
}

function upgradeCampaign(g: Game) {
  const w = g.world
  w.blockades ??= {}
  w.intruders ??= []
  for (const c of g.aliens) c.life.search ??= searchState()
  const deployed =
    !!w.tidePlan ||
    w.warnings.some((s) => !!s.plan) ||
    g.log.some((e) => e.text.startsWith('已部署') && e.text.includes('，应对 '))
  w.achievements = {
    deployed,
    window:
      deployed ||
      !!w.warnings.length ||
      (w.full && g.year >= 2480) ||
      g.log.some((e) => e.text.includes('方向发现来袭舰队')),
    contact: !!g.contacts.length || !!w.traded.length || g.log.some((e) => e.text.includes('双向接触，')),
    pact: !!w.allies.length || g.log.some((e) => e.text.includes('接受同盟条约')),
  }
  for (const id of new Set([...g.contacts, ...w.allies, ...g.stats.confirmed.map((c) => c.id)])) {
    if (g.known[id]?.tech === 0 || g.stats.confirmed.some((c) => c.id === id)) retire(g, id)
  }
  detectFronts(g, true)
}
export async function load(slot: Slot) {
  const database = await connect()
  return new Promise<Game | undefined>((resolve, reject) => {
    const req = database.transaction('journeys').objectStore('journeys').get(slot)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const g = req.result
      if (g?.version === 1 || g?.version === 2) {
        const old = g.version === 2 ? g.decisions : null
        g.decisions = emptyDecisions(g.seed, g.year)
        if (old) {
          g.decisions.current = old.current
          g.decisions.followup = old.followup
          const recent = old.current ?? old.followup?.id
          if (recent != null) {
            g.decisions.recent = [recent]
            g.decisions.nextYear = g.year + 30
          }
        }
        g.version = 3
      }
      if (g?.version === 3) {
        try {
          restoreDelegates(g)
          g.version = 4
        } catch {
          reject(Error('无法迁移存档'))
          return
        }
      }
      if (g?.version === 4 && g.world && Array.isArray(g.log)) {
        // Only delivered reports can restore past scans and incoming fleet alerts.
        const reports: Game['log'] = g.log
        const scans = [
          ...new Set(reports.flatMap((e) => (e.target && e.text.includes('探测数据传回') ? [e.target] : []))),
        ]
        const warnings = reports.flatMap((e) => {
          const year = Number(e.text.match(/方向发现来袭舰队！预计 (\d+) 年抵达/)?.[1])
          if (!e.target || !(year > g.year)) return []
          return [{ from: e.target, due: year, tech: g.known?.[e.target]?.tech ?? 0 }]
        })
        Object.assign(g.world, { relics: [], sketches: {}, scans, beacon: 0, warnings, tidePlan: null })
        g.version = 5
      }
      if (g?.version === 5 && g.world) {
        g.world.settlements = {}
        g.version = 6
      }
      if (
        g?.version === 6 &&
        Array.isArray(g.world?.colonies) &&
        g.stars?.length === 100 &&
        g.stars.every((s: unknown) => !!s)
      ) {
        g.war ??= startWar(g.seed, g.stars, g.year, g.world.full, g.world.colonies)
        g.version = 7
      }
      if (g?.version === 7) {
        try {
          g.world.domain ??= domains(g.seed, g.year)
          if (!g.frames) upgradeLife(g)
          g.version = 8
        } catch {
          reject(Error('无法迁移文明档案'))
          return
        }
      }
      if (g?.version === 8) {
        try {
          upgradeCampaign(g)
          g.version = 9
        } catch {
          reject(Error('无法迁移战区档案'))
          return
        }
      }
      if (g?.version === 9 && g.world && Array.isArray(g.aliens)) {
        g.world.era = newEra()
        g.plots ??= []
        for (const c of g.aliens) if (c.life) c.life.embargo = 0
        if (g.world.nomad && Array.isArray(g.world.intruders) && Array.isArray(g.world.warnings))
          vacateHome(g)
        g.version = 10
      }
      if (
        g &&
        (g.version !== 10 ||
          !Array.isArray(g.plots) ||
          !Array.isArray(g.world?.era?.appeals) ||
          !Array.isArray(g.world.era.accords) ||
          !g.world?.achievements ||
          !g.world?.blockades ||
          !Array.isArray(g.world?.intruders) ||
          !g.world?.domain?.ship ||
          !Array.isArray(g.world.domain.sites) ||
          !Array.isArray(g.frames) ||
          !g.stats ||
          !Array.isArray(g.aliens) ||
          g.aliens.some((a: Game['aliens'][number]) => !a.life?.search) ||
          !Array.isArray(g.war?.fronts) ||
          !Array.isArray(g.war?.raids) ||
          !Array.isArray(g.war?.stock) ||
          !Array.isArray(g.war?.sold) ||
          !g.war?.score ||
          !Array.isArray(g.war.bulletins) ||
          !g.world?.settlements ||
          !Array.isArray(g.world.colonies) ||
          !Array.isArray(g.world?.relics) ||
          !g.world.sketches ||
          !Array.isArray(g.world.warnings) ||
          !Array.isArray(g.world.scans) ||
          !g.delegates ||
          !g.decisions ||
          g.stars?.length !== 100 ||
          !g.human ||
          !g.known)
      )
        reject(Error('无法识别存档'))
      else resolve(g)
    }
  })
}
