import { report as writeReport } from './report.mjs'
import { buildSync } from 'esbuild'
import { availableParallelism } from 'node:os'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const require = createRequire(import.meta.url)
if (!isMainThread) {
  const { play, strategies } = require(workerData.file)
  for (let seed = workerData.start; seed <= workerData.n; seed += workerData.workers) {
    parentPort.postMessage(strategies.map((_, i) => play(seed, i)))
  }
} else {
  const n = Number(process.argv[2] ?? 200)
  const workers = Math.min(n, Number(process.argv[3] ?? Math.min(8, Math.max(1, availableParallelism() - 2))))
  if (![n, workers].every((x) => Number.isSafeInteger(x) && x > 0)) throw Error('参数应为正整数')
  const dir = resolve('.work/lab-' + n)
  mkdirSync(dir, { recursive: true })
  const file = dir + '/engine.cjs'
  buildSync({ entryPoints: ['tests/strategies.ts'], bundle: true, platform: 'node', outfile: file })
  const { strategies } = require(file)
  const rows = [],
    total = n * strategies.length
  console.log('实验', strategies.length, '种策略 ×', n, '个种子，共', total, '局，线程', workers)
  await Promise.all(
    Array.from(
      { length: workers },
      (_, i) =>
        new Promise((done, fail) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { file, n, workers, start: i + 1 } })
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
  const report = { n, strategies, rows }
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
