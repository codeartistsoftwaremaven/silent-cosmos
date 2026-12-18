import { useState } from 'react'
import { ArrowRight, ChevronRight, Radio, AudioLines } from 'lucide-react'
import { briefing, council, leaders, type Adviser, type Opinion, type Trait } from './advisers'
import { useGame } from './store'
import type { PublicGame } from './engine/simulation'

const members = Object.keys(council) as Adviser[]
const atlas: Record<Adviser | Trait, [string, string]> = {
  lin: ['council', '0% 0%'],
  zhao: ['council', '100% 0%'],
  amara: ['council', '0% 100%'],
  farid: ['council', '100% 100%'],
  探索者: ['explorer', 'center'],
  清除者: ['leaders', '0% 0%'],
  守望者: ['leaders', '100% 0%'],
  贸易者: ['leaders', '0% 100%'],
  隐匿者: ['leaders', '100% 100%'],
}
export function Face({ person }: { person: Adviser | Trait }) {
  const [sheet, position] = atlas[person]
  return (
    <span
      className="face"
      role="img"
      aria-label={{ ...council, ...leaders }[person].name + '肖像'}
      style={{
        backgroundImage: 'url(/portraits/' + sheet + '.png)',
        backgroundSize: sheet === 'explorer' ? 'cover' : '200% 200%',
        backgroundPosition: position,
      }}
    />
  )
}

export function FirstBrief() {
  return (
    <div className="first-brief">
      <Face person="lin" />
      <div>
        <small>月背天文台　/　首席科学家</small>
        <h3>林澈</h3>
        <p>
          “公元 2400 年，我们第一次听见有人在数质数。这段信号发自 2350
          年。五十年过去了，我不知道他们还在不在。”
        </p>
      </div>
    </div>
  )
}

export function Opinions({
  pair,
  active,
  onChange,
}: {
  pair: readonly Opinion[]
  active: number
  onChange: (index: number) => void
}) {
  const [key, , line] = pair[active]
  const { name, role } = council[key]
  return (
    <div className="opinion">
      <div className="speaking" aria-live="polite">
        <Face person={key} />
        <div>
          <div className="speaker-name">
            <b>{name}</b>
            <small>{role}</small>
            <AudioLines />
          </div>
          <p>“{line}”</p>
        </div>
      </div>
      <div className="switch-speaker" role="group" aria-label="听取意见">
        {pair.map(([speaker], i) => (
          <button
            key={speaker}
            aria-label={'听取' + council[speaker].name + '的意见'}
            aria-pressed={active === i}
            onClick={() => onChange(i)}
          >
            <Face person={speaker} />
            {council[speaker].name}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ContactCard({ g, id }: { g: PublicGame; id: number }) {
  const contact = g.delegates[id]
  const open = useGame((s) => s.open)
  if (!contact) return g.contacts.includes(id) ? <p>已收到中继回执，领袖身份未确认。</p> : null
  const leader = leaders[contact.trait]
  return (
    <button className="contact-card" onClick={() => open('contact')}>
      <Face person={contact.trait} />
      <span>
        <small>星际来信　·　{contact.sent} 年发出</small>
        <strong>
          {leader.name}　/　{leader.role}
        </strong>
      </span>
      <ChevronRight />
    </button>
  )
}

function LeaderProfile({ trait, star, sent }: { trait: Trait; star: string; sent?: number }) {
  const l = leaders[trait]
  return (
    <div className="dossier">
      <Face person={trait} />
      <div>
        <small className="profile-meta">
          <Radio />
          {star}　/　{trait}
        </small>
        <h3>
          {l.name}
          <small>{l.role}</small>
        </h3>
        <p>{l.bio}</p>
        <small className="profile-caption">
          {sent ? sent + ' 年发出　·　回信译文' : '历史档案　·　语录'}
        </small>
        <blockquote>“{l.quote}”</blockquote>
      </div>
    </div>
  )
}

export function Council() {
  const { game, modal, selected, panel, select, tab, open } = useGame()
  const g = game!
  const [current, setCurrent] = useState<Adviser | number>(() =>
    modal === 'contact' ? selected : (members.find((k) => council[k].panel === panel) ?? 'lin'),
  )
  const person = typeof current === 'string' ? council[current] : undefined
  const contact = typeof current === 'number' ? g.delegates[current] : undefined
  const contacts = g.contacts.filter((id) => g.delegates[id])
  const decode = current === 'lin' && g.world.full && g.world.decode < 3
  const defense =
    (current === 'zhao' && g.world.warnings.some((w) => !w.plan)) || (current === 'farid' && !!g.world.beacon)
  const silent = current === 'farid' && !g.human.silent && g.human.exposure >= 30
  const destination = decode
    ? 'intel'
    : silent
      ? 'civil'
      : person?.panel === 'diplo' && !g.world.full
        ? 'star'
        : person?.panel
  return (
    <section className="council">
      {person && typeof current === 'string' && (
        <div className="dossier">
          <Face person={current} />
          <div>
            <small className="profile-meta">
              <Radio />
              {person.station}　/　{g.year} 年
            </small>
            <h3>
              {person.name}
              <small>{person.role}</small>
            </h3>
            <p>{person.bio}</p>
            <small className="profile-caption">本回合建议</small>
            <blockquote>“{briefing(current, g)}”</blockquote>
            <button
              className="profile-action"
              onClick={() => {
                if (defense) {
                  open('defense')
                  return
                }
                open(null)
                tab(destination!)
              }}
            >
              {defense
                ? '查看防线'
                : decode
                  ? '前往信号解析'
                  : silent
                    ? '查看通信状态'
                    : destination === 'star'
                      ? '查看星系'
                      : person.action}{' '}
              <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {contact && typeof current === 'number' && (
        <>
          <LeaderProfile trait={contact.trait} star={g.stars[current].name} sent={contact.sent} />
          <button
            className="profile-action locate"
            onClick={() => {
              select(current, true)
              if (g.world.full) tab('diplo')
            }}
          >
            {g.world.full ? '前往外交' : '定位星系'}　·　{g.stars[current].name}
            <ArrowRight />
          </button>
        </>
      )}
      <div className="roster" role="group" aria-label="人类顾问">
        {members.map((k) => (
          <button
            key={k}
            aria-label={council[k].role + ' ' + council[k].name}
            aria-pressed={current === k}
            onClick={() => setCurrent(k)}
          >
            <Face person={k} />
            <span>
              {council[k].name}
              <small>{council[k].role}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="envoys">
        <small>星际联络</small>
        {!contacts.length && <small>收到领袖回信后解锁肖像</small>}
        {contacts.map((id) => {
          const trait = g.delegates[id]!.trait
          return (
            <button key={id} aria-pressed={id === current} onClick={() => setCurrent(id)}>
              <Face person={trait} />
              {leaders[trait].name}
              <small>{g.stars[id].name}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function ReplayLeaders({ g }: { g: PublicGame }) {
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <div className="truth">
      {g.replay?.truth.map((c) => (
        <div key={c.id}>
          <button
            className="line leader-line"
            aria-expanded={selected === c.id}
            onClick={() => setSelected(selected === c.id ? null : c.id)}
          >
            <Face person={c.trait} />
            <span>
              {leaders[c.trait].name}
              <small>
                {g.stars[c.id].name} · {c.trait}
              </small>
            </span>
            <small>
              {g.stars[c.id].report ? '已知 ' + g.stars[c.id].report!.tech + ' 级' : '未知'}　/　
              {c.alive ? '实际 ' + c.tech + ' 级' : '已毁灭'}
            </small>
            <ChevronRight />
          </button>
          {selected === c.id && <LeaderProfile trait={c.trait} star={g.stars[c.id].name} />}
        </div>
      ))}
    </div>
  )
}
