import { SpotPin } from '../SituationView'
import {
  drawSpots,
  spotLayout,
  frameSituations,
  drawTerritory,
  overlaps,
  type SituationView,
} from './SituationLayer'
import { drawWar } from './WarLayer'
import { returning as inbound, routeName } from '../navigation'
import { chartPosition, drawHull, drawPulse, hullOf, hulls, type Hull } from './Ships'
import { baseFor } from '../engine/ports'
import { useEffect, useRef } from 'react'
import { Crosshair, Minus, Plus, Scan, LocateFixed } from 'lucide-react'
import { distance, random, spectra, spiral, transit, type Point } from '../engine/galaxy'
import { eligible } from '../engine/relics'
import type { PublicGame } from '../engine/simulation'

type Props = {
  hidden?: boolean
  situation?: SituationView
  inspectWar: (key: string) => void
  planning?: {
    base: number
    war: boolean
    autoPort: boolean
    ids: number[]
    target: number | null
    tracking: boolean
    caption: string
    preview: number | null
    highlight: (id: number | null) => void
  }
  track: (id: number) => void
  system: () => void
  layer: string
  game: PublicGame
  selected: number
  onPick: (id: number | null) => void
  quick: boolean
  quality: number
  focus: number
}
const fit = { x: 8, y: 0, z: 1 }
const limit = (z: number) => Math.min(7, Math.max(0.32, z))
function dust(seed: number, quality: number) {
  const state = { rng: seed }
  const c = document.createElement('canvas')
  const size = (c.width = c.height = 1600 + quality * 600)
  const ctx = c.getContext('2d')!
  const rand = () => random(state)
  const scale = size / 330
  ctx.translate(size / 2, size / 2)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 33000; i++) {
    const p = spiral(rand)
    const x = (p.x + rand() * 12 - 6) * scale,
      y = (p.y + rand() * 11 - 5) * scale
    ctx.fillStyle = rand() > 0.8 ? '#ffd69d' : '#8ecbff'
    const r = rand()
    ctx.globalAlpha = 0.07 + 0.45 * r ** 10
    ctx.fillRect(x, y, 0.48 + r, 0.48 + r)
    if (i % 17 === 0) {
      ctx.globalAlpha = 0.036
      const s = (3 + rand() * 10) * scale
      const g = ctx.createRadialGradient(x, y, 0, x, y, s)
      g.addColorStop(0, '#72abeb')
      g.addColorStop(1, '#14243900')
      ctx.fillStyle = g
      ctx.fillRect(x - s, y - s, s * 2, s * 2)
    }
  }
  return c
}
function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, stroke: string, fill?: string) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  c.strokeStyle = stroke
  c.stroke()
}
function star(c: CanvasRenderingContext2D, p: Point, r: number, color: string) {
  const { x, y } = p
  const g = c.createRadialGradient(x, y, 0, x, y, r * 6)
  g.addColorStop(0, 'white')
  g.addColorStop(0.12, color)
  g.addColorStop(0.26, color + '5a')
  g.addColorStop(0.5, color + '19')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r * 6, y - r * 6, r * 12, r * 12)
  c.fillStyle = color + '77'
  c.fillRect(x - r * 3, y - 0.5, r * 6, 1)
  c.fillRect(x - 0.5, y - r * 3, 1, r * 6)
  circle(c, x, y, r * 0.55, color, 'white')
}

export default function Chart(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null!)
  const origin = useRef<HTMLDivElement>(null)
  const spotNodes = useRef(new Map<string, HTMLButtonElement>())
  const pins = useRef<(HTMLButtonElement | null)[]>([])
  const frameCourse = useRef<() => void>(() => {})
  const latest = useRef(props)
  latest.current = props
  const target = useRef({ ...fit })
  const {
    game: { seed },
    quality,
    focus,
  } = props
  const zoom = (amount: number) => {
    target.current.z = limit(target.current.z * amount)
  }
  useEffect(() => {
    const { game, selected } = latest.current
    if (focus > 0) {
      const { x, y } = game.stars[selected]
      target.current = { x, y, z: 1.55 }
    }
  }, [focus])
  const viewKey = props.situation
    ? ['situations', props.situation.lens, props.situation.active?.key ?? '', props.game.year].join(':')
    : props.planning
      ? [props.planning.base, props.planning.war, ...props.planning.ids].join(',') +
        ':' +
        props.planning.target +
        ':' +
        props.planning.tracking
      : ''
  useEffect(() => {
    if (viewKey) frameCourse.current()
  }, [viewKey])
  useEffect(() => {
    const el = canvas.current,
      ctx = el.getContext('2d')!
    const clouds = dust(seed, quality)
    const camera = { ...target.current }
    let w = 0,
      h = 0,
      scale = 1,
      last = 0,
      frame = 0,
      drag: Point | undefined,
      mouse: Point | undefined,
      moved = false
    const project = (p: Point) => ({
      x: (p.x - camera.x) * scale + w / 2,
      y: (p.y - camera.y) * scale + h / 2,
    })
    const baseScale = () => Math.min(w / 133, h / 101)
    const fingers = new Map<number, Point>()
    frameCourse.current = () => {
      const view = latest.current.situation
      if (view && w && h) {
        target.current = frameSituations(view, latest.current.game, w, h, baseScale())
        return
      }
      const plan = latest.current.planning
      if (!plan || !w || !h) return
      const ids = plan.target === null ? plan.ids : [plan.target]
      const conflict = latest.current.game.war
      const locations = plan.war
        ? [
            ...conflict.raids.flatMap((r) => [r.from, r.to]),
            ...conflict.fronts.flatMap((f) => (ids.includes(f.id) ? f.sorties.map((s) => s.from) : [])),
          ]
        : []
      const sources = plan.tracking
        ? latest.current.game.routes.filter((r) => ids.includes(r.to)).map((r) => r.from)
        : plan.autoPort
          ? ids.map((i) => baseFor(latest.current.game, i))
          : []
      const stars = [plan.base, ...locations, ...sources, ...ids].map((id) => latest.current.game.stars[id])
      const range = (k: 'x' | 'y') => [
        Math.min(...stars.map((s) => s[k])),
        Math.max(...stars.map((s) => s[k])),
      ]
      const [left, right] = range('x'),
        [top, bottom] = range('y')
      const tight = w < 560 || h < 430
      const padTop = plan.war ? (tight ? 73 : 128) : tight ? 57 : 96,
        padBottom = plan.war
          ? plan.target
            ? tight
              ? Math.min(h * 0.38, 126)
              : 189
            : tight
              ? 87
              : 125
          : plan.target && !plan.tracking
            ? 135
            : 76
      const available = Math.max(42, h - padTop - padBottom)
      const z = limit(
        Math.min(
          (w - Math.min(242, w * 0.4)) / Math.max(12, right - left),
          available / Math.max(10, bottom - top),
        ) / baseScale(),
      )
      target.current = {
        x: (left + right) / 2 + (w < 600 ? 17 : 12) / (baseScale() * z),
        y: (top + bottom) / 2 + (padBottom - padTop) / (2 * baseScale() * z),
        z,
      }
    }
    let sketch = false
    let ships: { p: Point; id: number; r: number; label: string; spotKey?: string }[] = []
    let markers: { p: Point; id: number }[] = []
    const shipAt = (p: Point) =>
      ships.filter((s) => distance(s.p, p) < s.r).sort((a, b) => distance(a.p, p) - distance(b.p, p))[0]
    let pinch = 0,
      pinching = false
    let labels: { x: number; y: number; w: number; id: number }[] = []
    const pick = (m: Point) =>
      latest.current.game.stars
        .filter((s) => distance(project(s), m) < 16)
        .sort((a, b) => distance(project(a), m) - distance(project(b), m))[0] ??
      latest.current.game.stars[
        labels.find((l) => m.x >= l.x - 3 && m.x <= l.x + l.w + 3 && m.y >= l.y - 14 && m.y <= l.y + 4)?.id ??
          -1
      ]
    const snap = (p: Point) => {
      const marker = markers.find((m) => distance(m.p, p) < 21)
      return marker ? latest.current.game.stars[marker.id] : pick(p)
    }
    const point = (ev: PointerEvent | MouseEvent) => ({ x: ev.offsetX, y: ev.offsetY })
    const down = (ev: PointerEvent) => {
      el.setPointerCapture(ev.pointerId)
      fingers.set(ev.pointerId, point(ev))
      if (fingers.size > 1) {
        const [a, b] = [...fingers.values()]
        pinch = distance(a, b)
        pinching = true
        sketch = false
        drag = undefined
        moved = true
        mouse = undefined
        return
      }
      drag = point(ev)
      sketch =
        !!latest.current.planning &&
        distance(project(latest.current.game.stars[latest.current.planning?.base ?? 0]), drag) < 21
      moved = false
    }
    const pan = (ev: PointerEvent) => {
      if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, point(ev))
      if (pinching) {
        if (fingers.size === 2) {
          const [a, b] = [...fingers.values()]
          const span = distance(a, b)
          if (pinch > 0 && span > 0) zoomAt(span / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
          pinch = span
        }
        return
      }
      mouse = point(ev)
      if (drag) {
        if (!moved && distance(mouse, drag) < 3) return
        moved = true
        if (sketch) return
        camera.x += (drag.x - mouse.x) / scale
        camera.y += (drag.y - mouse.y) / scale
        camera.x = Math.max(-140, Math.min(150, camera.x))
        camera.y = Math.max(-120, Math.min(120, camera.y))
        target.current = { ...camera }
        drag = mouse
      }
    }
    const up = (ev: PointerEvent) => {
      const s = sketch && moved ? snap(point(ev)) : pick(point(ev))
      fingers.delete(ev.pointerId)
      if (fingers.size === 0) pinching = false
      if (sketch && moved && drag) {
        if (s?.id) latest.current.onPick(s.id)
      } else if (!moved && drag) {
        const ship = shipAt(point(ev))
        if (ship && (!s || distance(project(s), point(ev)) > 15)) {
          if (ship.spotKey) latest.current.inspectWar(ship.spotKey)
          else latest.current.track(ship.id)
        } else latest.current.onPick(s?.id ?? null)
      }
      sketch = false
      mouse = undefined
      drag = undefined
    }
    const leave = () => {
      mouse = undefined
    }
    const cancel = () => {
      fingers.clear()
      sketch = false
      pinching = false
      drag = undefined
      leave()
    }
    const dbl = (ev: MouseEvent) => {
      const s = pick(point(ev))
      if (s) {
        target.current = { x: s.x, y: s.y, z: 3.2 }
        latest.current.onPick(s.id)
        latest.current.system()
      }
    }
    const zoomAt = (factor: number, x: number, y: number) => {
      const t = target.current
      const z = limit(t.z * factor)
      const delta = (1 / t.z - 1 / z) / baseScale()
      t.x += (x - w / 2) * delta
      t.y += (y - h / 2) * delta
      t.z = z
    }
    const wheel = (ev: WheelEvent) => {
      ev.preventDefault()
      zoomAt(Math.exp(-0.0014 * ev.deltaY), ev.offsetX, ev.offsetY)
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, quality === 0 ? 1 : 1.75)
      w = el.clientWidth
      h = el.clientHeight
      el.width = w * ratio
      el.height = h * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      frameCourse.current()
    })
    resize.observe(el)
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw)
      if (latest.current.hidden || !w || !h || time - last < [32, 22, 15][quality]) return
      const k = 1 - Math.exp(-(time - last) / 85)
      last = time
      const { game, selected: activeId, layer, planning, situation } = latest.current
      const selected = situation
        ? (situation.active?.id ?? -1)
        : planning
          ? (planning.target ?? -1)
          : activeId
      for (const key of ['x', 'y', 'z'] as const) camera[key] += (target.current[key] - camera[key]) * k
      scale = baseScale() * camera.z
      const home = project(game.stars[0]),
        size = 330 * scale
      const pts = game.stars.map(project)
      const hover = planning?.preview
        ? game.stars[planning.preview]
        : mouse && (!drag || sketch)
          ? sketch
            ? snap(mouse)
            : pick(mouse)
          : undefined
      el.style.cursor = sketch
        ? 'crosshair'
        : drag
          ? 'grabbing'
          : hover || (mouse && shipAt(mouse))
            ? 'pointer'
            : 'grab'
      ships = []
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(clouds, home.x - size / 2, home.y - size / 2, size, size)
      ctx.font = '11px Consolas, "Microsoft YaHei", sans-serif'
      ctx.setLineDash([2, 7])
      for (let r = 25; r < 180; r += 25) {
        circle(ctx, home.x, home.y, r * scale, '#92caf928')
      }
      ctx.setLineDash([5, 5])
      circle(ctx, home.x, home.y, game.radius * scale, '#70e2ff65', '#1368841a')
      ctx.fillStyle = '#93e2f2cf'
      if (!situation && !planning?.war && game.radius * scale > 68 && (!planning || w > 600))
        ctx.fillText('观测边界  ' + game.radius + ' 光年', home.x + 6, home.y + game.radius * scale - 8)
      const base =
        planning?.autoPort && planning.preview && !planning.tracking
          ? baseFor(game, planning.preview)
          : (planning?.base ?? 0)
      const port = pts[base]
      if (situation) drawTerritory(ctx, game, pts, situation, time)
      if (hover?.id && !situation) {
        ctx.beginPath()
        ctx.moveTo(port.x, port.y)
        ctx.lineTo(pts[hover.id].x, pts[hover.id].y)
        ctx.strokeStyle = '#b0e7ff8a'
        ctx.stroke()
      }
      if (planning) {
        if (origin.current)
          origin.current.style.transform =
            'translate(' + Math.round(port.x) + 'px,' + Math.round(port.y) + 'px) translate(-50%,-50%)'
        const routeTarget =
          sketch && moved && mouse
            ? hover?.id
              ? pts[hover.id]
              : mouse
            : planning.preview && !planning.tracking
              ? pts[planning.preview]
              : selected > 0 && !planning.tracking
                ? pts[selected]
                : null
        if (routeTarget) {
          ctx.save()
          ctx.beginPath()
          ctx.moveTo(port.x, port.y)
          ctx.lineTo(routeTarget.x, routeTarget.y)
          ctx.strokeStyle = '#4af5d8'
          ctx.shadowColor = '#2abfdb'
          ctx.shadowBlur = 10
          ctx.lineWidth = 2
          ctx.setLineDash([9, 6])
          ctx.lineDashOffset = -time / 48
          ctx.stroke()
          ctx.setLineDash([])
          const t = (time % 2200) / 2200
          circle(
            ctx,
            port.x + t * (routeTarget.x - port.x),
            port.y + t * (routeTarget.y - port.y),
            3.5,
            '#8bffe2',
            'white',
          )
          ctx.restore()
        }
      }
      const markersOnRoute: {
        at: Point
        type: Hull | undefined
        size: number
        col: string
        angle: number
      }[] = []
      for (const route of game.routes) {
        const p = pts[route.to],
          source = pts[route.from],
          type = hullOf(route)
        const returning = inbound(route)
        const t = (game.year - route.sent) / (route.due - route.sent)
        const start = returning ? p : source,
          dest = returning ? source : p
        const col = type ? hulls[type][1] : returning ? '#91ebba' : '#ffd391'
        const exact = { x: start.x + t * (dest.x - start.x), y: start.y + t * (dest.y - start.y) }
        const leg = distance(start, dest)
        const selectedFlight = planning?.tracking && planning.target === route.to
        const size = type
          ? Math.min(w < 550 ? 36 : selectedFlight ? 57 : 49, Math.max(w < 550 ? 24 : 29, leg * 0.32))
          : 19
        let at = exact
        if (type) {
          let slot = 0
          do {
            at = chartPosition(start, dest, t, size, slot++)
          } while (
            slot <= markersOnRoute.length * 2 + 1 &&
            markersOnRoute.some((m) => distance(m.at, at) < (size + m.size) * 0.4)
          )
        }
        const angle = Math.atan2(dest.y - start.y, dest.x - start.x)
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(start.x, start.y)
        ctx.lineTo(dest.x, dest.y)
        ctx.strokeStyle = col + 'a5'
        ctx.lineDashOffset = -(time / 55) % 10
        ctx.stroke()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.moveTo(start.x, start.y)
        ctx.lineTo(exact.x, exact.y)
        ctx.strokeStyle = col
        ctx.lineWidth = 1.6
        ctx.stroke()
        if (type || t > 0) {
          if (type && distance(at, exact) > size * 0.45) {
            // A thin leader connects a displaced icon to its accurate position.
            ctx.lineWidth = 0.9
            ctx.strokeStyle = col + 'a0'
            ctx.beginPath()
            ctx.moveTo(exact.x, exact.y)
            ctx.lineTo(at.x, at.y)
            ctx.stroke()
            if (t > 0) circle(ctx, exact.x, exact.y, 2, col, col)
          }
          ships.push({
            p: at,
            id: route.to,
            r: Math.max(13, size * 0.51),
            label:
              routeName(route) +
              ' · ' +
              game.stars[route.to].name +
              '  ' +
              route.due +
              ' 年' +
              (returning ? '回传' : '抵达'),
          })
          markersOnRoute.push({ at, type, size, col, angle })
        }
        if (!type) {
          if (t > 0) circle(ctx, start.x, start.y, (game.year - route.sent) * scale, col + '5c')
          const phase = (time % 2300) / 2300
          ctx.globalAlpha = 1 - phase
          circle(ctx, start.x, start.y, 15 + phase * 48, col)
        }
        ctx.restore()
      }
      ctx.setLineDash([])
      for (const { at, type, size, col, angle } of markersOnRoute) {
        if (at.x < -size * 2 || at.x > w + size * 2 || at.y < -size * 2 || at.y > h + size * 2) continue
        ctx.save()
        ctx.translate(at.x, at.y)
        ctx.rotate(angle)
        if (type) drawHull(ctx, type, size, col, time)
        else drawPulse(ctx, col)
        ctx.restore()
      }
      const military = !!planning?.war || layer === '军事'
      if (military || (situation ? ['all', 'war'].includes(situation.lens) : !planning?.target)) {
        const units = drawWar(ctx, game, pts, time, w, !!planning?.war, selected, !military && !situation)
        if (situation || military) ships.push(...units)
      }
      const tags = situation ? spotLayout(situation, pts, w, h, ships) : null
      const occupied = tags ? [...tags.values()] : []
      labels = []
      const candidates = [...game.stars].sort(
        (a, b) =>
          Number(b.id === selected) - Number(a.id === selected) ||
          Number(game.world.colonies.includes(b.id)) - Number(game.world.colonies.includes(a.id)) ||
          Number(!!b.report) - Number(!!a.report) ||
          a.id - b.id,
      )
      for (const s of candidates) {
        const { x, y } = pts[s.id]
        if (x < 0 || x > w || y < 0 || y > h) continue
        const chosen = s.id === selected,
          marked = s.id === hover?.id,
          owned = game.world.colonies.includes(s.id),
          signal = !owned && s.id > 0 && s.report?.tech
        const color = owned ? '#7bf7cb' : signal ? '#ffbd6b' : '#8feafa'
        if (owned) {
          ctx.save()
          ctx.strokeStyle = color
          ctx.lineWidth = 1.7
          ctx.beginPath()
          for (let j = 0; j <= 6; j++)
            ctx.lineTo(x + 14 * Math.sin((j * Math.PI) / 3), y - 14 * Math.cos((j * Math.PI) / 3))
          ctx.stroke()
          ctx.restore()
        }
        if (signal || s.id === 0) {
          const t = (time % 2800) / 2800
          ctx.globalAlpha = 1 - t
          circle(ctx, x, y, 14 + 24 * t, color)
          ctx.globalAlpha = 1
          circle(ctx, x, y, 12, color + 'aa')
        }
        if (chosen || marked) {
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(time * 0.00022)
          ctx.strokeStyle = color
          ctx.lineWidth = 1.5
          for (let j = 0; j < 4; j++) {
            ctx.rotate(Math.PI / 2)
            ctx.beginPath()
            ctx.arc(0, 0, 19, 0.38, 1.17)
            ctx.stroke()
            ctx.fillStyle = color
            ctx.fillRect(-1, 20, 2, 5)
          }
          ctx.restore()
        }
        const r = (s.id === 0 ? 6 : signal ? 5 : s.type === 3 ? 3.8 : 2.9) * Math.min(1.55, camera.z ** 0.45)
        star(ctx, pts[s.id], r * (1 + 0.08 * Math.sin(time * 0.001 + s.id)), spectra[s.type][1])
        if (planning && w < 600 && s.id && !owned && !chosen && !marked && !planning.ids.includes(s.id))
          continue
        if (
          !chosen &&
          !s.report &&
          !planning?.ids.includes(s.id) &&
          (scale < 3.5 || s.id > Math.min(100, 16 * camera.z ** 2))
        )
          continue
        const baseName =
          s.name +
          (game.world.blockades[s.id]
            ? game.world.colonies.includes(s.id)
              ? ' · 封港'
              : game.world.mines.includes(s.id)
                ? ' · 停产'
                : ' · 封锁'
            : game.world.colonies.includes(s.id)
              ? ' · ' + (game.world.settlements[s.id]?.name ?? '殖民地')
              : game.world.mines.includes(s.id)
                ? ' · 矿场'
                : '')
        const label =
          planning && w < 600
            ? (game.world.settlements[s.id]?.name ?? s.name)
            : baseName +
              (layer === '资源'
                ? s.report?.richness
                  ? ' · ' +
                    s.report.richness +
                    '%' +
                    (eligible(game.world, s.id, distance(s, game.stars[0]), s.report.richness) ? ' ◇' : '')
                  : ''
                : layer === '军事'
                  ? s.report?.tech
                    ? ' · 科技 ' + s.report.tech
                    : ''
                  : layer === '外交'
                    ? game.world.allies.includes(s.id)
                      ? ' · 盟友'
                      : game.contacts.includes(s.id)
                        ? ' · 接触'
                        : signal
                          ? ' · 协议未知'
                          : ''
                    : s.id === 0
                      ? game.world.nomad
                        ? ' · 遗址'
                        : ' · 母星'
                      : signal
                        ? ' · 信号源'
                        : '')
        ctx.font = (chosen || owned || signal || !s.id ? 'bold 13' : '12') + 'px "Microsoft YaHei",sans-serif'
        const width = ctx.measureText(label).width
        const battle = planning?.war && planning.ids.includes(s.id)
        const l = {
          x: x - width / 2,
          y: y + (battle ? (w < 570 ? 31 : chosen ? 58 : 49) : chosen ? 39 : signal || !s.id ? 31 : 22),
          w: width,
        }
        if (labels.some((b) => l.x < b.x + b.w + 9 && l.x + l.w > b.x - 9 && Math.abs(l.y - b.y) < 19))
          continue
        if (
          ships.some(
            ({ p, r }) => p.x + r > l.x && p.x - r < l.x + width && Math.abs(p.y - l.y + 5) < r * 0.85 + 7,
          )
        ) {
          if (!chosen && !owned && s.id) continue
          l.y = y - 26
        }
        if (
          situation &&
          (situation.items.some((item) => item.id === s.id && tags?.has(item.key)) ||
            occupied.some((box) => overlaps(box, { x: l.x, y: l.y - 13, w: width, h: 16 }, 3)) ||
            (w < 600 && s.id && !chosen && !owned && !marked && !s.report) ||
            l.y < (w < 600 ? 52 : 77))
        )
          continue
        labels.push({ ...l, id: s.id })
        ctx.fillStyle = battle
          ? '#fff5cf'
          : chosen || owned || signal || !s.id
            ? color
            : s.report
              ? '#c2dcf2'
              : '#8199b2'
        ctx.shadowBlur = 4
        ctx.shadowColor = '#000'
        ctx.fillText(label, l.x, l.y)
        ctx.shadowBlur = 0
      }
      if (planning) {
        const spots: Point[] = []
        markers = []
        const tight = w < 600 || h < 400
        const radius = tight ? 13 : 17
        const pad = tight ? 55 : 84
        const reserved = planning.target && !planning.tracking ? 95 : 48
        const badges = planning.target ? [planning.target] : planning.ids
        for (const [i, id] of badges.entries()) {
          const p = pts[id],
            node = pins.current[i]
          if (!node) continue
          const visible = p.x > 0 && p.y > 0 && p.x < w && p.y < h
          node.hidden = !visible
          if (!visible) continue
          const spread = planning.war ? (tight ? 35 : 53) : tight ? 29 : 43
          const opts = [-1, 1].flatMap((s) =>
            [1, -1].map((f) => ({ x: p.x + f * spread, y: p.y + s * spread })),
          )
          const clamp = (p: Point) => ({
            x: Math.max(radius + 4, Math.min(w - radius - (tight ? 45 : 78), p.x)),
            y: Math.max(pad, Math.min(h - reserved, p.y)),
          })
          const penalty = (v: Point) =>
            [...spots, port, ...badges.map((j) => pts[j])].reduce(
              (sum, o) => sum + Math.max(0, 2 * radius + 10 - distance(v, o)),
              0,
            )
          const pos = opts.map(clamp).sort((a, b) => penalty(a) - penalty(b))[0]
          spots.push(pos)
          markers.push({ p: pos, id })
          node.style.transform =
            'translate(' + Math.round(pos.x) + 'px,' + Math.round(pos.y) + 'px) translate(-50%,-50%)'
          ctx.save()
          ctx.strokeStyle = '#67f3d6a3'
          ctx.lineWidth = 1.25
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(pos.x, pos.y)
          ctx.stroke()
          circle(ctx, p.x, p.y, 12, '#6ff7db')
          ctx.globalAlpha = 0.9 - (time % 1700) / 2000
          circle(ctx, p.x, p.y, 12 + (time % 1700) / 125, '#65ffd8')
          ctx.restore()
        }
      }
      if (situation && tags) drawSpots(ctx, situation, pts, tags, spotNodes.current)
      const hit = mouse && !drag ? shipAt(mouse) : undefined
      if (
        (hover || hit) &&
        mouse &&
        !planning?.preview &&
        !(latest.current.quick && hover?.id === selected)
      ) {
        const d = hover ? distance(hover, game.stars[base]) : 0
        const label =
          hit && (!hover || distance(pts[hover.id], mouse) > 15)
            ? hit.label
            : !hover
              ? ''
              : hover.name +
                '  ·  ' +
                d.toFixed(1) +
                ' 光年' +
                (game.world.colonies.includes(hover.id)
                  ? ' · ' + (game.world.settlements[hover.id]?.name ?? '人类殖民地')
                  : d && w > 550
                    ? '   /   探测器 ' + transit(d, game.speed) + ' 年抵达'
                    : '')
        ctx.font = '13px "Microsoft YaHei", sans-serif'
        const width = ctx.measureText(label).width + 26
        const x = Math.min(w - width - 4, mouse.x + 18),
          y = Math.max(2, mouse.y - 45)
        ctx.fillStyle = '#061424f7'
        ctx.strokeStyle = '#37617e'
        ctx.fillRect(x, y, width, 34)
        ctx.strokeRect(x, y, width, 34)
        ctx.fillStyle = 'white'
        ctx.fillText(label, x + 13, y + 22)
      }
      const units = scale < 4 ? 25 : scale < 10 ? 10 : 5
      ctx.fillStyle = '#a1bccf'
      ctx.font = '11px "Microsoft YaHei", sans-serif'
      ctx.fillText(units + ' 光年', 24, h - 32)
      ctx.fillRect(24, h - 22, units * scale, 1)
      for (let i = 0; i <= 4; i++) ctx.fillRect(24 + (i * units * scale) / 4, h - 26, 1, 5)
    }
    frame = requestAnimationFrame(draw)
    el.onpointerdown = down
    el.onpointermove = pan
    el.onpointerup = up
    el.onpointerleave = leave
    el.onpointercancel = cancel
    el.ondblclick = dbl
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      el.onpointerdown =
        el.onpointermove =
        el.onpointerup =
        el.onpointerleave =
        el.onpointercancel =
        el.ondblclick =
          null
      el.removeEventListener('wheel', wheel)
    }
  }, [seed, quality])
  return (
    <div className="chart" inert={props.hidden} aria-hidden={props.hidden}>
      <canvas aria-label="星图" ref={canvas} />
      {props.situation && (
        <div className="spot-pins">
          {props.situation.items.map((s) => (
            <SpotPin
              key={s.key}
              s={s}
              g={props.game}
              active={props.situation?.active === s}
              bind={(el) => {
                if (el) spotNodes.current.set(s.key, el)
                else spotNodes.current.delete(s.key)
              }}
              choose={() => props.situation?.choose(s.key)}
            />
          ))}
        </div>
      )}
      {props.planning && (
        <div className="map-pins">
          <div className="home-handle" ref={origin} />
          {(props.planning.target ? [props.planning.target] : props.planning.ids).map((id, i) => (
            <button
              className={'map-pin' + (props.planning?.target ? ' chosen' : '')}
              ref={(node) => {
                pins.current[i] = node
              }}
              aria-label={'定位' + props.game.stars[id].name}
              onMouseEnter={() => {
                if (!props.planning?.target) props.planning?.highlight(id)
              }}
              onMouseLeave={() => props.planning?.highlight(null)}
              onFocus={() => {
                if (!props.planning?.target) props.planning?.highlight(id)
              }}
              onBlur={() => props.planning?.highlight(null)}
              data-highlight={props.planning?.preview === id}
              key={id}
              onClick={() => (props.planning?.target ? frameCourse.current() : props.onPick(id))}
            >
              {props.planning?.target ? <LocateFixed /> : i + 1}
            </button>
          ))}
        </div>
      )}
      <div className="chart-title">
        <b>{props.situation ? '星区态势' : (props.planning?.caption ?? '本地星区')}</b>
        <small>星图编号　{seed}</small>
      </div>
      <div className="maptools">
        {props.situation && (
          <button title="定位当前态势" onClick={() => frameCourse.current()}>
            <LocateFixed />
          </button>
        )}
        {props.planning && (
          <button title="重看航线" onClick={() => frameCourse.current()}>
            <LocateFixed />
          </button>
        )}
        <button
          title="返回母星"
          onClick={() => {
            if (!props.situation) props.onPick(0)
            target.current = { x: 0, y: 0, z: 1 }
          }}
        >
          <Crosshair />
        </button>
        <button
          title="星区全景"
          onClick={() => {
            target.current = { ...fit, z: 0.48 }
          }}
        >
          <Scan />
        </button>
        <button title="放大" onClick={() => zoom(1.35)}>
          <Plus />
        </button>
        <button title="缩小" onClick={() => zoom(1 / 1.35)}>
          <Minus />
        </button>
      </div>
    </div>
  )
}
