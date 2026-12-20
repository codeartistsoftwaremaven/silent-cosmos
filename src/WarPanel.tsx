import { force } from './situation'
import { Squadron } from './DeepSpace'
import { restriction, embargoStart } from './engine/conflict'
import { tactics, warContact } from './engine/war'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Eye, ShieldCheck, Swords, Store, RadioTower } from 'lucide-react'
import { type PublicGame } from './engine/simulation'
import {
  banners,
  battlePlan,
  market,
  goods,
  unsold,
  offerBlock,
  canDefend,
  raidCost,
  raidLoss,
  cycle,
  type Front,
  type Offer,
} from './engine/war'
import { distance, transit } from './engine/galaxy'
import { baseFor } from './engine/ports'
import { useGame } from './store'
import { PortPicker, portName } from './PortPicker'
import './war.css'

type Props = { g: PublicGame }
function Force({ f }: { f: Front }) {
  const a = force(f, 'blue'),
    b = force(f, 'red')
  return (
    <div className="force">
      <b>{a}</b>
      <div>
        <i style={{ width: (100 * a) / (a + b) + '%' }} />
      </div>
      <b>{b}</b>
    </div>
  )
}
function Raids({ g }: Props) {
  const act = useGame((s) => s.actWar)
  return (
    <>
      {g.war.raids.map((r) => (
        <div key={r.id} className={'raid' + (r.guarded ? ' guarded' : '')}>
          <strong>
            <ShieldCheck />
            {portName(g, r.to)} · {r.guarded ? '已护航' : '遇袭预警'}
          </strong>
          <small>
            {banners[r.faction]}从{g.stars[r.from].name}来袭 · {r.due} 年抵达
          </small>
          {!r.guarded && (
            <>
              <small>失守将损失 8 稳定度、至多 {raidLoss(g)} 物质</small>
              <button disabled={!canDefend(g, r)} onClick={() => act({ kind: 'defend', raid: r.id })}>
                部署护航 · {raidCost.energy} 能源 / {raidCost.matter} 物质
              </button>
            </>
          )}
        </div>
      ))}
    </>
  )
}
function Trade({ g }: Props) {
  const { port, actWar } = useGame()
  const { trader, prices, next, discount } = market(g)
  const owned = unsold(g)
  const [sale, pickSale] = useState<number>()
  const [target, pickTarget] = useState<number>()
  const options = g.stars
    .slice(1)
    .filter(
      (s) =>
        !s.report?.richness &&
        !g.world.colonies.includes(s.id) &&
        !g.routes.some((r) => r.to === s.id && ['contract', 'courier'].includes(r.kind)),
    )
  const chart = options.some((s) => s.id === target) ? target : options[0]?.id
  const report = sale && owned.includes(sale) ? sale : owned[0]
  const from = chart ? baseFor(g, chart, port) : 0
  return (
    <>
      <h3>{trader}</h3>
      <p>
        本次停靠至 {next} 年。每项可成交一次。{discount ? '阵营领先，换购物资多得 5 单位。' : ''}
      </p>
      {(Object.keys(goods) as Offer[]).map((item) => {
        const id = item === 'chart' ? chart : item === 'sell' ? report : undefined
        const reason = offerBlock(g, item, id, port)
        const price = prices[item]
          .map((n, i) => (n ? (n > 0 ? '+' : '') + n + ' ' + ['能源', '物质', '科研'][i] : ''))
          .filter(Boolean)
          .join('　')
        return (
          <div className="trade-item" key={item}>
            <div>
              <div>
                <strong>{goods[item]}</strong>
                <small>{price}</small>
              </div>
              <button
                aria-label={goods[item]}
                disabled={!!reason}
                onClick={() => actWar({ kind: 'barter', item, id, port })}
              >
                {g.war.stock.includes(item) ? '已成交' : '交易'}
              </button>
            </div>
            {!g.war.stock.includes(item) && (
              <>
                {item === 'chart' && chart && (
                  <>
                    <PortPicker g={g} target={chart} />
                    <label className="mission-picker">
                      情报目标
                      <select
                        aria-label="情报目标"
                        value={chart}
                        onChange={(e) => pickTarget(Number(e.target.value))}
                      >
                        {options.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <small>
                      预计 {g.year + 2 * transit(distance(g.stars[from], g.stars[chart]))}{' '}
                      年传回丰度和文明读数，不计入亲自测绘。
                    </small>
                  </>
                )}
                {item === 'sell' && report && (
                  <label className="mission-picker">
                    测绘报告
                    <select
                      aria-label="测绘报告"
                      value={report}
                      onChange={(e) => pickSale(Number(e.target.value))}
                    >
                      {owned.map((i) => (
                        <option value={i} key={i}>
                          {g.stars[i].name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {reason && <small>{reason}</small>}
              </>
            )}
          </div>
        )
      })}
    </>
  )
}
export function WarPanel({
  g,
  highlight,
  preview,
}: Props & { highlight: (id: number | null) => void; preview: number | null }) {
  const { battle, front, trading, actWar, port, fleet } = useGame()
  const w = g.war,
    f = w.fronts.find((t) => t.id === front)
  return (
    <section key={trading ? 'market' : (front ?? 'list') + '-' + w.raids.length} className="scroll war-panel">
      <div className="war-tabs">
        <button aria-pressed={!trading} onClick={() => battle()}>
          <Swords />
          战线
        </button>
        <button aria-pressed={trading} onClick={() => battle(undefined, true)}>
          <Store />
          商队交易
        </button>
      </div>
      {trading ? (
        <Trade g={g} />
      ) : (
        <>
          <Raids g={g} />
          {f && (
            <button className="back-targets" onClick={() => battle()}>
              <ChevronLeft />
              返回战线
            </button>
          )}
          {!w.fronts.length && (
            <>
              <h3>尚未收到战区情报</h3>
              <p>观测站会捕捉附近的舰队信号。派出探测器或委托商队侦察，可查明更远的航道。战报按光程送达。</p>
            </>
          )}
          {warContact(w) && (
            <>
              <h3>{f ? g.stars[f.id].name + '会战' : '选择人类立场'}</h3>
              <div className="pledge">
                {(['blue', 'neutral', 'red'] as const).map((side) => (
                  <button
                    key={side}
                    className={side}
                    aria-pressed={w.side === side}
                    onClick={() => actWar({ kind: 'pledge', side })}
                  >
                    {banners[side]}
                  </button>
                ))}
              </div>
              <p>
                {w.side === 'neutral'
                  ? '可静观战局，或派观测舰换取 36 科研。发信暴露达 50% 时，赤潮军团可能追踪到港口。'
                  : '已加入' + banners[w.side] + '。可调整舰队与战术，留意对方追击。'}
              </p>
              {f ? (
                <Battle g={g} f={f} />
              ) : (
                <>
                  {!!w.fronts.length && <h4>已知航道 · {w.start + cycle} 年转移战区</h4>}
                  {w.fronts.map((t, n) => {
                    const plan = battlePlan(g, t, port, fleet)
                    return (
                      <button
                        key={t.id}
                        className="destination battle-dest"
                        data-highlight={preview === t.id}
                        onMouseEnter={() => highlight(t.id)}
                        onMouseLeave={() => highlight(null)}
                        onClick={() => battle(t.id)}
                      >
                        <span>{n + 1}</span>
                        <div>
                          <strong>{g.stars[t.id].name}</strong>
                          <small>
                            {t.winner
                              ? banners[t.winner] + '胜'
                              : g.year >= t.clash
                                ? '战报在途'
                                : t.sorties.length
                                  ? t.sorties.length + ' 支已派遣'
                                  : plan.due > t.clash
                                    ? '来不及抵达'
                                    : t.clash + ' 年交战'}
                          </small>
                        </div>
                        <Force f={t} />
                        <ChevronRight />
                      </button>
                    )
                  })}
                </>
              )}
            </>
          )}
          {w.bulletins.length > 0 && (
            <div className="war-feed">
              <h4>
                <RadioTower />
                已收战报
              </h4>
              {w.bulletins.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
function Battle({ g, f }: Props & { f: Front }) {
  const { port, fleet } = useGame()
  const plan = battlePlan(g, f, port, fleet)
  return (
    <>
      <div className="forces">
        <div>
          星环联约<span>赤潮军团</span>
        </div>
        <Force f={f} />
      </div>
      <p>
        {f.detected} 年截获　·　{f.clash} 年交战　·　{f.news} 年战报送达{portName(g, f.relay)}
      </p>
      <p>
        {restriction(g.world, f.id) ??
          (f.winner ? '战区航道已开放。' : '预计 ' + embargoStart(f) + ' 年起停产封港。')}
        {!f.winner && ' 增援获胜可在收到战报时提前解封。'}
      </p>
      {f.result ? (
        <div className="intel-strip">{f.result}</div>
      ) : g.year >= f.clash ? (
        <p>战报正在传回{portName(g, f.relay)}。</p>
      ) : (
        <>
          <PortPicker g={g} target={f.id} />
          {plan.power > 0 && <Squadron f={f} g={g} />}
          <p>
            从{portName(g, plan.from)}出发，预计 {plan.due} 年抵达。
            {plan.power
              ? '战力 +' +
                plan.power +
                '，暴露 +8。胜利获 65 物质、42 科研，战败损失 5 稳定度。双方各有 0 至 4 点战力浮动。'
              : '观测舰不参与交火。'}
          </p>
          {plan.reason && <small className="blocked-note">{plan.reason}</small>}
        </>
      )}
      {f.sorties.map((s, i) => (
        <div className="sortie" key={i}>
          {portName(g, s.from)} ·{' '}
          {s.power
            ? banners[s.side] + ' +' + s.power + (s.fleet ? ' · ' + tactics[s.fleet.tactic] : '')
            : '观测舰'}
          <span>{g.year >= s.due ? '已抵达' : s.due + ' 年抵达'}</span>
        </div>
      ))}
    </>
  )
}
export function WarOverlay({ g }: Props) {
  const { front, port, actWar, trading, fleet } = useGame()
  const w = g.war,
    f = w.fronts.find((t) => t.id === front)
  const plan = f && battlePlan(g, f, port, fleet)
  return (
    <>
      {warContact(w) && (
        <div className="war-score">
          <span>星环联约</span>
          <b>
            {w.score.blue} ∶ {w.score.red}
          </b>
          <span>赤潮军团</span>
        </div>
      )}
      {f && plan && !f.winner && g.year < f.clash ? (
        <div className="launch-bar">
          <div>
            <strong>
              {portName(g, plan.from)} → {g.stars[f.id].name}
            </strong>
            <small>
              {plan.reason ?? (plan.power ? '战力 +' + plan.power + ' · ' : '') + plan.due + ' 年抵达'}
            </small>
          </div>
          <button
            className="dispatch"
            disabled={!!plan.reason}
            onClick={() => actWar({ kind: 'sortie', id: f.id, port, fleet })}
          >
            {plan.power ? <Swords /> : <Eye />}
            <span>
              {plan.power ? '派出增援' : '派观测舰'}
              <small>
                {plan.energy} 能源 · {plan.matter} 物质
              </small>
            </span>
          </button>
        </div>
      ) : (
        <div className="war-tip">
          {trading
            ? market(g).trader + ' · 物资与情报'
            : (f?.result ??
              (f
                ? '战报将于 ' + f.news + ' 年送达'
                : w.fronts.length
                  ? '选择编号查看战线 · ' + banners[w.side]
                  : '等待深空信号 · 可先测绘星系'))}
        </div>
      )}
    </>
  )
}
