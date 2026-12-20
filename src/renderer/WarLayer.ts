import type { PublicGame } from '../engine/simulation'
import { distance, transit, type Point } from '../engine/galaxy'
import { battleKey, strikeKey } from '../situation'

import { drawHull, drawPulse, type Hull } from './Ships'
const palette = { blue: '#56dcff', red: '#ff705b', neutral: '#fcdb8b' }
export function drawWar(
  c: CanvasRenderingContext2D,
  g: PublicGame,
  pts: Point[],
  time: number,
  width: number,
  detail: boolean,
  focus: number,
  quiet = false,
) {
  const units: { p: Point; id: number; r: number; label: string; spotKey: string }[] = []
  c.save()
  const t = time / 1000,
    compact = width < 570
  const lane = (
    from: number,
    to: number,
    sent: number,
    due: number,
    color: string,
    type: Hull,
    spotKey: string,
    label: string,
  ) => {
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
    const dx = d >= size + 24 ? Math.min(d - size / 2 - 12, Math.max(size / 2 + 12, x)) : x
    const dy = d >= size + 24 ? 0 : -23
    const cos = (b.x - a.x) / (d || 1),
      sin = (b.y - a.y) / (d || 1)
    units.push({
      p: { x: a.x + dx * cos - dy * sin, y: a.y + dx * sin + dy * cos },
      id: to,
      r: size * 0.55,
      spotKey,
      label: label + ' · ' + g.stars[to].name + ' ' + due + ' 年抵达',
    })
    c.translate(dx, dy)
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
          battleKey(f),
          s.side === 'neutral' ? '观测舰' : '增援舰队',
        )
    const { x, y } = pts[f.id]
    c.save()
    c.translate(x, y)
    if (!f.winner && g.year >= f.clash) {
      // No combat outcome or continuing crossfire while the report travels.
      const receiver = pts[f.relay]
      const dx = receiver.x - x,
        dy = receiver.y - y
      c.rotate(Math.atan2(dy, dx))
      c.setLineDash([3, 6])
      c.strokeStyle = '#f8d992ac'
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(Math.hypot(dx, dy), 0)
      c.stroke()
      c.setLineDash([])
      c.beginPath()
      c.arc(0, 0, 17, 0, 2 * Math.PI)
      c.stroke()
      c.translate((Math.hypot(dx, dy) * (g.year - f.clash)) / (f.news - f.clash), 0)
      drawPulse(c, '#ffce80')
      c.restore()
      continue
    }
    const scale = quiet
      ? 0.43
      : detail
        ? (compact ? 0.6 : 1) * (focus === f.id ? 1.28 : 1)
        : compact
          ? 0.48
          : 0.77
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
    if (!f.winner && !quiet) {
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
  for (const r of g.war.raids)
    lane(
      r.from,
      r.to,
      r.sent,
      r.due,
      r.guarded ? '#8affcf' : '#ff6152',
      'attack',
      'raid-' + r.id,
      r.guarded ? '已护航' : '袭击舰队',
    )
  for (const wave of g.world.warnings) {
    const to = wave.target ?? 0
    const duration = transit(distance(g.stars[wave.from], g.stars[to]), 0.56)
    lane(
      wave.from,
      to,
      wave.due - duration,
      wave.due,
      wave.plan ? '#ffb465' : '#ff5363',
      'attack',
      strikeKey(wave.from, to, wave.due),
      '来袭舰队',
    )
  }
  c.restore()
  return units
}
