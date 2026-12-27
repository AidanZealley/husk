// Two browsers play a dive together through the real server, with bots at the keys: `pnpm online [folder] [there and back in ms] [whole|slow]`, after pnpm build.
// `slow` gives the friend a browser without the JavaScript optimiser, which matches Aidan's MacBook, and says what a frame costs them in a crowd.
// Each has a profile of its own. The folder receives a picture of what both see at every turn.
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
const notes = (process.env.HUSK_HOME = await mkdtemp(join(tmpdir(), 'husk-'))) // keep the bots' dives away from real players' notes
const { serve } = await import('./server.mjs')

const [folder, trip = '80', more] = process.argv.slice(2)
const [whole, slow] = [more === 'whole', more === 'slow']
if (folder) await mkdir(folder, { recursive: true })
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
// `AT` plays against a server that is already there, such as the public copy's `pnpm public try`.
const server = process.env.AT ? null : await serve(process.env.DIST ?? 'dist', 0)
const open = (...flags) => chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl', ...flags] })
const browser = await open()
const theirs = slow ? await open('--js-flags=--jitless') : browser
let failed = false
let theirLink = ''
const ok = (name, pass, info = '') => { console.log(pass ? 'PASS' : 'FAIL', name, info); failed ||= !pass }
const home = process.env.AT ?? `http://localhost:${server.address().port}/`
const bad = `lag=${trip},${Math.round(trip / 5)},0.01`
const errors = []

/** A person with a browser of their own. */
async function person(name, browser) {
  const context = await browser.newContext({ viewport: { width: 800, height: 450 } })
  context.setDefaultTimeout(20_000)
  await context.addInitScript(() => { if (!localStorage.getItem('husk.settings')) localStorage.setItem('husk.settings', JSON.stringify({ rows: 216, volume: 0 })) })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(`${name}: ${m.text()}`) })
  return page
}
const ready = (page) => page.waitForFunction(() => window.husk?.save())
const state = (page) => page.evaluate(() => {
  const { net } = husk.friend() ?? {}
  const run = husk.run()
  return { mode: husk.mode(), area: run.area.id, seed: run.seed, time: run.time, kills: run.kills, foes: run.foes.length, heroes: run.heroes.map(({ x, z, hp, loadout, action }) => ({ x, z, hp, weapon: loadout.weapon, action: action.kind })),
    taken: net?.taken.length, made: net?.made, found: husk.save().profile.now.found?.map((f) => f.id), line: document.querySelector('#line').textContent, leads: net?.leads(performance.now()) }
})
const both = async () => Promise.all([state(a), state(b)])
let n = 0
async function shoot(name) {
  if (!folder) return
  for (const [who, page] of [['leader', a], ['friend', b]]) await page.screenshot({ path: join(folder, `${String(n).padStart(2, '0')}-${name}-${who}.png`) })
  n++
}
const until = async (what, seconds = 20) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) { const got = await what(); if (got) return got; await new Promise((r) => setTimeout(r, 200)) }
  return null
}

/** One opens the inventory, and each loads the page again in the middle of a fight. */
async function comeAndGo() {
  // Each pauses in turn, and the other resumes.
  for (const [from, to, who] of [[a, b, 'leader'], [b, a, 'friend']]) {
    await from.keyboard.press('Escape')
    ok(`the ${who} pauses it for both`, !!(await until(async () => (await state(to)).mode === 'paused')))
    await to.waitForTimeout(500)
    const times = (await both()).map((s) => s.time)
    await to.waitForTimeout(1000)
    ok('and it stands still', (await both()).every((s, i) => s.time === times[i]), (await state(to)).line)
    await shoot(`paused-by-${who}`)
    await to.evaluate(() => document.querySelector('#resume').click())
    ok('and the other resumes it for both', !!(await until(async () => (await both()).every((s, i) => s.mode === 'playing' && s.time > times[i]))))
  }
  // The friend opens the inventory, and the fight goes on.
  await b.evaluate(() => document.querySelector('#hud .open-inventory').click())
  await b.waitForTimeout(1500)
  const busy = await state(a)
  ok('with the inventory open a bot plays for them', busy.line.includes('busy') && (await state(b)).mode === 'inventory', busy.line)
  const before = (await state(b)).time
  await b.waitForTimeout(1000)
  ok('and the run goes on behind it', (await state(b)).time > before + 0.5)
  await shoot('inventory')
  await b.evaluate(() => document.querySelector('#inventory .leave').click())

  // The friend loads the page again.
  await b.reload()
  await ready(b)
  ok('after a reload the friend is back by themselves', !!(await until(async () => { const [p, q] = await both(); return q.mode === 'playing' && q.made === p.made })), (await state(b)).line)
  await b.evaluate(() => husk.hand(0.9))
  await until(async () => (await state(b)).mode === 'playing' && (await state(b)).heroes.length === 2)

  // The leader does, and has to be given the dive by the friend.
  const then = await state(a)
  await a.reload()
  await ready(a)
  const back = await until(async () => { const s = await state(a); return s.mode === 'playing' && s.made === then.made && s })
  ok('after a reload the leader has the dive back from the friend', back && back.time >= then.time - 1, back && `${then.time.toFixed(1)} s, then ${back.time.toFixed(1)} s`)
  await a.waitForTimeout(1500)
  const [r, s] = await both()
  ok('and leads again', r.leads && !s.leads && Math.abs(r.time - s.time) < 1.5)
  await shoot('back')
}
/** What following costs the friend in the first real crowd: the frame, the part of it that keeps the run, and everything else their page does. */
async function weigh() {
  await a.evaluate(() => { husk.settings.tune.enemyDamage = 0 })
  await until(() => b.evaluate(() => { const r = husk.run(); return r.foes.filter((f) => r.groups[f.group].kind === 'awake').length > 30 }), 60)
  const cdp = await b.context().newCDPSession(b)
  await cdp.send('Performance.enable')
  const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value
  const [from, then] = [await busy(), Date.now()]
  const cost = await b.evaluate(async () => {
    const { net } = husk.friend()
    const took = []
    const real = net.advance
    const truths = new Set()
    let foes = 0
    net.advance = function (...x) {
      // The bot at the keys is no part of it.
      let bot = 0
      const { read } = x[2]
      x[2].read = (run) => { const t = performance.now(); try { return read(run) } finally { bot += performance.now() - t } }
      const t = performance.now()
      const events = real.apply(this, x)
      took.push(performance.now() - t - bot)
      truths.add(net.guess?.world?.tick ?? net.truth?.tick)
      foes += husk.run().foes.length
      return events
    }
    husk.frames()
    await new Promise((done) => setTimeout(done, 15_000))
    delete net.advance
    took.sort((p, q) => p - q)
    const at = (q) => took[Math.floor(took.length * q)].toFixed(1)
    return { ...husk.frames(), run: `${at(0.5)}, p95 ${at(0.95)}, p99 ${at(0.99)}, worst ${took.at(-1).toFixed(1)} ms`, truths: (truths.size / 15).toFixed(1), foes: (foes / took.length).toFixed(0) }
  })
  const share = ((await busy()) - from) / (Date.now() - then) * 100000
  console.log(`the friend's frame: script ${cost.script} ms, p95 ${cost.script95} | keeping the run ${cost.run} | ${cost.truths} truths a second | gap ${cost.gap} ms, p95 ${cost.gap95}, p99 ${cost.gap99} | page busy ${share.toFixed(0)}% of the time | ${cost.foes} foes`)
}
/** From the way in to the way out, and into the next. It takes about two minutes. */
async function wholeDive() {
  const areas = new Set()
  // The friend goes home with what there is so far, and comes back by the same link. At the end both must have the same, and all of it once.
  ok('something is found', !!(await until(async () => (await both()).every((s) => s.taken > 0), 90)))
  await b.evaluate(() => document.querySelector('#options .to-camp').click())
  ok('the friend is at home', !!(await until(() => b.evaluate(() => husk.save().profile.now.kind !== 'dive'))))
  await b.goto(theirLink)
  await b.reload()
  await ready(b)
  await b.click('#join')
  ok('and is brought back into the dive', !!(await until(async () => { const [p, q] = await both(); return q.mode === 'playing' && q.made === p.made })))
  await b.evaluate(() => husk.hand(0.9))
  const end = await until(async () => {
    const [p, q] = await both()
    areas.add(p.area)
    return ['done', 'dead'].includes(p.mode) && ['done', 'dead'].includes(q.mode) && [p, q]
  }, 240)
  await shoot('end')
  const now = await both()
  ok('both come to the end of the dive', !!end && end[0].mode === end[1].mode, `${now.map((s) => s.mode)} after ${now[0].time.toFixed(0)} s, ${[...areas]}`)
  ok('they went down into the dungeon and came back up', areas.size === 4, `${areas.size} areas`)
  ok('both were given the same finds', now[0].taken > 0 && now[0].taken === now[1].taken, `${now.map((s) => s.taken)}`)
  const bags = await Promise.all([a, b].map((p) => p.evaluate(() => { const { now, past, ore, scrap } = husk.save().profile; return JSON.stringify([(now.found ?? past.at(-1).found).map((f) => f.id).sort(), ore, scrap]) })))
  ok('and have them in their own profile', bags[0] === bags[1] && bags[0].length > 10, bags[0].slice(0, 90))
  const open = await Promise.all([a, b].map((p) => p.evaluate(() => husk.save().profile.open.join('+'))))
  ok('beating the region opens the next one for both', end && end[0].mode === 'done' && open.every((o) => o === 'crypt+works'), `${open}`)

  // The friend goes on to their own camp, and is looking at something of the smith's as the next dive begins.
  const spent = await b.evaluate(async () => {
    await husk.camp()
    for (let x = -14; x < 0 && husk.mode() === 'playing'; x++) for (let z = -12; z < 4 && husk.mode() === 'playing'; z++) { Object.assign(husk.run().heroes[0], { x, z }); husk.talk() }
    const { ore, scrap, cores } = husk.save().profile
    return [husk.mode(), ore, scrap, cores]
  })
  // The leader starts another, and the friend is brought along. Then the leader leaves, and the friend plays on.
  await a.evaluate(() => document.querySelector('#done .again, #dead .again').click())
  ok('the next dive brings the friend along', !!(await until(async () => { const [p, q] = await both(); return p.seed !== now[0].seed && q.seed === p.seed && q.mode === 'playing' })))
  const kept = await b.evaluate(() => { const { ore, scrap, cores } = husk.save().profile; return [ore, scrap, cores] })
  ok('out of the smith\'s hands, with nothing spent', spent[0] === 'crafting' && `${spent.slice(1)}` === `${kept}` && await b.evaluate(() => document.querySelector('#crafting').getBoundingClientRect().width === 0), `${spent}, then ${kept}`)
  await a.evaluate(() => document.querySelector('#options .home').click())
  ok('leaving is heard', !!(await until(async () => (await state(b)).line.includes('gone'))))
  const left = (await state(b)).time
  await b.waitForTimeout(2000)
  ok('and the friend plays on with a bot', (await state(b)).time > left + 1 && (await state(b)).leads)
  await shoot('alone')
}

const [a, b] = [await person('leader', browser), await person('friend', theirs)]
try {
  await a.goto(`${home}?online&${bad}`)
  await ready(a)
  await a.click('#friend')
  await a.waitForSelector('#make-link')
  await shoot('make')
  await a.click('#make-link')
  const link = await a.inputValue('#link')
  ok('the link names a room', /#play=[\w-]{22}$/.test(link))
  theirLink = link.replace('/#', `/?${bad}#`)
  await b.goto(theirLink)
  await ready(b)
  await b.waitForSelector('#join')
  // Another weapon, so that it can be seen whose is whose.
  await b.evaluate(() => { husk.settings.tune.moveSpeed = 9.9; husk.wear({ arms: { weapon: 'houndstooth', gun: 'scent' }, look: husk.outfit('hound').look }) })
  await shoot('invited')
  await b.click('#join')
  ok('the leader hears that the friend is there', !!(await until(async () => (await state(a)).line.startsWith('Your friend is here'))), (await state(a)).line)
  await shoot('waiting')

  // From here on bots play, because nobody else is here.
  await b.evaluate(() => husk.hand(0.9))
  await a.evaluate(async (whole) => {
    Object.assign(husk.settings.tune, { enemyDamage: 0.3 }, whole && { enemyDamage: 0.1, damage: 4, boltDamage: 4, partnerCrowd: 1, crowd: 0.4, partnerElites: 1, moveSpeed: 9 })
    await husk.dive('delve', 0.9, whole, true)
  }, whole)
  ok('both are in the same place', !!(await until(async () => { const [p, q] = await both(); return p.mode === 'playing' && q.mode === 'playing' && p.seed === q.seed && p.area === q.area })), JSON.stringify((await both()).map((s) => [s.mode, s.area])))
  await a.waitForTimeout(6000)
  const [p, q] = await both()
  ok('two heroes, with the weapons of their owners, on both', [p, q].every((s) => s.heroes.length === 2 && s.heroes[1].weapon === 'heavy' && s.heroes[0].weapon === 'sword'))
  ok('it moves for both', p.time > 4 && Math.abs(p.time - q.time) < 1.5, `${p.time.toFixed(1)} s and ${q.time.toFixed(1)} s`)
  ok('the sliders are the leader\'s', (await b.evaluate(() => husk.friend().net.tune.moveSpeed)) < 9.5)
  await shoot('fight')

  if (whole) await wholeDive()
  else if (slow) await weigh()
  else await comeAndGo()
} catch (e) {
  ok('nothing went wrong on the way', false, e.message.split('\n')[0]); console.log(JSON.stringify(await both().catch(() => null))?.slice(0, 1500)); await shoot('wrong').catch(() => {})
}
ok('no errors on either page', !errors.length, errors.slice(0, 5).join('\n'))
await Promise.all([browser.close(), theirs.close()])
server?.close()
await rm(notes, { recursive: true })
process.exit(failed ? 1 : 0)
