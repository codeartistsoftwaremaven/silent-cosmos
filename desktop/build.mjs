import { execFileSync } from 'node:child_process'
import { readFileSync, cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32') throw Error('Windows x64 build host required')
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const ids = process.argv.slice(2)
if (ids.length && (ids.length !== 2 || !ids.every((i) => /^[1-9]\d*$/.test(i) && Number(i) <= 4294967295)))
  throw Error('Expected positive AppID and DepotID')
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
mkdirSync('release', { recursive: true })
const folder = mkdtempSync(resolve('release', 'win-' + version + '-')),
  content = join(folder, 'content')
mkdirSync(content)
cpSync('dist', join(content, 'dist'), { recursive: true })
const exe = join(content, 'SilentCosmos.exe')
const run = (path, args) => execFileSync(path, args, { windowsHide: true, stdio: 'inherit', timeout: 60000 })
run(join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'), [
  '/nologo',
  '/codepage:65001',
  '/target:winexe',
  '/platform:x64',
  '/optimize+',
  '/reference:System.Windows.Forms.dll',
  '/out:' + exe,
  resolve('desktop', 'Launcher.cs'),
])
run(exe, ['--self-test'])
cpSync('desktop/PLAY.txt', join(content, 'PLAY.txt'))
const zip = 'release/Silent-Cosmos-' + version + '-win64.zip'
run('tar.exe', ['-a', '-cf', zip, '-C', content, 'SilentCosmos.exe', 'dist', 'PLAY.txt'])
if (ids.length) {
  const template = readFileSync('desktop/app_build.vdf.in', 'utf8')
  writeFileSync(
    join(folder, 'app_build.vdf'),
    template.replace('@APP@', ids[0]).replace('@DEPOT@', ids[1]).replace('@VERSION@', version),
  )
}
console.log('All desktop assets passed local HTTP checks.', content, zip)
