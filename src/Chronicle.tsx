import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Play, Pause, History } from 'lucide-react'
import type { PublicGame } from './engine/simulation'
import { paths } from './engine/life'
import { distance } from './engine/galaxy'

const colors = ['#7ce6f2', '#ff8d75', '#f5cf7f', '#8de6b1', '#b2a8ff']
export function Chronicle({ g }: { g: PublicGame }) {
  const archive = g.replay!
  const frames = archive.frames,
    last = frames.length - 1
  const [pos, go] = useState(last),
    [playing, play] = useState(false),
    [pick, focus] = useState(0)
  useEffect(() => {
    if (!playing) return
    if (pos >= last) {
      play(false)
      return
    }
    const id = window.setTimeout(() => go(pos + 1), 480)
    return () => window.clearTimeout(id)
  }, [playing, pos, last])
  const current = frames[pos],
    c = current.peoples[pick],
    player = current.human
  const selected = g.stars[c.id]
  const prev = pos ? frames[pos - 1].year : 0
  const events = archive.history.filter((e) => e.year > prev && e.year <= current.year)
  const points = (id: number) => ({ cx: g.stars[id].x, cy: g.stars[id].y })
  const jump = (i: number) => {
    go(i)
    play(false)
  }
  return (
    <section className="chronicle">
      <div className="heading">
        <b>
          <History />
          宇宙编年史
        </b>
        <small>存续文明 {current.peoples.filter((x) => x.alive).length} / 5</small>
      </div>
      <div className="timeline-controls">
        <button aria-label="上一年代" disabled={!pos} onClick={() => jump(pos - 1)}>
          <ChevronLeft />
        </button>
        <button
          className="play-years"
          aria-label={playing ? '暂停回放' : '播放编年史'}
          onClick={() => {
            if (pos === last) go(0)
            play(!playing)
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button aria-label="下一年代" disabled={pos === last} onClick={() => jump(pos + 1)}>
          <ChevronRight />
        </button>
        <strong>{current.year} 年</strong>
        <input
          aria-label="复盘年份"
          type="range"
          min={0}
          max={last}
          value={pos}
          onChange={(e) => jump(Number(e.target.value))}
        />
      </div>
      <div className="time-grid">
        <svg viewBox="-133 -101 290 220" className="history-map" role="img" aria-label="历史疆域">
          {[35, 70, 105].map((r) => (
            <circle key={r} r={r} fill="none" stroke="#97daff24" strokeWidth=".65" strokeDasharray="2 4" />
          ))}
          {g.stars.map((s) => (
            <circle key={s.id} {...points(s.id)} r={0.85} fill="#ceddea96" />
          ))}
          {[
            { id: 0, posts: player.colonies, alive: current.year < g.year || g.ending !== 'lost' },
            ...current.peoples,
          ].map((empire, i) => {
            const center = g.stars[empire.id],
              color = i ? colors[i - 1] : '#fffad5',
              active = i === pick + 1
            return (
              <g key={i} opacity={active || !i ? 1 : 0.75}>
                {empire.alive &&
                  empire.posts.map((id) => (
                    <g key={id}>
                      <line
                        x1={center.x}
                        y1={center.y}
                        x2={g.stars[id].x}
                        y2={g.stars[id].y}
                        stroke={color}
                        strokeWidth=".9"
                      />
                      <circle {...points(id)} r={2.4} fill={color} />
                    </g>
                  ))}
                <g transform={'translate(' + center.x + ' ' + center.y + ')'}>
                  {empire.alive ? (
                    <>
                      <circle r={9} fill={color} opacity=".18" />
                      <circle r={3.6} fill={color} />
                    </>
                  ) : (
                    <path d="M-4 -4L4 4M-4 4L4 -4" stroke="#ff9d86" strokeWidth="1.6" />
                  )}
                  {active && (
                    <>
                      <circle r="13" fill="none" stroke={color} strokeDasharray="5 2" />
                      <text y={-17} fill={color} fontSize="9" textAnchor="middle">
                        {center.name}
                      </text>
                    </>
                  )}
                </g>
              </g>
            )
          })}
        </svg>
        <div className="lifelines">
          {current.peoples.map((person, i) => (
            <button key={person.id} aria-pressed={pick === i} onClick={() => focus(i)}>
              <span>
                <b style={{ color: colors[i] }}>{g.stars[person.id].name}</b>
                <small>
                  {person.alive ? (g.world.full ? person.policy : '存续') + ' · 科技 ' + person.tech : '覆灭'}
                </small>
              </span>
              <span className="spark">
                {frames.map((f, j) => {
                  const v = f.peoples[i]
                  return (
                    <i
                      key={j}
                      style={{
                        opacity: j > pos ? 0.09 : 1,
                        background: v.alive ? colors[i] : '#fa6b52',
                        height: v.alive ? Math.min(100, 12 + v.tech * 5) + '%' : 2,
                      }}
                    />
                  )
                })}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="chron-details">
        <b style={{ color: colors[pick] }}>
          {selected.name} · {archive.truth[pick].trait}
        </b>
        　距太阳系 {distance(selected, g.stars[0]).toFixed(1)} 光年
        <p>
          {c.fall
            ? c.fall.year +
              ' 年因' +
              c.fall.cause +
              '覆灭，进攻方为' +
              (g.stars[c.fall.by]?.name ?? '织网者') +
              '。'
            : !c.alive
              ? '迁入旧档前已覆灭。'
              : g.world.full
                ? paths.map((label, i) => label + ' ' + c.research[i]).join('　') +
                  '　前哨 ' +
                  c.posts.length +
                  '　战损 ' +
                  c.losses
                : '母星尚存'}
        </p>
        <small>
          人类 · 科技 {player.tech}　人口 {player.population} 亿　稳定度 {player.stability}%　殖民地{' '}
          {player.colonies.length}
        </small>
      </div>
      <div className="time-events" key={pos}>
        {events.length
          ? events.map((e, i) => (
              <div key={i}>
                <time>{e.year}</time>
                {e.text}
              </div>
            ))
          : '这十年没有新的记录。'}
      </div>
    </section>
  )
}
