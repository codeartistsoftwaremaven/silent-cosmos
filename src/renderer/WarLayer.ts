import type { PublicGame } from '../engine/simulation'
import type { Point } from '../engine/galaxy'

import { drawHull, type Hull } from './Ships'
const palette = { blue: '#56dcff', red: '#ff705b', neutral: '#fcdb8b' }
export function drawWar(
  c: CanvasRenderingContext2D,
  g: PublicGame,
  pts: Point[],
  time: number,
  width: number,
  detail: boolean,
  focus: number,
) {
  c.save()
  const t = time / 1000,
    compact = width < 570
  const lane = (from: number, to: number, sent: number, due: number, color: string, type: Hull) => {
    const a = pts[from],
      b = pts[to]
    const p = Math.min(1, (g.year - sent) / (due - sent))
    c.save()
    c.translate(a.x, a.y)
    c.rotate(Math.atan2(b.y - a.y, b.x - a.x))
    const d = Math.hypot(a.x - b.x, a.y - b.y)
    c.strokeStyle = color
    c.setLineDash([6, 5])
    c.lineDashOffset = -t * 18
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(d, 0)
    c.stroke()
    c.setLineDash([])
    const x = Math.max(0, p * d)
    const size = Math.min(compact ? 29 : 40, Math.max(21, d * 0.32))
    c.translate(
      d >= size + 24 ? Math.min(d - size / 2 - 12, Math.max(size / 2 + 12, x)) : x,
      d >= size + 24 ? 0 : -23,
    )
    drawHull(c, type, size, color, time)
    c.restore()
  }
  for (const f of g.war.fronts) {
    if (focus > 0 && detail && focus !== f.id) continue
    for (const s of f.sorties)
      if (g.year < s.due)
        lane(
          s.from,
          f.id,
          s.sent,
          s.due,
          palette[s.side],
          s.side === 'neutral' ? 'probe' : s.fleet?.heavy === 0 ? 'light' : 'attack',
        )
    const { x, y } = pts[f.id]
    c.save()
    c.translate(x, y)
    const scale = detail ? (compact ? 0.6 : 1) * (focus === f.id ? 1.28 : 1) : 0.55
    c.scale(scale, scale)
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, 80)
    glow.addColorStop(0, (f.winner ? palette[f.winner] : '#ffa348') + '61')
    glow.addColorStop(1, '#ff452500')
    c.fillStyle = glow
    c.fillRect(-80, -80, 160, 160)
    c.rotate(-0.32 + 0.16 * Math.sin(f.id))
    for (const side of ['blue', 'red'] as const) {
      if (f.winner && side !== f.winner) continue
      const color = palette[side]
      c.save()
      if (side === 'red') c.rotate(Math.PI)
      c.shadowBlur = 4
      c.shadowColor = color
      c.beginPath()
      c.lineWidth = 2
      c.strokeStyle = color
      c.arc(0, 0, 27, Math.PI * 0.55, f.winner ? Math.PI * 2.55 : Math.PI * 1.45)
      c.stroke()
      if (!f.winner) {
        const phase = (t * 0.52 + (side === 'red' ? 0.5 : 0) + f.id * 0.1) % 1
        const pos = 40 + (1 - phase) * 28
        for (let i = 0; i < (f[side] >= 11 ? 5 : 3); i++) {
          const row = Math.ceil(i / 2)
          const dx = -pos - row * 13,
            dy = (i % 2 ? 1 : -1) * row * 10
          c.fillStyle = color + '55'
          c.fillRect(dx - 21, dy - 0.65, 18, 1.3)
          c.save()
          c.translate(dx, dy)
          c.shadowBlur = 0
          drawHull(c, row ? 'light' : 'attack', row ? 14 : 21, color, time)
          c.restore()
        }
        c.globalAlpha = Math.sin(phase * Math.PI)
        c.fillStyle = color
        c.fillRect(-pos + phase * pos, 0, 16, 1.8)
      }
      c.restore()
    }
    if (!f.winner && detail) {
      for (let i = 0; i < 16; i++) {
        const flicker = (t * 0.7 + i * 0.137) % 1
        c.rotate(2.4)
        c.globalAlpha = 1 - flicker
        c.fillStyle = '#ffd58f'
        c.fillRect(7 + flicker * 37, 0, 1 + flicker * 3, 1.3)
      }
    }
    c.restore()
  }
  for (const r of g.war.raids) lane(r.from, r.to, r.sent, r.due, r.guarded ? '#8affcf' : '#ff6152', 'attack')
  c.restore()
}
