// Serves the live build, collects notes from the game and passes messages between two players. `live` is a symlink that release.mjs moves.
import { appendFile, mkdir, readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'
import { relay } from './relay.mjs'

export const HOME = process.env.HUSK_HOME || join(homedir(), '.local/share/husk')
const TYPES = { '.wasm': 'application/wasm', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' }

/** Handles POST /notes. Shared with the dev server. */
export async function notes(req, res, next) {
  if (req.url !== '/notes' || req.method !== 'POST') return next()
  try {
    let body = ''
    for await (const chunk of req) if ((body += chunk).length > 20_000) throw new Error('too long')
    const note = JSON.parse(body)
    await mkdir(HOME, { recursive: true })
    await appendFile(join(HOME, 'notes.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...note }) + '\n')
    res.writeHead(204).end()
  } catch {
    res.writeHead(400).end()
  }
}

export function serve(root, port) {
  return new Promise((ready) => {
    const s = createServer((req, res) => notes(req, res, async () => {
      try {
        const base = await realpath(root)
        const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
        const file = join(base, path.endsWith('/') ? 'index.html' : path)
        if (!file.startsWith(base + sep)) throw new Error('outside')
        const data = await readFile(file)
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache' }).end(data)
      } catch {
        res.writeHead(404).end('Not found')
      }
    }))
    relay(s)
    s.listen(port, () => ready(s))
  })
}
if (import.meta.main) await serve(join(HOME, 'live'), Number(process.env.PORT) || 5180)
