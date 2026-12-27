import '@fontsource/jersey-10/latin.css'
import * as THREE from 'three'
import { Controls } from '../app/input'
import { el } from '../app/page'
import { loadSettings } from '../app/settings'
import { CampMark } from '../render/camp'
import { buildModels } from '../render/foes'
import { roots } from '../render/foes/dress'
import { outfit } from '../render/gear/look'
import { HeroView } from '../render/hero'
import { toon } from '../render/materials'
import { impact, newBody, pose } from '../render/moves'
import { Pipeline, PLAY_HEIGHT } from '../render/pipeline'
import { lit } from '../render/temper'
import { F, R } from '../render/view'
import { middle } from '../sim/area'
import { dist, type Vec } from '../sim/math'
import { newRun, STEP, type Run } from '../sim/run'
import { open } from '../sim/space'
import { step } from '../sim/step'
import { height, type Home, type Layout, nexus, RISE } from './plans'
import { dress } from './scenery'
import './walk.css'

/** Intersect a finger's sight line with each possible tread or its riser, nearest first. The usual
 * flat projection is still useful over empty space, at the level of the camera target. */
function camera(canvas: HTMLCanvasElement, { id, plan, area }: Home) {
  const top = Math.round(Math.max(...plan.solid.map((_, i) => height(id, middle(plan, i)))) / RISE)
  class WalkView extends Pipeline {
    override ground(x: number, y: number, focus: THREE.Vector3, out: THREE.Vector3) {
      const base = super.ground(x, y, focus, out).clone()
      for (let i = top; i >= 0; i--) {
        out.copy(base).addScaledVector(F, (i * RISE) / F.y)
        if (open(area, out) && height(id, out) >= i * RISE) return out
      }
      return out.copy(base).addScaledVector(F, focus.y / F.y)
    }
  }
  return new WalkView(canvas)
}

/** Use the ordinary joint poses, with one translation under each dummy for the steps. */
function yard(scene: THREE.Scene, run: Run, ground: (at: Vec) => number) {
  const model = buildModels({ color: '#917357', glow: '#ffc87c', outfit: roots }, ['dummy']).dummy
  const material = toon()
  material.vertexColors = true
  return run.foes.map((foe) => {
    const body = newBody(foe, 'dummy', model.parts.length)
    const base = new THREE.Group()
    scene.add(base)
    model.parts.forEach(({ geometry }, i) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      mesh.matrix = body.shown[i]
      base.add(mesh)
    })
    return {
      hit() {
        for (const e of run.events) if (e.type === 'hit' && e.id === foe.id) impact(body, e.blow, e.dx, e.dz)
      },
      draw(dt: number) {
        base.position.y = ground(foe)
        pose(body, foe, model, run.time, dt, 1)
      },
    }
  })
}

function guide(home: Home, works: boolean) {
  const url = (id: string, both: boolean) => '?nexus=' + id + (both ? '&region=works' : '')
  const nav = el('nav')
  for (const id of 'abc') {
    const link = el('a', { href: url(id, works), textContent: id.toUpperCase() })
    if (id === home.id) link.setAttribute('aria-current', 'page')
    nav.append(link)
  }
  nav.append(el('span', { textContent: home.area.name }), el('a', { href: url(home.id, !works), textContent: works ? 'Close Works' : 'Open Works' }))
  const label = el('output')
  document.body.append(nav, label)
  return (at: Vec) => {
    const gate = home.gates.find((g) => dist(g.at, at) < 3.4)
    const person = home.people.find((p) => dist(p.at, at) < 4.4)
    const text = gate?.name ?? (person ? 'The ' + person.id : '')
    if (label.textContent !== text) label.textContent = text
  }
}

export function walk(id: Layout) {
  const works = new URLSearchParams(location.search).get('region') === 'works'
  const home = nexus(id, works)
  const ground = (p: Vec) => height(id, p)
  const canvas = document.querySelector('canvas')!
  document.body.replaceChildren(canvas)
  document.body.dataset.mode = 'nexus'
  document.title = 'Nexus ' + id.toUpperCase() + ' · ' + home.area.name
  const label = guide(home, works)
  const pipe = camera(canvas, home)
  const controls = new Controls(canvas, pipe)
  const settings = { ...loadSettings(), scheme: 'keys' as const }
  const { tune } = settings
  const run = newRun(home.area, 1, tune)
  const hero = run.heroes[0]
  const scene = new THREE.Scene()
  const base = new THREE.Group()
  scene.add(base)
  const view = new HeroView(base, lit)
  const { look, arms } = outfit('leather')
  view.wear(look, arms, settings.build)
  const people = new CampMark(scene)
  people.place(home.people, ground)
  const dummies = yard(scene, run, ground)
  const tick = dress(scene, pipe, home)
  pipe.enabled.mirror = false
  pipe.setRows(540)
  pipe.open(scene, 0, [])
  const focus = new THREE.Vector3(hero.x, ground(hero) + 0.65, hero.z)
  const lead = new THREE.Vector3()
  const depth = new THREE.Vector3(F.x, 0, F.z).normalize()
  let last = performance.now(),
    debt = 0
  function frame(now: number) {
    requestAnimationFrame(frame)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (!document.hasFocus()) return
    controls.poll(tune)
    debt += dt
    while (debt >= STEP) {
      const { move, goto, aim, attack, dash } = controls.read(run, hero, focus, settings)
      step(run, [{ move, goto, aim, attack, dash, shoot: false }], tune)
      for (const dummy of dummies) dummy.hit()
      debt -= STEP
    }
    base.position.y = ground(hero)
    view.pose(hero, run.time, dt, tune.reach)
    for (const dummy of dummies) dummy.draw(dt)
    people.tick(run.time)
    label(hero)
    tick(run.time, hero)
    lead
      .set(hero.x, base.position.y + 0.65, hero.z)
      .addScaledVector(R, controls.look.x * 0.9)
      .addScaledVector(depth, controls.look.y * 0.9 + 1)
    focus.lerp(lead, 1 - Math.exp(-dt * 7))
    const size = Math.max(PLAY_HEIGHT, (10 * innerHeight) / innerWidth)
    if (pipe.view !== size) pipe.zoom(size)
    pipe.render(focus, run.time)
  }
  requestAnimationFrame(frame)
}
