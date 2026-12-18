export type Point = { x: number; y: number }
export type Star = Point & { id: number; name: string; type: number; richness: number }
export const spectra = [
  ['G 型黄矮星', '#ffdd9f'],
  ['A 型白星', '#d9ecff'],
  ['M 型红矮星', '#ff9472'],
  ['B 型蓝白星', '#89c7ff'],
  ['K 型橙矮星', '#ffb772'],
  ['F 型黄白星', '#fff3de'],
]

export function random(state: { rng: number }) {
  let x = (state.rng = (state.rng + 0x6d2b79f5) >>> 0)
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function transit(d: number, speed = 1) {
  if (!(speed > 0 && speed <= 1) || d < 0 || !Number.isFinite(d)) throw RangeError('无效航程')
  return Math.ceil(d / speed)
}
export function spiral(rand: () => number): Point {
  const r = 9 + 120 * rand() ** 0.76
  const a = (Math.floor(rand() * 3) * Math.PI * 2) / 3 + r * 0.027 + (rand() + rand() - 1) * 0.61
  return { x: 14 + r * Math.cos(a), y: 9 + 0.77 * r * Math.sin(a) }
}

const names =
  '太阳系 天苑四 南河三 北落师门 织女星 天狼星 五车二 河鼓二 天仓五 大角星 比邻星 参宿四 轩辕十四 北河三 毕宿五 心宿二 角宿一 玉衡 开阳 瑶光 天权 天璇 天玑 天枢 天船三 天市左垣 井宿三 天棓四 天津四 参宿七'.split(
    ' ',
  )
const codes = ['天琴', '猎户', '天鹅', '南冕', '船帆', '仙后', '凤凰', '飞马']
export function galaxy(seed: number) {
  const state = { rng: seed }
  const rand = () => random(state)
  const stars: Star[] = []
  for (let id = 0; id < 100; id++) {
    let p: Point
    if (id < 2) p = id ? { x: 40, y: -30 } : { x: 0, y: 0 }
    else {
      do {
        p = spiral(rand)
      } while (stars.some((s) => distance(s, p) < 7))
    }
    stars.push({
      ...p,
      id,
      name: names[id] ?? codes[id % 8] + ' ' + (106 + id * 7),
      type: id ? Math.floor(rand() * 6) : 0,
      richness: 15 + Math.floor(rand() * 85),
    })
  }
  return stars
}
