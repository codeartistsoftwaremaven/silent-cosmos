import type { Game } from './simulation'
import { record } from './campaign'
import { fall } from './life'
import { flare, network } from './assembly'

// The precursor and the destructive shell propagate from the same extragalactic source.
export function tickFilter(g: Game) {
  const w = g.world,
    e = w.era,
    h = g.human
  const warning = 2630 + (g.seed % 6) * 10
  if (g.year === warning) {
    e.crisis = { due: warning + 110, phase: 0, funded: 0 }
    record(
      g,
      '收到河外文明「织网者」的通牒。大过滤器将在 ' + e.crisis.due + ' 年掠过太阳系，请在星际议会选择生路。',
      true,
      'alert',
    )
  }
  const c = e.crisis
  if (c && c.loss === undefined) {
    if (g.year === c.due - 40) record(g, '大过滤器还有 40 年抵达。请检查三期工程与联网条件。', true, 'alert')
    if (g.year === c.due) {
      const ok = c.phase === 3 && (c.solution !== 'link' || network(g))
      if (ok && c.solution === 'shade') {
        w.dyson = false
        e.ascent = null
      }
      if (ok && c.solution === 'break') h.matter += 140
      if (ok && c.solution === 'link') h.science += 120
      c.loss = ok
        ? 0
        : Math.max(12, 66 + Math.floor(h.exposure / 4) - c.phase * 16 - w.levels[4] * 5 - (w.nomad ? 20 : 0))
      h.stability = Math.max(0, h.stability - c.loss)
      record(
        g,
        '大过滤器掠过。' +
          (ok
            ? c.solution === 'shade'
              ? '采能环已拆除，太阳系躲过清洗。'
              : c.solution === 'link'
                ? '联合阵列记录了波形，科研 +120。'
                : '缺口中留下碎片，物质 +140。'
            : '屏障失效，稳定度 −' + c.loss + '。'),
        true,
        ok ? 'good' : 'alert',
      )
    }
  }
  for (const a of g.aliens) {
    if (!a.alive) continue
    const s = g.stars[a.id]
    const arrival = warning + Math.ceil(Math.hypot(10000 + s.x, s.y) - 10000)
    const l = a.life
    if (g.year === arrival) {
      l.shelter = Math.min(45, l.capital)
      l.capital -= l.shelter
      record(g, s.name + '收到织网者的通牒，调拨 ' + l.shelter + ' 资本建设避难所。')
    }
    if (g.year === arrival + 110 && l.shelter !== undefined) {
      if (l.shelter + a.tech * 2 + (l.policy === '隐遁' ? 18 : 0) + l.industry[0] * 3 < 48)
        fall(g, a, -1, '大过滤器')
      else {
        l.capital = Math.max(0, l.capital - 25)
        record(g, s.name + '熬过了大过滤器。')
      }
    }
  }
}
export const installment = { energy: 112, matter: 52, science: 54 }
export function progressAscent(g: Game) {
  const a = g.world.era.ascent,
    h = g.human
  if (!a) return
  h.exposure = 100
  if (!a.steps || g.year % 20 === 0) flare(g)
  const { energy, matter, science } = installment
  if (h.energy < energy || h.matter < matter || h.science < science) {
    if (!a.stalled) record(g, '飞升工程缺少储备，进度冻结。恒星异常仍在持续。', true, 'alert')
    a.stalled = true
    return
  }
  h.energy -= energy
  h.matter -= matter
  h.science -= science
  a.stalled = false
  a.steps++
  record(
    g,
    '飞升阵列同步 ' + a.steps + '/10 · 支付 ' + energy + ' 能源、' + matter + ' 物质、' + science + ' 科研。',
    true,
  )
}
