import { expect, it } from 'vitest'
import { createGame, decide, visible, advance } from '../src/engine/simulation'
import { warOrder, warnRaid, raidCost } from '../src/engine/war'
import { force, situations, battleKey } from '../src/situation'
import { frameSituations, spotLayout, overlaps, type SituationView } from '../src/renderer/SituationLayer'

const begin = () => decide(createGame(702451, true), 'ignore')
it('未收到战报的战线完全隐藏，未收到的打击警告不在图上', () => {
  const g = begin()
  const before = structuredClone(situations(visible(g)))
  expect(before.filter((s) => s.front)).toHaveLength(0)
  expect(before.filter((s) => s.kind === 'signal').map((s) => s.id)).toEqual([1])
  g.aliens[1].tech += 3
  g.aliens[1].alive = false
  g.stars[7].richness += 11
  g.queue = []
  expect(situations(visible(g))).toEqual(before)
  g.world.warnings.push({ from: 1, target: 0, due: 2444, tech: 2 })
  expect(situations(visible(g))[0]).toMatchObject({
    kind: 'strike',
    source: 1,
    id: 0,
    due: 2444,
    urgent: true,
  })
})
it('未达战报仅显示送达年，已达战报才给出胜方', () => {
  let g = begin()
  g.human.stations = 2
  const f = g.war.fronts[1]
  const current = () => situations(visible(g)).find((s) => s.key === battleKey(f))!
  expect(current()).toBeUndefined()
  for (let i = 0; i < 5; i++) g = advance(g)
  expect(current().due).toBe(f.clash)
  g = advance(g)
  expect(g.year).toBeLessThan(f.news)
  expect(current()).toMatchObject({ caption: '战报在途', due: f.news })
  expect(current().front?.winner).toBeUndefined()
  expect(current().detail).not.toMatch(/获胜|战败/)
  for (let i = 0; i < 5 && g.year < f.news; i++) g = advance(g)
  expect(current().detail).toContain('获胜')
  expect(current().due).toBeUndefined()
})
it('战斗预览合并己方增援，护航消耗一次并只保护选定港口', () => {
  const base = advance(advance(begin()))
  const f = base.war.fronts[0]
  const allied = warOrder(base, { kind: 'pledge', side: 'blue' })
  const g = warOrder(allied, { kind: 'sortie', id: f.id, port: 0 })
  const front = g.war.fronts[0]
  expect(force(front, 'blue')).toBeGreaterThan(f.blue)
  expect(force(front, 'red')).toBe(f.red)
  warnRaid(g, f.id, 0, 'red', g.year)
  const s = situations(visible(g))[0]
  expect(s).toMatchObject({ kind: 'raid', source: f.id, id: 0, urgent: true })
  const order = { kind: 'defend', raid: s.raid!.id } as const
  const next = warOrder(g, order)
  expect(situations(visible(next)).find((m) => m.key === s.key)?.secured).toBe(true)
  expect(next.human.matter).toBe(g.human.matter - raidCost.matter)
  expect(next.human.energy).toBe(g.human.energy - raidCost.energy)
  expect(warOrder(next, order)).toBe(next)
})
it('按已收到的建设回执和出发港定位，不泄露任务结果', () => {
  const g = visible(begin())
  g.world.colonies = [2]
  g.world.settlements[2] = {
    name: '晨星港',
    levels: { campus: 1, array: 0, refinery: 0 },
    work: [{ kind: 'array', due: 2427 }],
  }
  g.routes = [{ from: 2, to: 4, sent: 2400, due: 2437, kind: 'receipt', task: 'mine' }]
  const markers = situations(g)
  expect(markers.find((s) => s.kind === 'colony')).toMatchObject({
    id: 2,
    title: '晨星港',
    due: 2427,
    caption: '建设中',
  })
  expect(markers.find((s) => s.kind === 'flight')).toMatchObject({ source: 2, id: 4, due: 2437 })
  expect(markers.some((s) => s.kind === 'mine')).toBe(false)
})
it('初次接触无商队会战，密集标注保留警报并避开其他标记', () => {
  const tutorial = visible(decide(createGame(5), 'ignore'))
  expect(situations(tutorial).some((s) => s.kind === 'battle' || s.kind === 'trader')).toBe(false)
  const base = begin()
  warnRaid(base, base.war.fronts[0].id, 0, 'red', 2400)
  const g = visible(base)
  const view: SituationView = { lens: 'all', items: situations(g), choose: () => {} }
  for (const [w, h] of [
    [320, 260],
    [390, 410],
    [950, 702],
    [1480, 1000],
  ]) {
    const scale = Math.min(w / 133, h / 101)
    const cam = frameSituations(view, g, w, h, scale)
    const pts = g.stars.map((s) => ({
      x: w / 2 + (s.x - cam.x) * scale * cam.z,
      y: h / 2 + (s.y - cam.y) * scale * cam.z,
    }))
    const tags = spotLayout(view, pts, w, h, [])
    expect(tags.has(view.items[0].key)).toBe(true)
    const rects = [...tags.values()]
    for (const [i, r] of rects.entries()) {
      expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h).toBe(true)
      expect(rects.slice(i + 1).some((t) => overlaps(t, r, 0))).toBe(false)
    }
  }
})
