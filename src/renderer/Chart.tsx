import { useEffect, useRef } from 'react'
import { Crosshair, Minus, Plus, Scan } from 'lucide-react'
import { distance, random, spectra, spiral, transit, type Point } from '../engine/galaxy'
import { eligible } from '../engine/relics'
import type { PublicGame } from '../engine/simulation'

type Props = {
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
const limit = (z: number) => Math.min(5, Math.max(0.46, z))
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
    const point = (ev: PointerEvent | MouseEvent) => ({ x: ev.offsetX, y: ev.offsetY })
    const down = (ev: PointerEvent) => {
      el.setPointerCapture(ev.pointerId)
      fingers.set(ev.pointerId, point(ev))
      if (fingers.size > 1) {
        const [a, b] = [...fingers.values()]
        pinch = distance(a, b)
        pinching = true
        drag = undefined
        moved = true
        mouse = undefined
        return
      }
      drag = point(ev)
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
        camera.x += (drag.x - mouse.x) / scale
        camera.y += (drag.y - mouse.y) / scale
        camera.x = Math.max(-140, Math.min(150, camera.x))
        camera.y = Math.max(-120, Math.min(120, camera.y))
        target.current = { ...camera }
        drag = mouse
      }
    }
    const up = (ev: PointerEvent) => {
      const s = pick(point(ev))
      fingers.delete(ev.pointerId)
      if (fingers.size === 0) pinching = false
      if (!moved && drag) latest.current.onPick(s?.id ?? null)
      mouse = undefined
      drag = undefined
    }
    const leave = () => {
      mouse = undefined
    }
    const cancel = () => {
      fingers.clear()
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
    })
    resize.observe(el)
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw)
      if (!w || !h || time - last < [32, 22, 15][quality]) return
      const k = 1 - Math.exp(-(time - last) / 85)
      last = time
      const { game, selected, layer } = latest.current
      for (const key of ['x', 'y', 'z'] as const) camera[key] += (target.current[key] - camera[key]) * k
      scale = baseScale() * camera.z
      const home = project(game.stars[0]),
        size = 330 * scale
      const pts = game.stars.map(project)
      const hover = mouse && !drag ? pick(mouse) : undefined
      el.style.cursor = drag ? 'grabbing' : hover ? 'pointer' : 'grab'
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
      if (game.radius * scale > 68)
        ctx.fillText('观测边界  ' + game.radius + ' 光年', home.x + 6, home.y + game.radius * scale - 8)
      if (hover?.id) {
        ctx.beginPath()
        ctx.moveTo(home.x, home.y)
        ctx.lineTo(pts[hover.id].x, pts[hover.id].y)
        ctx.strokeStyle = '#b0e7ff8a'
        ctx.stroke()
      }
      for (const route of game.routes) {
        const p = pts[route.to],
          probe = !['signal', 'trade', 'ally', 'scan'].includes(route.kind)
        const returning = route.kind === 'scan'
        const t = (game.year - route.sent) / (route.due - route.sent)
        const start = returning ? p : home,
          dest = returning ? home : p
        const col = returning
          ? '#91ebba'
          : route.kind === 'attack'
            ? '#ff8478'
            : probe
              ? '#87edff'
              : '#ffd391'
        ctx.beginPath()
        ctx.moveTo(home.x, home.y)
        ctx.lineTo(p.x, p.y)
        ctx.strokeStyle = col + 'a5'
        ctx.lineDashOffset = -(time / 55) % 10
        ctx.stroke()
        ctx.lineDashOffset = 0
        ctx.save()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.moveTo(start.x, start.y)
        ctx.lineTo(start.x + t * (dest.x - start.x), start.y + t * (dest.y - start.y))
        ctx.strokeStyle = col
        ctx.lineWidth = 1.6
        ctx.stroke()
        if (t > 0) {
          ctx.translate(start.x + t * (dest.x - start.x), start.y + t * (dest.y - start.y))
          ctx.rotate(Math.atan2(dest.y - start.y, dest.x - start.x))
          ctx.fillStyle = col
          ctx.beginPath()
          ctx.moveTo(9, 0)
          ctx.lineTo(-5, 5)
          ctx.lineTo(-2, 0)
          ctx.lineTo(-5, -5)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
        if (!probe) {
          if (game.year > route.sent)
            circle(ctx, start.x, start.y, (game.year - route.sent) * scale, col + '5c')
          const phase = (time % 2300) / 2300
          ctx.globalAlpha = 1 - phase
          circle(ctx, start.x, start.y, 15 + phase * 48, col)
          ctx.globalAlpha = 1
        }
        circle(ctx, start.x + t * (dest.x - start.x), start.y + t * (dest.y - start.y), 3, col, 'white')
      }
      ctx.setLineDash([])
      labels = []
      const candidates = [...game.stars].sort(
        (a, b) =>
          Number(b.id === selected) - Number(a.id === selected) ||
          Number(!!b.report) - Number(!!a.report) ||
          a.id - b.id,
      )
      for (const s of candidates) {
        const { x, y } = pts[s.id]
        if (x < 0 || x > w || y < 0 || y > h) continue
        const chosen = s.id === selected,
          marked = s.id === hover?.id,
          signal = s.id > 0 && s.report?.tech
        const color = signal ? '#ffbd6b' : '#8feafa'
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
        if (!chosen && !s.report && (scale < 3.5 || s.id > Math.min(100, 16 * camera.z ** 2))) continue
        const baseName =
          s.name +
          (game.world.colonies.includes(s.id)
            ? ' · 殖民地'
            : game.world.mines.includes(s.id)
              ? ' · 矿场'
              : '')
        const label =
          baseName +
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
        ctx.font = (chosen || signal || !s.id ? 'bold 13' : '12') + 'px "Microsoft YaHei",sans-serif'
        const width = ctx.measureText(label).width
        const l = { x: x - width / 2, y: y + (chosen ? 39 : signal || !s.id ? 31 : 22), w: width }
        if (labels.some((b) => l.x < b.x + b.w + 9 && l.x + l.w > b.x - 9 && Math.abs(l.y - b.y) < 19))
          continue
        labels.push({ ...l, id: s.id })
        ctx.fillStyle = chosen || signal || !s.id ? color : s.report ? '#c2dcf2' : '#8199b2'
        ctx.shadowBlur = 4
        ctx.shadowColor = '#000'
        ctx.fillText(label, l.x, l.y)
        ctx.shadowBlur = 0
      }
      if (hover && mouse && !(latest.current.quick && hover.id === selected)) {
        const d = distance(hover, game.stars[0])
        const label =
          hover.name +
          '  ·  ' +
          d.toFixed(1) +
          ' 光年' +
          (d && w > 550 ? '   /   探测器 ' + transit(d, game.speed) + ' 年抵达' : '')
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
      if (latest.current.quick) {
        const dock = el.parentElement?.parentElement?.querySelector<HTMLElement>('.quick')
        if (dock) {
          const p = pts[selected]
          const width = dock.offsetWidth,
            height = dock.offsetHeight
          const x = p.x + width + 72 < w ? p.x + 66 : p.x - width - 66
          const y = w < 560 ? (p.y < h * 0.55 ? h - height - 70 : 92) : p.y - height / 2
          dock.style.left = Math.max(8, Math.min(w - width - 8, w < 560 ? (w - width) / 2 : x)) + 'px'
          dock.style.top = Math.max(10, Math.min(h - height - 70, y)) + 'px'
        }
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
    <div className="chart">
      <canvas aria-label="星图" ref={canvas} />
      <div className="chart-title">
        <b>本地星区</b>
        <small>星图编号　{seed}</small>
      </div>
      <div className="maptools">
        <button
          title="返回母星"
          onClick={() => {
            props.onPick(0)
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
