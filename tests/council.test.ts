import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { load, save } from '../src/storage'
import { council, leaders, opinions } from '../src/advisers'
import { incidents } from '../src/engine/decisions'
import { send } from '../src/engine/campaign'
import { advance, decide, issue, createGame, visible, type Game } from '../src/engine/simulation'

const start = () => issue(decide(createGame(702451, true), 'signal'), 'silence')
function turns(g: Game, n: number) {
  for (let i = 0; i < n; i++) g = advance(g)
  return g
}

it('所有提案均有两位不同顾问支持不同的有效选项', () => {
  expect(Object.keys(opinions)).toHaveLength(incidents.length)
  for (const item of incidents) {
    const [a, b] = opinions[item.title]
    expect(a[0]).not.toEqual(b[0])
    expect(a[1]).not.toEqual(b[1])
    for (const [speaker, choice, line] of [a, b]) {
      expect(council[speaker].name).toBeTruthy()
      expect(item.choices[choice].title).toBeTruthy()
      expect(line.length).toBeGreaterThan(10)
    }
  }
})
it('信号抵达一百年后才显示领袖，署名与发信年份独立于实时状态', () => {
  const g = turns(start(), 9)
  expect(g.queue.find((p) => p.kind === 'reply' && p.from === 1)?.signature).toBe('探索者')
  expect(visible(g).delegates).toEqual({})
  const capital = g.aliens[0]
  capital.alive = false
  capital.tech = 99
  const received = visible(advance(g))
  expect(received.delegates[1]).toEqual({ trait: '探索者', sent: 2450 })
  expect(received.stars[1].report?.tech).not.toBe(99)
  expect(received.replay).toBeNull()
  expect(g.aliens.every((a) => leaders[a.trait].name)).toBe(true)
})
it('未署名中继不会暴露母星或领袖', () => {
  let g = decide(createGame(88), 'ignore')
  send(g, 'reply', 1, 0, 2)
  g = turns(g, 5)
  expect(visible(g).contacts).toContain(1)
  expect(visible(g).delegates).toEqual({})
})
it('版本 3 存档恢复途中与已送达的署名，未改变模拟结果', async () => {
  for (const n of [6, 10]) {
    const original = turns(start(), n)
    const legacy = JSON.parse(JSON.stringify(original))
    delete legacy.delegates
    legacy.version = 3
    for (const packet of legacy.queue) delete packet.signature
    await save('manual', legacy as Game)
    const restored = (await load('manual'))!
    expect(restored).toEqual(original)
    expect(visible(turns(restored, 10 - n)).delegates[1]).toEqual({ trait: '探索者', sent: 2450 })
  }
})
