// Turns a picture into one for a card: the game's pixel size, and one palette for all of them. Usage: pnpm card <ffmpeg> <picture> <skill id>
// How to ask for a picture that goes with the others is in docs/cards.md.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [ffmpeg, picture, id] = process.argv.slice(2)
if (!id) throw new Error('Usage: pnpm card <ffmpeg> <picture> <skill id>')
const PALETTE = '08060f 110d1f 1b1630 282044 3a2d5c 514070 6f5a8c 8f7fae c3b6d6 2a0e1a 4b1522 74222a a2382c d3562d f38335 ffb24c ffdb7c fff7d2 2b1b27 452a33 673f42 91594c bc8362 e2b58c 14213c 22395a 38597c 5f8ba3 a6d0d0 2f86a8 4fc9ea 7fd0ff d4f8ff 0a2a33 0f4a4e 17786f 2fe0c0 a4f7e2 5b4312 9a7420 ffd257 1a1712'.split(' ')
const dir = mkdtempSync(join(tmpdir(), 'husk-card-'))
try {
  const all = Array.from({ length: 256 }, (_, i) => PALETTE[i] ?? PALETTE[0])
  writeFileSync(join(dir, 'palette.ppm'), `P3 16 16 255\n${all.map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)).join(' ')).join('\n')}\n`)
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', picture, '-i', join(dir, 'palette.ppm'), '-filter_complex',
    "[0]crop='min(iw,ih*2/3)':'min(ih,iw*3/2)',scale=256:384:flags=area[a];[a][1]paletteuse=dither=bayer:bayer_scale=3:new=0", '-frames:v', '1', `src/app/cards/${id}.png`], { stdio: 'inherit' })
} finally { rmSync(dir, { recursive: true }) }
