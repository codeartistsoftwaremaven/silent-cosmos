import { report as writeReport } from './report.mjs'
import { buildSync } from 'esbuild'
import { availableParallelism } from 'node:os'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const require = createRequire(import.meta.url)
if (!isMainThread) {
  const { play, strategies } = require(workerData.file)
  for (
    let seed = workerData.first + workerData.start - 1;
    seed < workerData.first + workerData.n;
    seed += workerData.workers
  ) {
    const path = workerData.cache + '/' + seed + '.json'
    if (existsSync(path)) {
      parentPort.postMessage(JSON.parse(readFileSync(path, 'utf8')))
      continue
    }
    const batch = strategies.map((_, i) => play(seed, i))
    writeFileSync(path + '.tmp', JSON.stringify(batch))
    renameSync(path + '.tmp', path)
    parentPort.postMessage(batch)
  }
} else {
  const n = Number(process.argv[2] ?? 200)
  const first = Number(process.argv[4] ?? 1)
  const workers = Math.min(n, Number(process.argv[3] ?? Math.min(8, Math.max(1, availableParallelism() - 2))))
  if (![n, workers, first].every((x) => Number.isSafeInteger(x) && x > 0)) throw Error('参数应为正整数')
  const dir = resolve('.work/lab-' + n + (first === 1 ? '' : '-from-' + first))
  mkdirSync(dir, { recursive: true })
  const file = dir + '/engine.cjs'
  buildSync({ entryPoints: ['tests/strategies.ts'], bundle: true, platform: 'node', outfile: file })
  const cache = dir + '/' + createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16)
  mkdirSync(cache, { recursive: true })
  const { strategies } = require(file)
  const rows = [],
    total = n * strategies.length
  console.log('实验', strategies.length, '种策略 ×', n, '个种子，共', total, '局，线程', workers)
  await Promise.all(
    Array.from(
      { length: workers },
      (_, i) =>
        new Promise((done, fail) => {
          const w = new Worker(new URL(import.meta.url), {
            workerData: { file, cache, n, workers, first, start: i + 1 },
          })
          w.on('message', (batch) => {
            rows.push(...batch)
            if (rows.length % (strategies.length * 20) === 0) console.log('已完成', rows.length)
          })
          w.on('error', fail)
          w.on('exit', (code) => (code ? fail(Error('线程中断')) : done()))
        }),
    ),
  )
  if (rows.length !== total) throw Error('缺少结果')
  rows.sort((a, b) => a.index - b.index || a.seed - b.seed)
  const report = { n, first, strategies, rows }
  writeFileSync(dir + '/runs.json', JSON.stringify(report))
  writeReport(dir, report)
  const output = strategies.map((s, i) => {
    const group = rows.slice(i * n, i * n + n)
    return s.name + ' ' + group.filter((g) => g.ending !== 'lost').length + '/' + n
  })
  console.log(
    '总回合',
    rows.reduce((a, b) => a + b.turns, 0),
  )
  console.log(output.join('　'))
  console.log(dir + '/runs.json', dir + '/report.md')
}
