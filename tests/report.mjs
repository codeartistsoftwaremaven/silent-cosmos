import { writeFileSync } from 'node:fs'
const endings = {
  survive: '寂静永存',
  contact: '群星回响',
  ascend: '科技飞升',
  lighthouse: '长夜灯塔',
  alliance: '星际联盟',
  nomad: '流浪星海',
  reborn: '文明延续',
  dominate: '银河霸主',
  lost: '最后的回声',
}
const peoples = ['探索者', '清除者', '守望者', '贸易者', '隐匿者']
const won = (r) => r.ending !== 'lost'
const sum = (a) => a.reduce((x, y) => x + y, 0)
const avg = (a) => (a.length ? (sum(a) / a.length).toFixed(1) : '—')
const pct = (n, d) => (d ? ((n * 100) / d).toFixed(2) + '%' : '—')
const median = (a) => {
  if (!a.length) return '—'
  const b = a.slice().sort((x, y) => x - y)
  return (b[Math.floor((b.length - 1) / 2)] + b[Math.floor(b.length / 2)]) / 2
}
export function report(dir, { n, first = 1, rows, strategies }) {
  const groups = strategies.map((_, i) => rows.filter((g) => g.index === i))
  if (
    groups.some(
      (g) => g.length !== n || g.some((r, i) => r.seed !== i + first || !Object.hasOwn(endings, r.ending)),
    )
  )
    throw Error('实验种子缺失、顺序错误或未知结局')
  const name = (i) => strategies[i].name
  const count = (g) => g.filter(won).length
  const attacks = (g) => g.map((r) => r.first).filter((v) => v !== null)
  const years = (g) => g.map((r) => r.year)
  const wars = sum(rows.map((r) => r.wars)),
    attacked = attacks(rows),
    total = rows.length
  const lines = ['# 寂静星海 3.2 · 平衡实验', '']
  const add = (...l) => lines.push(...l, '')
  const table = (header, body) =>
    add(
      ...[header, header.map((_, i) => (i ? '---:' : '---')), ...body].map(
        (row) => '| ' + row.join(' | ') + ' |',
      ),
    )
  add(
    '完整战役从 2400 年开始，' +
      strategies.length +
      ' 种固定策略各运行种子 ' +
      first +
      ' 至 ' +
      (first + n - 1) +
      '，共 **' +
      total +
      ' 局、' +
      sum(rows.map((r) => r.turns)) +
      ' 回合**。各组以所选起源的初始资源开始，采用公开信息决策。把除「最后的回声」外的结局都计为存活。各策略等权，这一混合样本包含大量故意消极的控制组，不能推算真人胜率。',
  )
  add(
    '## 主动侦察',
    '侦察按至少有一架侦察器抵达玩家领地的局数统计。猎杀舰队按敌方发射次数统计，包含尚未抵达的舰队。干扰组在发现侦察器后尝试支付干扰费用，承受 30 点暴露度和脉冲被截获的风险。其余预案和科技与配对组相同。各组收到舰队警告时均尝试轨道拦截。',
  )
  table(
    ['策略', '遇到侦察的局数', '猎杀舰队出动次数', '存活局数', '平均行动回合'],
    groups.flatMap((g, i) =>
      ['按预报双科', '按预报双科＋干扰', '预报避难城', '预报避难城＋干扰', '按预报飞升', '援助外交'].includes(
        name(i),
      )
        ? [
            [
              name(i),
              g.filter((r) => r.scouts).length,
              sum(g.map((r) => r.hunts)),
              count(g),
              avg(g.map((r) => r.active)),
            ],
          ]
        : [],
    ),
  )
  add(
    '## 飞升与大过滤器',
    '推迟组从首次满足启动条件起等 100 年再尝试启动，仍需支付十期费用。只有标明熄星、击穿或专属科技的组会主动应对大过滤器。提前结束不计为化解危机。核验组等回报再接纳或拒绝，其他求救组直接执行对应选择。',
  )
  table(
    ['策略', '存活', '飞升', '遭打击局数', '完整化解危机', '接纳批次', '文明间战争次数'],
    groups.flatMap((g, i) =>
      i < 55 && ![29, 47, 49, 54].includes(i)
        ? []
        : [
            [
              name(i),
              count(g),
              g.filter((r) => r.ascended).length,
              attacks(g).length,
              g.filter((r) => r.resolved).length,
              sum(g.map((r) => r.rescued)),
              sum(g.map((r) => r.wars)),
            ],
          ],
    ),
  )
  if (first === 1 && n >= 100) {
    add('## 同种子对照')
    add(
      '旧版基线来自 1.9.0 的 d7bfcc1。两版各取种子 1 至 100，开局后仅按指定顺序研究，忽略所有提案，不再干预。首行保留默认通信状态，其余各行选择静默。',
    )
    table(
      ['开局与科技', '旧版存活 / 100', '新版存活 / 100', '新版平均结束年份'],
      [
        [0, 0],
        [1, 0],
        [2, 92],
        [7, 99],
        [12, 100],
        [23, 71],
        [24, 86],
      ].map(([i, old]) => {
        const g = groups[i].slice(0, 100)
        return [name(i), old, count(g), avg(years(g))]
      }),
    )
  }
  add(
    '前 25 种策略包含开局对照、六项单科和十五种双科。下面的存续收益取相同种子下相对「静默等待」的结束年差。此组不主动追求提前胜利，平均年差能反映被淘汰推迟了多久。',
  )
  table(
    ['仅研究一项', '平均增减年数', '存活率', '平均完成等级'],
    groups
      .slice(2, 8)
      .map((g, i) => [
        name(i + 2),
        avg(g.map((r, j) => r.year - groups[1][j].year)),
        pct(count(g), n),
        avg(g.map((r) => r.levels[i])),
      ]),
  )
  add('## 预案、战术与外交')
  add(
    '按同一张星图配对，比较哪一方单独存活。两种策略都活或都失守时归入同列。前四组比较预案和设施的作用，其他组展示成套策略的差异。每局只有一名玩家，不能据此推断多人对战胜负。',
  )
  table(
    ['甲 / 乙', '仅甲存活', '仅乙存活', '都存活', '都失守'],
    [
      [27, 47],
      [30, 48],
      [29, 49],
      [27, 34],
      [33, 45],
      [38, 39],
      [41, 42],
      [31, strategies.findIndex((s) => s.active === 'relief')],
      [51, 52],
      [47, 53],
      [35, 36],
      [49, 66],
      [49, 57],
      [55, 56],
      [58, 59],
      [60, 61],
    ].map(([i, j]) => {
      const a = [0, 0, 0, 0]
      groups[i].forEach((r, s) => {
        a[(won(r) ? 1 : 0) + (won(groups[j][s]) ? 2 : 0)]++
      })
      return [name(i) + ' / ' + name(j), a[1], a[2], a[3], a[0]]
    }),
  )
  add(
    '「双科避难」固定加固避难所。「按预报」依照磁暴、碎星雨、通信风暴切换预案。飞升组还会测绘、建设能源设施和观测站、殖民、研究六科并建造采能环。方舟组会安装水培舱。提案组分别按第一个和第二个方案行事，具体选项随事件变化。',
  )
  add('## 结局与威胁')
  table(
    ['结局', '局数', '占比', '平均结局年'],
    Object.entries(endings).map(([id, title]) => {
      const g = rows.filter((r) => r.ending === id)
      return [title, g.length, pct(g.length, total), avg(years(g))]
    }),
  )
  add(
    '人类首次遇袭按敌方打击或劫掠实际抵达年统计，含成功护航。' +
      attacked.length +
      ' 局遇袭，首次遇袭中位年份为 ' +
      median(attacked) +
      '。其余 ' +
      (total - attacked.length) +
      ' 局结束时尚未遇袭。AI 文明母星之间发生 ' +
      wars +
      ' 次实际交战，平均每百局 ' +
      ((100 * wars) / total).toFixed(1) +
      ' 次，' +
      pct(rows.filter((r) => r.wars > 0).length, total) +
      ' 的对局至少发生一次。阵营会战另行结算。',
  )
  const failed = rows.filter((r) => !won(r))
  add('人类失守按最后十年最近一条相关警报的文本近似归类。多种伤害同回合发生时存在误差。')
  table(
    ['失守时的警报', '局数', '占全部失守'],
    [...new Set(failed.map((r) => r.cause))].map((c) => {
      const k = failed.filter((r) => r.cause === c).length
      return [c, k, pct(k, failed.length)]
    }),
  )
  add('## 文明寿命与覆灭原因')
  add(
    '按 2400 年起算，仍存续的文明在对局结束时停止观察。平均观察年数含这些截尾样本，不能视为完整寿命。已覆灭者另列平均存续年数，原因按引擎记载的母星陷落事件统计。',
  )
  table(
    ['文明', '结束时存续', '平均观察年数', '已覆灭者平均年数', '文明战争', '人类远征', '大过滤器'],
    peoples.map((p, i) => {
      const dead = rows.map((r) => r.deaths[i]).filter(Boolean)
      return [
        p,
        pct(total - dead.length, total),
        avg(rows.map((r) => (r.deaths[i]?.[0] ?? r.year) - 2400)),
        avg(dead.map((d) => d[0] - 2400)),
        ...['文明战争', '人类远征', '大过滤器'].map((k) => dead.filter((d) => d[1] === k).length),
      ]
    }),
  )
  add('## 各策略达成的结局', '以下为每种策略的实际局数。提前结束和守到 3000 年的结果分列统计。')
  table(
    ['策略', ...Object.values(endings)],
    groups.map((g, i) => [
      name(i),
      ...Object.keys(endings).map((k) => g.filter((r) => r.ending === k).length),
    ]),
  )
  add('## 各策略明细')
  add(
    '指令数按引擎接受的行动计算，含开局选择。活跃回合至少下达一次指令。空闲年数为每局最长连续无操作回合数乘十。三列均为局均值，可用于识别长时间只需推进的策略，不能衡量真实决策质量。首袭列只取遇袭局的中位年份。',
  )
  table(
    [
      '策略',
      '存活',
      '存活率',
      '结束年均值',
      '指令数',
      '活跃回合',
      '空闲年数',
      '遇袭局',
      '首袭年',
      'AI 交战/局',
    ],
    groups.map((g, i) => [
      name(i),
      count(g),
      pct(count(g), n),
      avg(years(g)),
      ...['actions', 'active', 'idle'].map((k) => avg(g.map((r) => r[k]))),
      attacks(g).length,
      median(attacks(g)),
      avg(g.map((r) => r.wars)),
    ]),
  )
  add(
    '## 复现',
    '',
    '从源码根目录运行 `npm ci` 和 `npm run balance -- ' +
      n +
      ' 4 ' +
      first +
      '`。后两个数字分别为线程数和起始种子。逐局结果和本报告输出到 `.work/lab-' +
      n +
      (first === 1 ? '' : '-from-' + first) +
      '/runs.json` 与 `report.md`。策略在 `tests/strategies.ts` 中，汇总规则在 `tests/report.mjs` 中。每局独立启动，按策略和种子排序。实验按引擎和策略构建产物校验缓存，同一构建下已完成的星图可直接复用。',
  )
  writeFileSync(dir + '/report.md', lines.join('\n'))
}
