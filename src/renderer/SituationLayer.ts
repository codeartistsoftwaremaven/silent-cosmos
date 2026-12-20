import { tint, type Spot, type Lens } from '../situation'
import type { Point } from '../engine/galaxy'
import type { PublicGame } from '../engine/simulation'

export type SituationView = { items: Spot[]; lens: Lens; active?: Spot; choose: (key?: string) => void }
type Rect = Point & { w: number; h: number }
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(x, lo))
export const overlaps = (a: Rect, b: Rect, pad = 5) =>
  a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y

// In the combined view, give priority to crises, arrivals and live work.
function visibleSpots(view: SituationView) {
  if (view.active) return [view.active]
  if (view.lens !== 'all') return view.items
  return view.items.filter(
    (s) => s.kind !== 'site' && !(s.kind === 'home' && !s.due && view.items.some((m) => m.kind === 'trader')),
  )
}
export function frameSituations(view: SituationView, g: PublicGame, w: number, h: number, scale: number) {
  const tight = w <= 600 || h < 440
  const list = visibleSpots(view).slice(0, 16)
  const ids = new Set(list.flatMap((s) => (s.source !== undefined ? [s.source, s.id] : [s.id])))
  if (!view.active || ids.size === 0) ids.add(0)
  const points = [...ids].map((i) => g.stars[i])
  const xs = points.map((s) => s.x),
    ys = points.map((s) => s.y)
  const l = Math.min(...xs),
    r = Math.max(...xs),
    t = Math.min(...ys),
    b = Math.max(...ys)
  const padX = tight ? 53 : 136,
    top = tight ? 76 : 122,
    bottom = view.active ? (tight ? Math.min(h * 0.52, 166) : 174) : tight ? 62 : 103
  const factor = Math.min(
    Math.max(80, w - 2 * padX) / (r - l || 1),
    Math.max(48, h - top - bottom) / (b - t || 1),
  )
  const z = clamp(factor / scale, 0.32, view.active ? 3.25 : 2.35)
  return {
    x: (l + r) / 2 + (tight ? 10 : 16) / (z * scale),
    y: (t + b) / 2 + (bottom - top) / (2 * z * scale),
    z,
  }
}

export function drawTerritory(
  c: CanvasRenderingContext2D,
  g: PublicGame,
  pts: Point[],
  view: SituationView,
  time: number,
) {
  c.save()
  const home = pts[0]
  if (view.lens === 'industry' || view.lens === 'all' || view.lens === 'news') {
    const diplomacy = view.lens === 'news'
    const ids = diplomacy ? g.contacts : g.world.colonies
    for (const id of ids) {
      const p = pts[id]
      const ally = g.world.allies.includes(id)
      const color = diplomacy ? (ally ? '#a7e1ff' : '#bc99ff') : '#56ecbc'
      c.strokeStyle = color + '7a'
      c.lineWidth = 1
      c.setLineDash(diplomacy ? [2, 6] : [6, 6])
      c.lineDashOffset = -time / 85
      c.beginPath()
      c.moveTo(home.x, home.y)
      c.lineTo(p.x, p.y)
      c.stroke()
    }
  }
  c.setLineDash([])
  for (const s of view.items) {
    if (s.kind === 'battle' || s.kind === 'flight') continue
    const p = pts[s.id],
      color = tint(s)
    const danger = s.urgent || s.kind === 'event'
    if (s !== view.active && !danger && !['colony', 'site', 'mine', 'signal'].includes(s.kind)) continue
    const t = (time / (danger ? 1650 : 3100) + s.id * 0.17) % 1
    const r = danger ? 26 : 17
    c.strokeStyle = color
    c.lineWidth = danger ? 2 : 1
    c.globalAlpha = 0.8 * (1 - t)
    c.beginPath()
    c.arc(p.x, p.y, r + t * (danger ? 37 : 16), 0, 2 * Math.PI)
    c.stroke()
    c.globalAlpha = 0.85
    c.lineWidth = 1.5
    for (let j = 0; j < 4; j++) {
      const a = (Math.PI * j) / 2 + time * 0.00038
      c.beginPath()
      c.arc(p.x, p.y, r + 2, a, a + 0.62)
      c.stroke()
    }
  }
  c.restore()
}

// Offset annotations in screen space only. Keep the star, its ships and the map controls reachable.
export function spotLayout(
  view: SituationView,
  pts: Point[],
  w: number,
  h: number,
  ships: { p: Point; r: number }[],
) {
  const tight = w <= 600 || h < 440
  const top = tight ? 46 : 80,
    bottom = view.active ? (tight ? Math.min(h * 0.48, 160) : 154) : tight ? 53 : 93
  const gap = tight ? 4 : 7
  const mask: Rect[] = [
    { x: w - (tight ? 45 : 69), y: h / 2 - (tight ? 79 : 114), w: 78, h: tight ? 158 : 228 },
  ]
  const taken: Rect[] = []
  const tags = new Map<string, Rect>()
  const list = visibleSpots(view)
  // Keep high-priority positions clear even if many reports share one receiver.
  for (const id of new Set([0, ...list.slice(0, 20).map((s) => s.id)])) {
    const p = pts[id]
    mask.push({ x: p.x - 15, y: p.y - 15, w: 30, h: 30 })
  }
  for (const { p, r } of ships) mask.push({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r })
  for (const s of list) {
    if (tags.size >= (tight ? 6 : view.lens === 'all' ? 9 : 15)) break
    const p = pts[s.id]
    if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue
    const battle = s.kind === 'battle' && !s.front?.winner
    const bw = tight ? (battle ? 113 : 103) : battle ? 188 : 144,
      bh = tight ? 38 : 47
    if (h - bottom - top < bh || w < bw + 12) continue
    const spread = tight ? 28 : battle ? 62 : 39
    let best: Rect | undefined,
      score = Infinity
    for (let ring = 0; ring < 4; ring++) {
      const x = bw / 2 + spread + ring * (bw * 0.52),
        y = bh / 2 + spread + ring * (bh + gap)
      for (const [dx, dy] of [
        [x, -y * 0.76],
        [-x, -y * 0.76],
        [x, y * 0.76],
        [-x, y * 0.76],
        [0, -y],
        [0, y],
        [x, 0],
        [-x, 0],
        [x * 0.64, -y],
        [-x * 0.64, y],
      ]) {
        const rect = {
          x: Math.round(clamp(p.x + dx - bw / 2, 7, w - bw - 7)),
          y: Math.round(clamp(p.y + dy - bh / 2, top, h - bottom - bh)),
          w: bw,
          h: bh,
        }
        if (taken.some((r) => overlaps(rect, r, gap)) || mask.some((r) => overlaps(rect, r, 2))) continue
        const dist = Math.hypot(rect.x + bw / 2 - p.x, rect.y + bh / 2 - p.y)
        const value = dist + Math.abs(rect.x + bw / 2 - p.x) * 0.1 + ring * 10
        if (value < score) {
          score = value
          best = rect
        }
      }
      if (best) break
    }
    if (best && score < (tight ? 178 : 288)) {
      tags.set(s.key, best)
      taken.push(best)
    }
  }
  return tags
}
export function drawSpots(
  c: CanvasRenderingContext2D,
  view: SituationView,
  pts: Point[],
  tags: Map<string, Rect>,
  nodes: Map<string, HTMLButtonElement>,
) {
  c.save()
  c.setLineDash([])
  for (const s of view.items) {
    const node = nodes.get(s.key),
      tag = tags.get(s.key)
    if (!node) continue
    if (!tag) {
      node.hidden = true
      continue
    }
    const p = pts[s.id]
    const x = clamp(p.x, tag.x + 7, tag.x + tag.w - 7),
      y = clamp(p.y, tag.y + 6, tag.y + tag.h - 6)
    const angle = Math.atan2(y - p.y, x - p.x)
    const startX = p.x + 12 * Math.cos(angle),
      startY = p.y + 12 * Math.sin(angle)
    const color = tint(s)
    c.strokeStyle = color + (s === view.active ? 'ff' : 'ad')
    c.lineWidth = s === view.active ? 1.65 : 1
    c.beginPath()
    c.moveTo(startX, startY)
    c.lineTo(x, y)
    c.stroke()
    c.fillStyle = color
    c.beginPath()
    c.arc(startX, startY, 2, 0, Math.PI * 2)
    c.fill()
    const transform = 'translate(' + tag.x + 'px,' + tag.y + 'px)'
    if (node.style.transform !== transform) {
      node.style.transform = transform
    }
    node.style.width = tag.w + 'px'
    node.style.height = tag.h + 'px'
    node.hidden = false
  }
  c.restore()
}
