import { branches, projects, researchCost, type Project } from './engine/campaign'
import { eligible, requirements, energyCost, chapters, beaconCost } from './engine/relics'
import { distance } from './engine/galaxy'
import { outlook } from './engine/defense'
import { grants } from './engine/survey'
import { costs, type PublicGame } from './engine/simulation'
import { targets, type Mission, type Sector } from './navigation'

export type Department = 'civil' | 'research' | 'fleet' | 'diplo' | 'intel' | 'star' | 'relic' | 'defense'
type Link =
  | { panel: Department }
  | { sector: Sector; id?: number; mission?: Mission }
  | { branch: number; rank: number }
  | { tune: true }
export type Destination = Link & { label: string }
export type Requirement = { label: string; met: boolean; link?: Destination }
export type Step = {
  title: string
  text: string
  done: boolean
  needs: Requirement[]
  next: Destination
  price?: readonly number[]
  pending?: string
}
export type Track = { key: Department; name: string; nodes: Step[] }
export type Research = Step & { branch: number; rank: number }
const reach = (label: string, met: boolean, link?: Destination): Requirement => ({ label, met, link })
const go = (panel: Department, label: string): Destination => ({ panel, label })
const study = (branch: number, rank: number): Destination => ({
  branch,
  rank,
  label: '查看' + branches[branch][rank],
})
const flight = (label: string, sector: Sector, id?: number, mission?: Mission): Destination => ({
  label,
  sector,
  id,
  mission,
})
const price = (key: Project) => projects[key].slice(1, 4) as number[]
const survey = flight('去星图测绘', 'survey')
const contact = flight('选择联络对象', 'contact')
const colony = flight('管理殖民地', 'colonies')
const civil = go('civil', '打开文明面板')
const fleet = go('fleet', '打开舰队面板')
const relic = go('relic', '打开遗迹档案')
const defense = go('defense', '查看防线')
const research = go('research', '查看科研树')
const intel = go('intel', '查看情报')
export const stateOf = (s: Step) =>
  s.done ? 'done' : s.pending ? 'pending' : s.needs.some((r) => !r.met) ? 'locked' : 'ready'
export const nextFor = (s: Step) =>
  s.done || s.pending ? s.next : (s.needs.find((r) => !r.met && r.link)?.link ?? s.next)
export const missing = (g: PublicGame, price: readonly number[]) => {
  const stock = [g.human.energy, g.human.matter, g.human.science]
  return price.flatMap((amount, i) =>
    amount > stock[i] ? [amount - stock[i] + ' ' + ['能源', '物质', '科研'][i]] : [],
  )
}
const benefits = [
  ['在母星建立可控聚变能源网络。', '扩大发电能力，支撑高能工程。', '让大型工程获得更稳定的能量供应。'],
  [
    '让探测器与工程船更快抵达。',
    '加快跨星系派遣，也提高增援舰队航速。',
    '缩短远征与殖民的航程。无线电仍以光速传播。',
  ],
  [
    '扩大被动观测范围，减轻通信风暴冲击。',
    '从更远的星系接收历史光谱。',
    '增加每回合科研产出，扩大观测边界。',
  ],
  [
    '解锁护卫舰，可长期驻守防线。',
    '解锁战列舰，可向已知的非盟友文明远征。',
    '进一步增强母星防御、战列舰和增援战力。',
  ],
  [
    '解锁隐匿侦察舰，可在不惊动对方的情况下收集光谱。',
    '降低信号被截获的概率。每级隐匿可降低工业余热和干扰侦察的费用。',
    '加快暴露度回落，强化防线诱饵。',
  ],
  [
    '解锁殖民舰和第三颗及更外侧行星的开发。',
    '解锁恒星工程船。采能环需要匹配潮汐预案，避免过载。',
    '解锁文明方舟，允许主动启航或在母星陷落后延续文明。',
  ],
]
const outlets = [civil, fleet, intel, fleet, fleet, civil]
export function technologies(g: PublicGame): Research[][] {
  if (!g.world.full) return []
  return branches.map(([name, ...line], branch) =>
    [1, 2, 3].map((rank) => {
      const current = g.world.levels[branch]
      const done = current >= rank
      const next = done ? (branch === 5 && rank === 3 ? fleet : outlets[branch]) : study(branch, rank)
      return {
        branch,
        rank,
        title: line[rank - 1],
        text: benefits[branch][rank - 1],
        done,
        next,
        needs:
          rank === 1
            ? []
            : [
                reach(
                  name + ' ' + (rank - 1) + ' 级 · ' + line[rank - 2],
                  current >= rank - 1,
                  study(branch, Math.min(rank - 1, current + 1)),
                ),
              ],
        price: done ? undefined : [20, 0, researchCost(g.human.tech, rank - 1)],
      }
    }),
  )
}

// Every route is based on the same delivered reports and receipts as the map.
export function development(g: PublicGame): Track[] {
  const h = g.human,
    w = g.world,
    lv = w.levels,
    full = w.full
  const tech = (i: number, n: number) =>
    reach(branches[i][0] + ' ' + n + ' 级 · ' + branches[i][n], lv[i] >= n, study(i, Math.min(n, lv[i] + 1)))
  const knowledge = technologies(g)
  const researchStep = (i: number, n: number): Step => {
    const item = knowledge[i][n - 1]
    return { ...item, next: study(i, n) }
  }
  const track = (key: Department, name: string, nodes: Step[]): Track => ({ key, name, nodes })
  const task = (mission: Mission) => g.routes.find((r) => r.kind === mission || r.task === mission)
  const transit = (m: Mission, fallback: Destination): Pick<Step, 'pending' | 'next'> => {
    const r = task(m)
    return r
      ? { pending: r.kind === 'receipt' ? '回传中' : '在途', next: flight('追踪在途任务', 'flight', r.to) }
      : { next: fallback }
  }
  const scans = w.scans.length
  const scansTrack = track(
    'star',
    '星系',
    grants.map((grant, i) => ({
      title: ['首次测绘', '测绘三处', '测绘五处'][i],
      done: scans >= grant.count,
      needs: i
        ? [reach('已收到 ' + grants[i - 1].count + ' 处首次测绘报告', scans >= grants[i - 1].count, survey)]
        : [],
      text:
        '探测 ' +
        grant.count +
        ' 个不同星系，收到第 ' +
        grant.count +
        ' 份报告时奖励' +
        grant.label +
        '。已完成 ' +
        scans +
        ' 处。重复测绘不计数。',
      next: scans >= grant.count ? intel : survey,
    })),
  )
  const site = g.stars.some((s) => eligible(w, s.id, distance(s, g.stars[0]), s.report?.richness))
  const depth = w.relics.length
  const restore = (total: number, title: string): Step => ({
    title,
    done: depth >= total,
    text:
      '已复原 ' +
      depth +
      ' / 4 章。' +
      (depth === 4
        ? '四件永久升级已生效。'
        : '下一章「' + chapters[depth].title + '」需要' + requirements[depth] + '。'),
    needs:
      depth >= total
        ? []
        : [
            ...(total > 1 ? [reach('完成前一阶段', depth >= (full || total === 2 ? 1 : 2), relic)] : []),
            reach('取得本章所需样本', site, survey),
          ],
    next: relic,
    price: depth >= total ? undefined : [energyCost(depth), 0, 0],
  })
  const relics = track('relic', '遗迹', [
    restore(1, '月背的门'),
    restore(full ? 4 : 2, full ? '四章复原' : '玻璃潮汐'),
    full
      ? {
          title: '长夜灯塔',
          done: !!w.beacon,
          text: w.beacon
            ? '保持广播至 ' + w.beacon + ' 年。'
            : '最晚于 2900 年点火。持续广播并守住母星一百年。',
          needs: [
            reach('母星仍在且不晚于 2900 年', !w.nomad && g.year <= 2900),
            reach('复原全部四章', depth === 4, relic),
            reach('完成三段解码', w.decode === 3, intel),
            reach('建成两座观测站', h.stations >= 2, civil),
          ],
          price: [beaconCost.energy, beaconCost.matter, beaconCost.science],
          next: relic,
        }
      : restore(4, '四章复原'),
  ])
  const waves = outlook(g)
  const wave = waves.find((v) => !v.plan) ?? waves[0]
  const now = !!wave && (!!wave.from || wave.due - g.year <= 20)
  const danger = wave
    ? (wave.from ? g.stars[wave.from].name + '来袭' : w.domain.forecast.kind) + ' · ' + wave.due + ' 年'
    : '尚未收到来袭预警'
  const defenses = track('defense', '防线', [
    {
      title: '危机预警',
      text: danger + '。舰队警告抵达后可制定预案。',
      done: w.achievements.window || !!wave,
      needs: [],
      next: defense,
    },
    {
      title: '部署窗口',
      text: danger + '。百年潮汐抵达前 20 年可以部署。',
      done: w.achievements.window || now,
      needs: [
        reach('出现已知威胁', !!wave),
        ...(wave && !wave.from ? [reach('到达 ' + (wave.due - 20) + ' 年', now)] : []),
      ],
      next: defense,
    },
    {
      title: '防御预案',
      text:
        (w.achievements.deployed ? '已完成首次部署。' : '') +
        danger +
        (wave ? (wave.plan ? ' · 本次已部署。' : ' · 本次未部署。') : '。'),
      done: w.achievements.deployed || waves.some((v) => !!v.plan),
      needs: [reach('进入部署窗口', now)],
      next: defense,
    },
  ])
  if (!full) {
    const simple = (
      limit: number,
      count: number,
      title: string,
      text: string,
      next: Destination,
      cost: readonly number[],
      prev: number,
    ): Step => ({
      title,
      text: text + ' 当前 ' + count + ' / ' + limit + '。',
      next,
      price: cost,
      done: count >= limit,
      needs: prev ? [reach('达到上一阶段', count >= prev, next)] : [],
    })
    const lab = go('research', '打开科研面板')
    const probes = g.routes.find((r) => r.kind === 'probe' || r.kind === 'scan')
    return [
      track(
        'civil',
        '文明',
        [1, 3, 6].map((n, i) =>
          simple(
            n,
            h.plants,
            '设施 × ' + n,
            '每座能源设施增加 14 能源和 2 物质。',
            civil,
            costs.plant,
            [0, 1, 3][i],
          ),
        ),
      ),
      track(
        'research',
        '科研',
        [2, 5, 10].map((n, i) =>
          simple(
            n,
            h.tech,
            '科技 ' + n + ' 级',
            '投资科研提升航速与防御。',
            lab,
            costs.research,
            [0, 2, 5][i],
          ),
        ),
      ),
      track('fleet', '舰队', [
        {
          title: '派出探测器',
          text: '在星图选择目标，比较距离和预计回传年。',
          done: !!probes || !!scans,
          needs: [],
          price: costs.probe,
          next: survey,
        },
        {
          title: '探测回传',
          text: '探测器抵达后，数据以光速回传。',
          done: !!scans,
          needs: [reach('发射探测器', !!probes || !!scans, survey)],
          pending: probes ? '在途' : undefined,
          next: probes ? flight('追踪探测器', 'flight', probes.to) : intel,
        },
        {
          title: '远距测绘',
          text: '取得距太阳系至少 24 光年的主动测绘报告。',
          done: w.scans.some((id) => distance(g.stars[id], g.stars[0]) >= 24),
          needs: [reach('取得探测回传', !!scans, survey)],
          next: survey,
        },
      ]),
      track(
        'intel',
        '情报',
        [1, 3, 6].map((n, i) =>
          simple(
            n,
            h.stations,
            '观测站 × ' + n,
            '每座增加 14 光年观测范围和 4 科研。',
            civil,
            costs.station,
            [0, 1, 3][i],
          ),
        ),
      ),
      scansTrack,
      relics,
      defenses,
    ]
  }
  const haveColony = w.colonies.length > 0
  const space = targets(g, 'industry').find((id) => !w.blockades[id] && g.stars[id].report?.tech === 0)
  const enemy = targets(g, 'contact').find((id) => g.stars[id].report?.tech && !w.allies.includes(id))
  const traded = g.contacts.find((id) => w.traded.includes(id) && !w.allies.includes(id))
  const tradeId = g.contacts.find((id) => !w.traded.includes(id))
  const pact =
    traded === undefined
      ? contact
      : flight('向' + g.stars[traded].name + '提议结盟', 'contact', traded, 'ally')
  const trade =
    tradeId === undefined
      ? contact
      : flight('与' + g.stars[tradeId].name + '交换技术', 'contact', tradeId, 'trade')
  const built = w.colonies.some((id) => Object.values(w.settlements[id]?.levels ?? {}).some((v) => v > 0))
  const done = lv.reduce((a, b) => a + b, 0)
  const received = g.contacts.length > 0
  const data = haveColony || w.traded.length > 0
  return [
    track('civil', '文明', [
      researchStep(5, 1),
      {
        title: '星际殖民',
        text: '向已探明的无人星系派出殖民舰。收到回执后，该星系成为可派遣舰队的新港口。',
        done: haveColony,
        needs: [tech(5, 1), reach('收到无人星系报告', space !== undefined || haveColony, survey)],
        price: price('colony'),
        ...transit('colony', haveColony ? colony : flight('规划殖民航线', 'industry', space, 'colony')),
      },
      {
        title: '领地建设',
        text: '在任一殖民地建成电站、精炼厂或研究院。建设指令和回执各走一段光程。',
        done: built,
        needs: [
          reach(
            '收到殖民回执',
            haveColony,
            task('colony')
              ? flight('查看殖民舰', 'flight', task('colony')?.to)
              : flight('查看开发目标', 'industry'),
          ),
        ],
        pending: w.colonies.some((id) => w.settlements[id]?.work.length) ? '建设中' : undefined,
        next: colony,
      },
    ]),
    track('research', '科研', [
      researchStep(5, 2),
      {
        title: '采能环',
        text: projects.dyson[4] + '。',
        done: w.dyson,
        needs: [tech(5, 2), reach('母星仍在', !w.nomad)],
        next: civil,
        price: price('dyson'),
      },
      {
        title: '科技飞升',
        text: '满足全部条件后，在文明面板启动终极工程，达成科技飞升。',
        done: g.ending === 'ascend',
        needs: [
          reach('六条路线满级 · ' + done + ' / 18', done === 18, research),
          reach('建成采能环', w.dyson, lv[5] < 2 ? study(5, lv[5] + 1) : civil),
          reach('取得殖民或技术交换数据', data, received ? trade : survey),
        ],
        price: price('ascend'),
        next: civil,
      },
    ]),
    track('fleet', '舰队', [
      researchStep(3, 1),
      researchStep(3, 2),
      {
        title: '远征胜报',
        text: '派战列舰攻击已发现的非盟友目标。军力和情报时效影响胜负，收到胜报后点亮。',
        done: !!w.defeated.length,
        price: price('attack'),
        needs: [tech(3, 2), reach('确认非盟友文明目标', enemy !== undefined || !!w.defeated.length, survey)],
        ...transit(
          'attack',
          enemy === undefined ? fleet : flight('预览远征航线', 'contact', enemy, 'attack'),
        ),
      },
    ]),
    track('diplo', '外交', [
      {
        title: '双向接触',
        text: '向信号源发信或赠送物资。对方回信送达后才能正式交换技术。',
        done: w.achievements.contact || received,
        needs: [],
        next: contact,
      },
      {
        title: '交换技术',
        text: '技术资料送达后获得 90 科研，并取得飞升所需的星际数据。',
        done: !!w.traded.length,
        needs: [reach('收到文明回信', received, contact)],
        price: price('trade'),
        ...transit('trade', trade),
      },
      {
        title: '缔结同盟',
        text:
          '向交换过技术的文明缔约。维持三个盟友三回合可达成星际联盟。现有盟友 ' + w.allies.length + ' 个。',
        done: w.achievements.pact || !!w.allies.length,
        needs: [reach('与可联络文明交换技术', traded !== undefined || !!w.allies.length, trade)],
        price: price('ally'),
        ...transit('ally', pact),
      },
    ]),
    track(
      'intel',
      '情报',
      ['初步解析', '二次解析', '完整解码'].map((title, i) => ({
        title,
        done: w.decode > i,
        needs: i ? [reach('完成前 ' + i + ' 段解码', w.decode >= i, intel)] : [],
        text: '天苑四脉冲已还原 ' + w.decode + ' / 3 段。前往情报面板投入资源，或免费手动调谐信号。',
        price: price('decode'),
        next: w.decode === i ? { tune: true, label: '手动调谐 · 免费' } : intel,
      })),
    ),
    scansTrack,
    relics,
    defenses,
  ]
}
