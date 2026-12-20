import type { Route } from '../navigation'
import type { Point } from '../engine/galaxy'

export const hulls = {
  probe: ['探测器', '#6de7ff'],
  scout: ['隐匿侦察舰', '#b69bff'],
  mine: ['采矿船', '#ffbd58'],
  colony: ['殖民舰', '#69f6c3'],
  attack: ['战列舰', '#ff7764'],
  settle: ['文明方舟', '#c3ffca'],
  light: ['轻舰', '#62ddff'],
}
export type Hull = keyof typeof hulls
export function hullOf(route: Route): Hull | undefined {
  const key = route.kind
  if (
    key === 'probe' ||
    key === 'scout' ||
    key === 'mine' ||
    key === 'colony' ||
    key === 'attack' ||
    key === 'settle'
  )
    return key
}

// Draw each hull once at high resolution. Nose points along the positive X axis.
const sprites = new Map<string, HTMLCanvasElement>()
function shipImage(type: Hull, color: string) {
  const key = type + color
  const old = sprites.get(key)
  if (old) return old
  const image = document.createElement('canvas')
  image.width = 320
  image.height = 240
  const c = image.getContext('2d')!
  c.translate(160, 120)
  c.scale(3, 3)
  c.lineJoin = 'round'
  const steel = c.createLinearGradient(0, -16, 0, 14)
  ;['#83aec6', '#e1f7ff', '#99b7cd', '#526c85', '#2b3c58'].forEach((s, i) => steel.addColorStop(i / 4, s))
  const white = '#effcff',
    navy = '#102034',
    slate = '#3a526e',
    dark = '#06111c'
  const path = (d: string, fill: string | CanvasGradient = steel, outline = dark, width = 1.7) => {
    const p = new Path2D(d)
    c.fillStyle = fill
    c.fill(p)
    if (width) {
      c.strokeStyle = outline
      c.lineWidth = width
      c.stroke(p)
    }
  }
  const box = (x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  const symmetric = (draw: () => void) => {
    draw()
    c.save()
    c.scale(1, -1)
    draw()
    c.restore()
  }
  const pod = (x: number, y: number, len: number, r: number, fill: string | CanvasGradient = steel) => {
    c.beginPath()
    c.roundRect(x, y - r, len, r * 2, r)
    c.fillStyle = fill
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = dark
    c.stroke()
  }
  const engine = (x: number, y: number, r: number) => {
    box(x - 2, y - r - 1, 10, 2 * r + 2, navy)
    box(x - 3, y - r, 5, 2 * r, color)
    box(x - 3, y - r * 0.6, 2, 1.2 * r, white)
    box(x + 5, y - r + 1, 2, 2 * r - 2, '#7296ad')
  }
  if (type === 'mine') {
    // Boxy freighter with externally braced ore bins and a pair of articulated claws.
    path('M-33 -12H7L22 -6V6L7 12H-33Z')
    symmetric(() => {
      path('M-31 -8V-18L-25 -23H6L12 -18V-7H-31Z', slate)
      for (let x = -27; x < 5; x += 11) {
        box(x, -21, 9, 12, color)
        box(x, -21, 9, 3, '#ffe4a9')
        box(x, -12, 9, 3, '#ad6433')
      }
      path('M2 -10L9 -17L29 -17L39 -10L36 -7L26 -11L16 -11L11 -5Z', color)
      path('M28 -18L39 -11L40 -6L34 -9L25 -15Z', steel)
      pod(6, -12, 10, 5)
      engine(-33, -11, 4)
    })
    path('M-24 -6H16L26 -4L30 0L26 4L16 6H-24Z', steel)
    box(-20, -4, 19, 8, navy)
    box(-17, -2, 12, 4, color)
    path('M11 -5H20L24 0L20 5H11Z', '#68e8ff')
  } else if (type === 'attack') {
    // Armored spine, two broadside batteries, twin forward cannons.
    symmetric(() => {
      path('M-34 -5L-39 -20L-17 -21L17 -12L24 -7H29L35 0H-34Z', steel)
      path('M-28 -18L-14 -27L-5 -16L7 -10H-24Z', slate)
      path('M-25 -18L-14 -22L-3 -13L-20 -14Z', color)
      path('M-32 -12L-23 -16L16 -10L8 -4H-32Z', steel)
      box(5, -11, 32, 5, navy)
      box(12, -11, 25, 2, white)
      pod(0, -10, 18, 4, slate)
      box(4, -12, 8, 3, color)
      engine(-35, -13, 4)
    })
    path('M-36 -7L-27 -11L20 -6L41 0L20 6L-27 11L-36 7Z', steel)
    path('M-28 -4L16 -4L35 0L16 4H-28Z', navy)
    path('M-14 -4H3L14 0L3 4H-14Z', color)
    box(-10, -2, 10, 2, white)
    engine(-37, 0, 5)
  } else if (type === 'colony' || type === 'settle') {
    // Twin life-support pods and a lighted habitat ring.
    path('M-31 -9H21L37 0L21 9H-31Z')
    symmetric(() => {
      pod(-30, -15, 46, 7)
      box(-19, -21, 6, 12, color)
      box(-9, -21, 3, 12, slate)
      engine(-31, -14, 3.5)
    })
    pod(-33, 0, 71, 10)
    if (type === 'settle') {
      pod(-20, 0, 11, 33, color)
      pod(-5, 0, 7, 29, white)
    }
    pod(5, 0, 11, 26, steel)
    box(9, -23, 3, 46, color)
    path('M-22 -5H23L31 0L23 5H-22Z', navy)
    for (let i = -18; i < 21; i += 7) box(i, -3, 4, 6, color)
    path('M21 -5L28 -3L31 0L28 3L21 5Z', '#a5fbff')
    engine(-35, 0, 5)
  } else if (type === 'probe') {
    box(-10, -24, 5, 48, steel)
    symmetric(() => {
      path('M-20 -34H6V-9H-20Z', '#286aa8', color, 2)
      for (let x = -17; x < 5; x += 7) box(x, -32, 1.6, 21, '#87d9fa')
      box(-19, -23, 24, 2, '#87d9fa')
    })
    path('M-25 -8L-14 -12H-2L10 -6V6L-2 12H-14L-25 8Z')
    box(-12, -9, 9, 18, '#eab559')
    engine(-26, 0, 4)
    path('M25 -21Q-7 0 25 21Q16 0 25 -21Z', white, navy)
    box(15, -1.5, 22, 3, color)
    pod(29, 0, 8, 4, color)
  } else {
    symmetric(() => {
      path('M36 0L-31 -26L-23 -9L-34 -4L-15 0Z', type === 'scout' ? slate : steel)
      path('M24 0L-27 -22L-17 -12Z', color)
      path('M0 -5L-23 -13L-32 -12L-25 -5Z', steel)
      engine(-29, -8, 3)
    })
    path('M-24 -7L4 -6L37 0L4 6L-24 7Z', steel)
    path('M-9 -5L18 0L-9 5Z', color)
  }
  sprites.set(key, image)
  return image
}

export function drawHull(
  c: CanvasRenderingContext2D,
  type: Hull,
  width: number,
  color: string,
  time: number,
) {
  const factor = width / 80
  c.save()
  c.setLineDash([])
  c.scale(factor, factor)
  const flicker = 1 + 0.08 * Math.sin(time * 0.011) + 0.04 * Math.cos(time * 0.017)
  const start = type === 'probe' ? -27 : type === 'scout' || type === 'light' ? -30 : -35
  const plume = (y: number, len: number, r: number) => {
    const trail = c.createLinearGradient(start, 0, start - len * flicker, 0)
    trail.addColorStop(0, '#edffff')
    trail.addColorStop(0.15, color)
    trail.addColorStop(1, color + '00')
    c.fillStyle = trail
    c.beginPath()
    c.moveTo(start, y - r)
    c.lineTo(start - len * flicker, y)
    c.lineTo(start, y + r)
    c.fill()
  }
  if (type === 'attack' || type === 'colony' || type === 'settle' || type === 'probe') plume(0, 39, 5)
  if (type !== 'probe') {
    const y = type === 'attack' ? 13 : type === 'mine' ? 11 : type === 'light' || type === 'scout' ? 8 : 14
    plume(-y, 29, 4)
    plume(y, 29, 4)
  }
  c.drawImage(shipImage(type, color), -160 / 3, -40, 320 / 3, 80)
  c.restore()
}
export function drawPulse(c: CanvasRenderingContext2D, color: string) {
  c.fillStyle = '#e4ffff'
  c.beginPath()
  c.arc(0, 0, 2.8, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = color
  c.lineWidth = 1.7
  for (const r of [6, 10]) {
    c.beginPath()
    c.arc(-1, 0, r, -0.82, 0.82)
    c.stroke()
  }
}

// A just-launched unit rests beside the port. The travel meter and all dates stay exact.
export function chartPosition(a: Point, b: Point, t: number, width: number, index: number): Point {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy) || 1
  const extra = width / 2 + 12
  const lift = d < extra * 2 ? extra * 0.92 : 0
  const along = d < extra * 2 ? t * d : Math.max(extra, Math.min(d - extra, d * t))
  const offset = (index % 2 ? -1 : 1) * (lift + Math.floor((index + (lift ? 0 : 1)) / 2) * (width * 0.82 + 4))
  return { x: a.x + (along * dx - offset * dy) / d, y: a.y + (along * dy + offset * dx) / d }
}
