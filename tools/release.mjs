// Checks main, builds it, tests the build in a browser, then points the live link at it.
import { execFile, execFileSync } from 'node:child_process'
import { cp, mkdir, readdir, rename, rm, stat, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { HOME } from './server.mjs'

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()
if (git('branch', '--show-current') !== 'main') throw new Error('Release from main')
if (git('status', '--porcelain')) throw new Error('Commit or stash changes first')

const run = async (...a) => {
  const t = Date.now()
  await promisify(execFile)('pnpm', a, { maxBuffer: 1e8 }).catch((e) => { console.error(e.stdout, e.stderr); throw new Error(`${a.join(' ')} failed`) })
  console.log(`ok ${a.join(' ')} (${((Date.now() - t) / 1000).toFixed(1)}s)`)
}
await Promise.all([run('check'), run('test'), run('build').then(() => run('smoke')).then(() => run('saves'))])

const releases = join(HOME, 'releases')
const name = `${Date.now()}-${git('rev-parse', '--short', 'HEAD')}`
await mkdir(releases, { recursive: true })
await cp('dist', join(releases, name), { recursive: true })
// Renaming a symlink over another is atomic, so a player never loads half a build.
await rm(join(HOME, 'next'), { force: true })
await symlink(join(releases, name), join(HOME, 'next'))
await rename(join(HOME, 'next'), join(HOME, 'live'))
for (const old of (await readdir(releases)).sort().slice(0, -10)) if ((await stat(join(releases, old))).isDirectory()) await rm(join(releases, old), { recursive: true })
console.log('live:', name)
