import * as THREE from 'three'
import { Blocks, foliage, grass } from './build'
import { additive, toon } from './materials'
import { part } from './parts'
import type { Built, World } from './worlds'
import { CampMark } from './camp'
import { roots } from './foes/dress'
import { rng } from './view'
import { CELL, middle } from '../sim/area'
import { dist, type Vec } from '../sim/math'
import { CAMP as area, livingIn, marks, thresholds, tree } from '../sim/camp'
import type { Plan } from '../sim/area'
import { REGION_IDS } from '../sim/regions'

const palette = `08131e 102331 162f3b 172c3b 1c4250 245960 347977 51a799 85d3bb c8f5d4
  101f22 203537 2d4943 3b5948 467449 70a553 a8c96a dde99b
  171b27 242c38 34404b 49565c 647372 899388 a7b19b ccd1b1 fff5d1
  292329 443332 5c4439 855b3f b8814c e7a654 ffd576 fff1aa
  392d41 594566 87687d 4b3422 6d5337 766747 908568 afa88c`.split(/\s+/)
const STONE = '#686e64',
  DARK = '#35454c',
  GOLD = '#daaa58',
  WOOD = '#814e34'
const [pi, half] = [Math.PI, CELL / 2]

const ground = (at: Vec) => area.terrain!.height(at)
const TREAD = area.terrain!.tread
export const nexus: World = {
  foe: { color: '#917357', glow: '#ffc87c', outfit: roots },
  dust: '#dcb575',
  mirrorY: null,
  surface: area,
  build: orchard,
  look: {
    palette,
    sky: '#112936',
    exposure: 1.3,
    bloom: 0.62,
    dither: 0.024,
    vignette: 0.52,
    rays: { color: '#fff4c4', strength: 0.036 },
    rim: '#fff1b5',
  },
}

function orchard(scene: THREE.Scene): Built {
  const plan = area.shape as Plan
  const people = livingIn(area)
  const camp = new CampMark(scene)
  const gates = thresholds.map((at, i) => ({ at, region: REGION_IDS[i], west: i === 1 || i === 3 }))
  const sealed = new Blocks(7), awake = new Blocks(8)
  const random = rng(74)
  const s = new Blocks(12),
    glow = new Blocks(2),
    rock = new Blocks(42)
  const leaves: { p: THREE.Vector3; r: number }[] = []
  const weeds: [number, number, number][] = []
  const lamp = (x: number, y: number, z: number, color: string, power: number, reach = 8) => {
    const light = new THREE.PointLight(color, power, reach, 1.6)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  const sun = new THREE.DirectionalLight('#fff1d1', 1.85)
  sun.position.set(-18, 36, 31)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -29, right: 29, bottom: -29, top: 29, near: 1, far: 94 })
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.026
  scene.add(sun, new THREE.HemisphereLight('#93cbe9', '#668597', 0.9))

  // Shade the underside of the islands into the water.
  const water = toon({
    outline: false,
    after: `
    vec2 p = vec2((vW.x-vW.z)*.707,vW.x+vW.z);
    float swell = fbm(p*vec2(.34,1.24)+vec2(.1,.26)*uTime);
    o = mix(vec3(.005,.015,.029),vec3(.009,.062,.071),smoothstep(.26,.74,swell));
    if (swell>.78) o += vec3(.02,.068,.068);`,
  })
  part(scene, new THREE.PlaneGeometry(140, 140), water, 0, -2.4, 0, [-pi / 2, 0, 0]).castShadow = false
  const bridge = (i: number) => marks[i] === '|' || marks[i] === '-'
  const bush = (x: number, y: number, z: number, r: number) => leaves.push({ p: new THREE.Vector3(x, y, z), r })

  for (const [i, mark] of [...marks].entries()) {
    if (mark === '#') continue
    const p = middle(plan, i)
    const { x, z } = p,
      y = ground(p)
    const wood = bridge(i)
    // Only split a stone across a flight. The continuous face below holds the bank up.
    const alongX = ground({ x: x - 0.6, z }) !== ground({ x: x + 0.6, z })
    const alongZ = ground({ x, z: z - 0.6 }) !== ground({ x, z: z + 0.6 })
    const w = alongX ? TREAD : CELL,
      d = alongZ ? TREAD : CELL
    if (!wood) rock.add(x, (y - 4.15) / 2, z, CELL, y + 2.85, CELL, DARK)
    for (let a = x - half + w / 2; a < x + half; a += w) {
      for (let b = z - half + d / 2; b < z + half; b += d) {
        const h = ground({ x: a, z: b })
        const color = wood ? '#9b7045' : alongX || alongZ ? '#a89b82' : '#70706a'
        rock.add(a, h - 0.63, b, w - 0.034, 1.02, d - 0.034, wood ? WOOD : DARK)
        rock.add(a, h - 0.09, b, w - 0.022, 0.18, d - 0.022, color)
      }
    }
    // Keep the edge of each raised bed as clear as its collision footprint.
    if ('oO'.includes(mark)) {
      s.add(x, y + 0.12, z, CELL - 0.02, 0.24, CELL - 0.02, '#585547')
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if ('oO'.includes(marks[i + dx + dz * plan.cols])) continue
        s.add(x + dx * 0.63, y + 0.23, z + dz * 0.63, dx ? 0.22 : 1.48, 0.44, dz ? 0.22 : 1.48, STONE)
      }
    }
    if (plan.solid[i] || mark === 's' || mark === 't') continue
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (marks[i + dx + dz * plan.cols] !== '#') continue
      const a = x + dx * 0.74,
        b = z + dz * 0.74
      if (gates.some((g) => dist(g.at, { x: a, z: b }) < 2.45)) continue
      if (wood) {
        s.add(a, y - 0.42, b, 0.24, 2.5, 0.24, WOOD)
        s.add(a, y + 0.65, b, 0.31, 0.11, 0.31, GOLD)
        s.add(a, y + 0.35, b, dx ? 0.1 : 1.67, 0.1, dz ? 0.1 : 1.67, WOOD, [dx ? 0.45 : 0, 0, dz ? -0.45 : 0])
        continue
      }
      const high = dx + dz < 0 && random() < 0.27
      const h = high ? 0.9 + random() * 2.2 : 0.15 + random() * 0.32
      const u = a + dx * 0.38,
        v = b + dz * 0.38
      s.add(u, (y + h - 3) / 2, v, dx ? 0.79 : 1.48, y + h + 3, dz ? 0.79 : 1.48, DARK)
      if (dx + dz > 0) {
        const rib = 0.32 + random() * 0.5
        s.add(u + dx * 0.38, (y - 3.5) / 2, v + dz * 0.38, dx ? rib : 0.6, y + 2.4, dz ? rib : 0.6, '#394747')
        s.add(u + dx * 0.4, y - 0.62, v + dz * 0.4, dx ? rib + 0.04 : 1.49, 0.21, dz ? rib + 0.04 : 1.49, '#53605b')
        if (random() < 0.45) {
          const drop = 0.4 + random() * 1.9
          const a = u + dx * 0.95,
            b = v + dz * 0.95
          for (let j = 0; j < drop; j += 0.38) bush(a, y - j, b, 0.24 + random() * 0.22)
        }
      }
      s.add(u, y + h, v, dx ? 0.9 : 1.51, 0.21, dz ? 0.9 : 1.51, STONE)
      if (random() < 0.7) bush(u, y + h, v, 0.4 + random() * 0.56)
      for (let j = 0; j < 10; j++) {
        const q = { x: a - dx * random() * 0.55 + dz * (random() - 0.5) * 1.4, z: b - dz * random() * 0.55 + dx * (random() - 0.5) * 1.4 }
        weeds.push([q.x, ground(q), q.z])
      }
      if (x < -10 || z < -12) {
        const edge = x < -10 ? awake : glow
        edge.add(u, y - 0.22, v, dx ? 0.83 : 1.36, 0.08, dz ? 0.83 : 1.36, x < -10 ? '#75ffca' : '#ffbe56')
      }
      if (random() < 0.23) glow.add(a, y + 0.38, b, 0.1, 0.2, 0.1, '#ffbd5c')
    }
  }

  // Hooded lights at the four landings. Follow the amber pair up to the Crypt.
  for (const side of [-1, 1]) {
    for (const along of [-1, 1]) {
      for (const p of [{ x: along * 5, z: side * 2.57 }, { x: side * 2.57, z: along * 6.5 }]) {
        const { x, z } = p, y = ground(p)
        s.add(x, y + 0.38, z, 0.34, 0.83, 0.34, DARK)
        for (const v of [0.82, 1.34]) s.add(x, y + v, z, 0.49, 0.1, 0.49, GOLD)
        const west = x < -4
        const light = west ? awake : glow
        light.add(x, y + 1.08, z, 0.28, 0.44, 0.28, west ? '#75ffca' : z < -5 ? '#ffbd59' : '#c29b58')
        if (west) sealed.add(x, y + 1.08, z, 0.28, 0.44, 0.28, '#7e8e70')
      }
    }
  }

  // Fallen masonry in the shallows beyond the paths, with small trees rooted in it.
  for (let i = 0; i < 170; i++) {
    const x = (random() - 0.5) * 64,
      z = (random() - 0.5) * 64
    if (plan.solid.some((_, j) => marks[j] !== '#' && dist(middle(plan, j), { x, z }) < 4.3)) continue
    const size = 0.45 + random() * 1.85,
      top = -2.25 + random() * 1.45
    rock.add(x, top - 1.4, z, size, 2.8, size * 1.5, DARK, [0.24, 0.15, 0.14])
    if (random() < 0.72) bush(x, top, z, size * 0.53)
    if (x + z > -8 || random() > 0.42) continue
    const h = 2 + random() * 4
    s.add(x, top + h / 2, z, 0.47, h, 0.48, '#544234', [0, 0, 0.07])
    for (let j = 0; j < 6; j++) bush(x + (random() - 0.5) * 3, top + h + random() * 1.4, z + (random() - 0.5) * 3, 1 + random())
  }

  const worksLight = lamp(thresholds[1].x, ground(thresholds[1]) + 1.5, thresholds[1].z, '#72ffb5', 0)
  // The gate fronts sit just beyond their thresholds. A shut pair of doors still has its bronze seal.
  for (const { at, region, west } of gates) {
    const y = ground(at)
    const works = region === 'works'
    const block = (u: number, v: number, w: number, width: number, h: number, d: number, color: string, angle = 0, light = false) =>
      (light ? works ? awake : glow : s).add(at.x + (west ? w : u), y + v, at.z + (west ? -u : w), width, h, d, color, [0, west ? pi / 2 : 0, angle])
    const light = region === 'works' ? '#72ffb5' : '#ffb541'
    block(0, 0.05, -1.55, 4.4, 6.65, 1.25, DARK)
    block(0, 1.58, -0.89, 2.7, 3.2, 0.13, '#0c1720')
    for (const side of [-1, 1]) {
      block(side * 1.72, 1.55, -0.86, 0.76, 3.5, 1, STONE)
      for (const h of [0.32, 2.81, 3.31]) block(side * 1.72, h, -0.86, 0.97, 0.22, 1.12, h === 2.81 ? GOLD : STONE)
      block(side * 1.09, 3.34, -0.8, 1.88, 0.6, 1, side < 0 ? STONE : '#7b7d68', -side * 0.41)
      if (region) {
        block(side * 1.26, 1.48, -0.68, 0.11, 3.04, 0.1, light, 0, true)
        block(side * 1.75, 1.5, -0.26, 0.24, 0.63, 0.25, light, 0, true)
        block(side * 0.78, 3.22, -0.74, 1.69, 0.12, 0.1, light, -side * 0.4, true)
      }
      if (!region || works) {
        const doors = works ? sealed : s
        const block = (u: number, v: number, w: number, width: number, h: number, d: number, color: string, angle = 0) =>
          doors.add(at.x + (west ? w : u), y + v, at.z + (west ? -u : w), width, h, d, color, [0, west ? pi / 2 : 0, angle])
        if (side === 1) block(0, 1.62, -0.19, 0.65, 0.65, 0.14, GOLD, pi / 4)
        block(side * 0.64, 1.58, -0.73, 1.2, 3.12, 0.17, '#3f5053')
        block(side * 0.62, 1.6, -0.6, 0.18, 2.74, 0.1, '#907b53', side * 0.44)
      }
    }
    block(0, 3.74, -0.81, 0.85, 0.85, 1.13, STONE, pi / 4)
    if (works) {
      // A broken pair of antlers. The Crypt has a narrow stepped crown instead.
      for (const side of [-1, 1]) {
        block(side * 1.1, 4.01, -0.8, 0.32, 2.18, 0.46, WOOD, -side * 0.61)
        block(side * 1.12, 4.68, -0.8, 0.19, 1.04, 0.28, GOLD, side * 0.21)
        bush(at.x - 1, y + 3.56, at.z + side * 1.78, 0.86)
      }
    } else if (region) {
      for (let j = -2; j <= 2; j++) block(j * 0.61, 3.65, -1.3, 0.49, 3.65 - Math.abs(j) * 1.12, 0.6, DARK)
    }
    if (region) block(0, 3.74, -0.19, 0.65, 0.65, 0.14, light, pi / 4, true)
    if (region) {
      if (!works) lamp(at.x, y + 1.5, at.z, light, 22)
      for (let i = 0; i < 4; i++) block(0, 0.025, 0.42 * i - 0.55, 1.65 - i * 0.25, 0.04, 0.08, light, 0, true)
    }
  }

  for (const { id: role, at } of people) {
    const { x, z } = at,
      y = ground(at)
    if (role === 'teacher') continue
    s.add(x, y + 0.22, z + 1.42, 4.25, 0.46, 0.96, WOOD)
    s.add(x, y + 0.45, z + 1.42, 4.54, 0.13, 1.06, '#b28653')
    // Crates take the space behind each counter, where the canopy would hide a walker.
    for (const dx of [-1.44, 0, 1.44]) {
      const h = dx === 0 ? 0.76 : 1.07
      s.add(x + dx, y + h / 2, z - CELL, 1.38, h, 1.22, WOOD)
      for (const strap of [-0.41, 0.41]) s.add(x + dx + strap, y + h / 2, z - CELL, 0.1, h + 0.05, 1.26, DARK)
    }
    if (role === 'smith') {
      // The forge and anvil belong to the smith's own model.
      lamp(x + 1.7, y + 1.45, z + 1.25, '#ff912b', 15)
      for (let i = 0; i < 3; i++) {
        s.add(x - 1.54, y + 0.6 + i * 0.16, z + 1.4, 0.83, 0.14, 0.34, DARK, [0, i * 0.14, 0])
      }
    } else {
      for (const dx of [-1.93, 1.93]) s.add(x + dx, y + 1.55, z - 0.85, 0.18, 3.1, 0.18, WOOD)
      for (let i = -3; i <= 3; i++) {
        const color = i % 2 ? '#447d75' : '#c59b5a'
        s.add(x + i * 0.64, y + 3.12, z - 0.85, 0.64, 0.14, 1.65, color, [0.23, 0, 0])
        s.add(x + i * 0.64, y + 2.81, z - 0.04, 0.63, 0.32, 0.08, color)
      }
      for (const dx of [-1.7, 1.7]) glow.add(x + dx, y + 2.44, z - 0.04, 0.21, 0.42, 0.22, '#ffd883')
      // A woven runner, worn pale at the counter.
      for (let j = -6; j <= 6; j++) {
        const stripe = Math.abs(j) === 5 ? '#d8ae64' : j % 3 ? '#315653' : '#507269'
        s.add(x + j * 0.31, y + 0.022, z + 3.31, 0.31, 0.04, 2.15, stripe)
      }
      // Folded blankets and jars of dye, under the striped awning.
      for (let j = 0; j < 4; j++) {
        s.add(x + 1.48, y + 0.58 + j * 0.1, z + 1.38, 0.66, 0.1, 0.81, j % 2 ? '#377578' : '#bd823a', [0, j * 0.12, 0])
        const u = x - 1.73 + (j % 2) * 0.32, v = z + 1.23 + Math.floor(j / 2) * 0.33
        s.add(u, y + 0.71, v, 0.26, 0.39, 0.26, j % 2 ? '#80ae95' : '#875678')
        s.add(u, y + 0.97, v, 0.15, 0.14, 0.15, GOLD)
      }
      lamp(x, y + 1.5, z + 1.4, '#ffd67b', 9)
    }
  }

  // The broken ends of matching bronze rings are still visible beneath the water.
  for (let j = 0; j < 90; j++) {
    const a = j * pi / 45, x = Math.cos(a), z = Math.sin(a)
    if (Math.min(Math.abs(x), Math.abs(z)) < 0.43 || j % 11 < 2) continue
    const r = 14.2, y = -2.14 + 0.37 * Math.sin(a * 4)
    rock.add(r * x, y, r * z, 0.55, 0.54, 0.92, '#776246', [0, -a, 0])
    if (j % 3 === 0) glow.add(r * x, y + 0.28, r * z, 0.14, 0.04, 0.29, '#529f96', [0, -a, 0])
  }
  // Windfallen fruit and a scattering of leaves beneath the boughs.
  for (let i = 0; i < 85; i++) {
    const x = tree.x + random() * 6.8 - 1.7, z = tree.z + random() * 6.8 - 1.7
    if (Math.hypot(x, z) < 1.95 || x < -4.42 || z < -4.42) continue
    s.add(x, ground({ x, z }) + 0.035, z, 0.12, 0.035, 0.24, i % 3 ? '#bc803b' : '#deae49', [0, random() * pi, 0.12])
  }
  // The inlay where the dust settles.
  for (let i = 0; i < 40; i++) {
    const a = (i * pi) / 20
    const r = 1.75
    s.add(Math.sin(a) * r, 0.017 + ground(area.start), Math.cos(a) * r, 0.26, 0.032, i % 5 ? 0.09 : 0.42, GOLD, [0, a, 0])
    if (i % 5 === 0) glow.add(Math.sin(a) * 1.48, 0.04 + ground(area.start), Math.cos(a) * 1.48, 0.12, 0.04, 0.12, '#ffdda0', [0, a, 0])
  }
  // A rack of practice spears and straw mats in the yard.
  for (const p of area.yard!.dummies) {
    for (let j = -3; j <= 3; j++) s.add(p.x, ground(p) + 0.018, p.z + j * 0.24, 1.85, 0.035, 0.22, j % 3 ? '#967442' : '#674632')
  }
  const { x, z } = area.yard!.teacher, floor = ground(area.yard!.teacher)
  for (const side of [-1, 1]) s.add(x + 2.62, floor + 0.67, z + side * 1.25, 0.18, 1.5, 0.2, WOOD)
  for (const y of [0.3, 1.2]) s.add(x + 2.62, floor + y, z, 0.22, 0.18, 2.85, WOOD)
  for (let i = -2; i <= 2; i++) {
    s.add(x + 2.56, floor + 1, z + i * 0.46, 0.09, 2.1, 0.09, GOLD, [0, 0, 0.24])
    s.add(x + 2.31, floor + 2.14, z + i * 0.46, 0.18, 0.39, 0.16, STONE, [0, 0, 0.24])
  }
  const player = new THREE.Vector3()
  // Look through tall stone only where it would hide the hero.
  const cut = `vec3 d = vW - player;
    if(dot(d,cross(uR,uU))>.6 && length(vec2(dot(d,uR),dot(d,uU)*.82))<1.45) discard;`
  const uniform = { player: { value: player } }
  const behind = { ...uniform, cut }
  const crown = landmark(s, glow, awake, behind)
  const high = ground(tree)
  const pulse = lamp(tree.x + 1.24, high + 1.26, tree.z + 1.24, '#85ffdf', 6)
  lamp(0, ground(area.start) + 2.25, 0, '#ffd982', 8, 6)
  const mote = additive('void main(){gl_FragColor=vec4(2.,1.6,.68,.8);}', {})
  const dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.06), mote, 92)
  dust.frustumCulled = false
  const flecks = Array.from({ length: dust.count }, () => [random() * 2 * pi, random() * 3, random()])
  const m = new THREE.Matrix4()
  scene.add(dust)

  const stone = toon({ grime: 0.53, fragmentHead: 'uniform vec3 player,uR,uU;', after: cut }, uniform)
  const lit = toon({ fragmentHead: 'uniform vec3 player,uR,uU;', after: cut + ' o=vColor.rgb*1.95;' }, uniform)
  const paving = toon({
    grime: 0.54,
    albedo: `
    float moss = smoothstep(.55,.71,fbm(vW.xz*.54+vW.y*.3));
    c = mix(c,vec3(.07,.145,.064),moss*.52);
    c *= .59+.46*smoothstep(.25,.63,fbm(vW.xz*.23+1.));
  `,
  })
  const open = awake.mesh(lit), shut = sealed.mesh(stone)
  scene.add(crown, open, shut)
  scene.add(rock.mesh(paving), s.mesh(stone), glow.mesh(lit), foliage(leaves, '#56813d', 23, 67, 0.21, behind), grass(weeds, 'c=vec3(.105,.22,.05);', 8))
  return {
    unmirrored: [],
    shift: {
      enter(place) {
        open.visible = place.exits.length > 1
        shut.visible = !open.visible
        worksLight.intensity = open.visible ? 22 : 0
        crown.material.color.setScalar(open.visible ? 1.8 : 0.9)
      },
      follow(run) { camp.heroes = run.heroes; camp.show(run, ground) },
    },
    tick(time, hammer, hero, waking) {
      camp.tick(time, hammer)
      if (!hero) return
      player.set(hero.x, ground(hero) + 0.95, hero.z)
      pulse.intensity = (open.visible ? 17 : 6) + 46 * Math.sin(Math.min(1, (waking ?? 0) / 1.5) * pi) ** 2
      pulse.intensity *= 1 + 0.22 * Math.sin(time * 1.45)
      flecks.forEach(([a, r, start], i) => {
        const t = (start + time * 0.17) % 1
        const radius = (0.74 + r) * (1 - t)
        m.makeRotationY(pi / 4).setPosition(
          Math.sin(a + t) * radius + Math.min(1, t * 2) * tree.x,
          high + 0.06 + 2.6 * t,
          Math.cos(a + t) * radius + Math.min(1, t * 2) * tree.z,
        )
        dust.setMatrixAt(i, m)
      })
      dust.instanceMatrix.needsUpdate = true
    },
  }
}

function landmark(s: Blocks, glow: Blocks, awake: Blocks, behind: Parameters<typeof foliage>[5]) {
  const heart = tree, y = ground(tree), BRASS = GOLD, LIGHT = '#8affe6'
  const random = rng(17)
  const clumps: { p: THREE.Vector3; r: number }[] = []
  const spot = (u: number, v: number, w: number) => new THREE.Vector3(heart.x + (u + w) * Math.SQRT1_2, y + v, heart.z + (w - u) * Math.SQRT1_2)
  const block = (u: number, v: number, w: number, width: number, h: number, d: number, color: string, angle = 0, turn = 0) => {
    const p = spot(u, v, w)
    const mesh = color === LIGHT || color === '#ffda75' ? glow : s
    mesh.add(p.x, p.y, p.z, width, h, d, color, [0, pi / 4 + turn, angle])
  }
  const leaves = (u: number, v: number, w: number, r: number) => clumps.push({ p: spot(u, v, w), r })
  block(0, 1.04, 0.81, 0.57, 0.57, 0.57, LIGHT, pi / 4)
  block(0, 1.04, 1.13, 0.26, 0.26, 0.09, '#ffda75', pi / 4)
  // One old fruit tree has taken root in a pair of split stones.
  for (const side of [-1, 1]) {
    block(side * 0.57, 0.56, 0, 0.76, 1.63, 1.14, STONE, -side * 0.26)
    block(side * 0.25, 0.62, 0.59, 0.06, 1.44, 0.05, LIGHT, -side * 0.26)
    block(side * 0.57, 2.15, 0, 0.44, 2.64, 0.57, '#664232', -side * 0.39)
    block(side * 1.57, 2.93, 0, 0.28, 1.94, 0.42, '#734530', -side * 1.06)
    for (let j = 0; j < 5; j++) leaves(side * (1 + random() * 1.66), 3.48 + random() * 0.59, random() - 0.55, 0.73 + random() * 0.5)
    for (let j = 0; j < 3; j++) {
      const u = side * (0.92 + j * 0.58)
      const drop = 0.46 + random()
      block(u, 3.35 - drop / 2, 0.47, 0.04, drop, 0.05, '#513a2a')
      const fruit = spot(u, 3.32 - drop, 0.47)
      if (side > 0) awake.add(fruit.x, fruit.y, fruit.z, 0.21, 0.31, 0.21, LIGHT, [0, pi / 4, pi / 4])
      block(u, 3.32 - drop, 0.47, 0.19, 0.28, 0.19, side < 0 ? '#ffda75' : BRASS, pi / 4)
    }
  }
  block(-0.22, 1.22, 0.08, 0.65, 2.5, 0.78, '#563b34', 0.25)
  leaves(-0.24, 4.27, 0, 1.1)

  return foliage(clumps, '#eb9e37', 91, 115, 0.21, behind)
}
