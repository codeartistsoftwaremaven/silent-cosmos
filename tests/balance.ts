import { advance, createGame, decide, issue, type Game } from '../src/engine/simulation'
import { develop, project } from '../src/engine/campaign'

const strategies = {
  watch: (g: Game) => g,
  shelter: (g: Game) => develop(develop(g, 0), 5),
  broadcast: (g: Game, t: number) => issue(g, 'signal', 1 + (t % 99)),
  contact: (g: Game, t: number) => {
    if (!t) return issue(issue(g, 'signal', 1), 'silence')
    return develop(develop(g, 0), 5)
  },
  science: (g: Game) => {
    if (!g.human.plants) g = issue(g, 'plant')
    const target = g.stars.find((s) => s.id && g.known[s.id]?.tech === 0)
    if (target && !g.world.colonies.length) g = project(g, 'colony', target.id)
    if (g.human.stations < 2) g = issue(g, 'station')
    for (const i of [2, 0, 5, 4, 1, 3]) g = develop(g, i)
    return project(project(g, 'dyson', 0), 'ascend', 0)
  },
}
let turns = 0
for (const [name, decideTurn] of Object.entries(strategies)) {
  const endings: Record<string, number> = {}
  for (let seed = 1; seed <= 20; seed++) {
    let g = decide(createGame(seed, true), 'ignore')
    for (let t = 0; g.year < 3000 && !g.ending; t++) {
      g = advance(g.resumeYear ? g : decideTurn(g, t))
      for (const n of Object.values(g.human)) {
        if (typeof n === 'number' && (n < 0 || !Number.isFinite(n))) throw Error('Invalid resource')
      }
      turns++
    }
    if (!g.ending) throw Error('No ending')
    endings[g.ending] = (endings[g.ending] ?? 0) + 1
  }
  console.log(name, endings)
}
console.log('turns', turns)
