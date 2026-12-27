// Checks this branch, builds the public copy and puts it on Cloudflare: `pnpm public`. `pnpm public try` builds and serves it here instead.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const trying = process.argv[2] === 'try'
const run = (...a) => execFileSync('pnpm', a, { stdio: 'inherit', env })
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' }
if (!trying) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()
  if (git('branch', '--show-current') !== 'public-online') throw new Error('Publish from public-online')
  if (git('status', '--porcelain')) throw new Error('Commit or stash changes first')
  // The login stays outside the repository, which is public.
  const kept = (name) => readFileSync(join(homedir(), '.config/husk', name), 'utf8').trim()
  Object.assign(env, { CI: 'true', CLOUDFLARE_API_TOKEN: kept('cloudflare-token'), CLOUDFLARE_ACCOUNT_ID: kept('cloudflare-account').split('=')[1] })
  run('check')
  run('test')
}
run('exec', 'vite', 'build', '--mode', 'public', '--outDir', 'dist-public')
writeFileSync('dist-public/_headers', '/assets/*\n  Cache-Control: max-age=31536000, immutable\n')
run('exec', 'wrangler', ...(trying ? ['dev', '--port', process.env.PORT || '8799'] : ['deploy']), '-c', 'public-online/wrangler.jsonc')
