import * as THREE from 'three'
import { additive, neon, toon } from './materials'
import type { Look } from './pipeline'
import { type Area, CELL, type Hall } from '../sim/area'
import { ARENAS } from '../sim/arenas'
import { dist, type Vec } from '../sim/math'
import type { Run, RunEvent } from '../sim/run'
import { aerials, candles, type Outfit, roots } from './foes/dress'
import { Blocks, flame, foliage, grass } from './build'
import { nexus } from './nexus'
import { grey, terrace } from './grey'
import { zoneWorld } from './kit/zone'
import { crypt as kitCrypt, cryptSurface, WATER } from './kit/crypt'
import { works } from './kit/works'
import { bake } from './parts'
import { rng, S } from './view'
import type { Fog } from './fog'
import type { Moment } from './crowd'

export type World = {
  look: Look
  /** For a world whose areas share one stepped floor. */
  surface?: Area
  foe: { color: string; glow: string; outfit: Outfit }
  /** Dust or embers in the air. */
  motes?: { color: string; rise: number; /** The only floor of a delve that has them, from 0, if not all do. */ floor?: number }
  /** Colour of debris thrown up from the floor. */
  dust: string
  mirrorY: number | null
  build(scene: THREE.Scene): Built
}
export type Built = {
  unmirrored: THREE.Object3D[]
  /** `hammer` is how high the smith of a camp holds it, where something else than their own work says so. */
  tick(t: number, hammer?: number | null, waking?: number | null): void
  /** Only a world that can take the shape of any area has these. `enter` rebuilds it, `follow` moves what must stay near the hero, and `fog` says what has been seen. */
  shift?: {
    enter(area: Area): void
    dispose?(): void
    smash?(e: Extract<RunEvent, { type: 'smash' }>): void
    /** Something heavy came down there. */
    stir?(at: Vec, size: number, speed: number): void
    /** `height` is how much the view shows from top to bottom, and `tell` is for whatever in the place itself can be heard. */
    follow(run: Run, focus: THREE.Vector3, dt: number, height: number, tell: (m: Moment) => void): void
    fog?: Fog
  }
}

const hex = (s: string) => s.trim().split(/\s+/)

function sun(scene: THREE.Scene, color: string, power: number, dir: [number, number, number]) {
  const l = new THREE.DirectionalLight(color, power)
  l.position.set(...dir).multiplyScalar(30)
  l.castShadow = true
  l.shadow.mapSize.set(2048, 2048)
  Object.assign(l.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 })
  l.shadow.bias = -0.0008
  l.shadow.normalBias = 0.03
  scene.add(l)
}

function lamp(scene: THREE.Scene, color: string, power: number, x: number, y: number, z: number, reach = 12, shadow = false) {
  const l = new THREE.PointLight(color, power, reach, 1.4)
  l.position.set(x, y, z)
  if (shadow) {
    l.castShadow = true
    l.shadow.mapSize.set(512, 512)
    l.shadow.bias = -0.01
  }
  scene.add(l)
  return l
}

/** Polish on a floor that is whole and dry. Never water, which slows whoever is in it. */
const SHEEN = `
  { float w = smoothstep(.43, .51, fbm(vW.xz*.42+3.7));
    vec2 wob = (vec2(vn(vW.xz*5.+uTime*.6), vn(vW.zx*5.-uTime*.5))-.5)*.007;
    o = mix(o, o*.35 + mirror(wob)*.95, w); }`

// ---------------------------------------------------------------- reliquary
const reliquary: World = {
  look: {
    palette: hex(`05050d 0b0a1a 13112b 1d1940 2a2459 3b3378 5048a0 746ccb a7a3ea
      071b29 0c3142 124d5e 1a7684 2bb8b8 7df3e3 d8fff4 240b2b 45124a 781c6c b82a86 f5479b ff9ac8 ffe0ee
      351a1d 6b2e2a ae5430 ef963f ffdc8e 20222f 383c56 5d6485 97a2c0 e2e9f6`),
    sky: '#07061a', exposure: 1.3, bloom: 0.85, dither: 0.028, vignette: 0.55, rays: { color: '#3a2a7a', strength: 0.12 }, rim: '#e2f8ff',
  },
  // Gilded, because anything pink is lost on this floor.
  foe: { color: '#c8805c', glow: '#ff9430', outfit: aerials },
  motes: { color: '#7fd8ff', rise: -9 },
  dust: '#3d3f6e',
  mirrorY: 0,
  build(scene) {
    const random = rng(11)
    scene.add(new THREE.HemisphereLight('#6a5cd0', '#2b1240', 0.75))
    sun(scene, '#8a86ff', 0.95, [0.35, 1, -0.45])

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(11, 10.4, 1.6, 8).translate(0, -0.8, 0), toon({
      color: '#34365a', grime: 0.35,
      albedo: `if(vW.y>-.02){ vec2 q=vec2(vW.x+vW.z,vW.x-vW.z)*.42; vec2 cell=floor(q); vec2 f=abs(fract(q)-.5);
        c*=.72+.5*h21(cell); if(max(f.x,f.y)>.475) c*=.4;
        float rr=length(vW.xz); if(abs(rr-7.7)<.05||abs(rr-7.45)<.03) c*=2.2; }`,
      after: `if(vW.y>-.02){ ${SHEEN}
        vec2 q=vec2(vW.x+vW.z,vW.x-vW.z)*.42; vec2 cell=floor(q); vec2 f=abs(fract(q)-.5);
        float live=step(.95,h21(cell+4.)); float pulse=.5+.5*sin(uTime*1.5+cell.x*2.+cell.y);
        o+=vec3(.05,1.3,1.2)*live*step(.44,max(f.x,f.y))*step(max(f.x,f.y),.475)*(.4+pulse); }`,
    }))
    deck.receiveShadow = true
    scene.add(deck)

    // The dead city, far below.
    const city = new Blocks(5)
    for (let i = 0; i < 260; i++) {
      const r = (random() - 0.5) * 62
      const d = (random() - 0.5) * 60
      const [x, z] = S(r, d)
      if (Math.hypot(x, z) < 12.5) continue
      const h = 9 + random() * 14
      city.add(x, -24 + h / 2 + random() * 5, z, 1.6 + random() * 2.4, h, 1.6 + random() * 2.4, '#4a4680')
    }
    const towers = city.mesh(toon({
      after: `vec3 g=floor(vW*vec3(3.4,2.6,3.4)); float n=h21(g.xz+g.y*7.3); vec3 f=fract(vW*vec3(3.4,2.6,3.4));
        if(n>.86 && f.y>.45) o+=mix(vec3(.1,1.6,1.7),h21(g.zx+g.y)>.55?vec3(2.2,.25,1.1):vec3(2.,1.1,.35),step(.5,h21(g.xz+3.)))*.9;`,
    }))
    scene.add(towers)

    const b = new Blocks(3)
    const glowA = new Blocks(4)
    const glowB = new Blocks(6)
    const stone = '#5b5c92'
    const yaw = Math.PI / 4
    const back = (r: number, d: number, w: number, h: number, t: number) => {
      const [x, z] = S(r, d)
      b.arch(x, z, yaw, w, h, t, stone)
      return [x, z] as const
    }
    for (const [r, d, w, h, g] of [[0, 7.6, 5.4, 8.6, glowA], [-5.6, 6.6, 3.4, 6.2, glowB], [5.6, 6.6, 3.4, 6.2, glowB]] as const) {
      const [x, z] = back(r, d, w, h, 0.62)
      g.arch(x, z, yaw, w - 0.5, h - 0.45, 0.09, '#ffffff', 0.34)
    }
    for (const [r, d] of [[-6.6, 2.6], [6.6, 2.6], [-7.2, -2.6], [7.2, -2.6]] as const) {
      const [x, z] = S(r, d)
      b.pillar(x, z, d > 0 ? 4.6 : 1.7, 0.8, stone)
      if (d > 0) glowB.add(x + 0.42, 2.6, z + 0.42, 0.1, 2.6, 0.1, '#ffffff')
    }
    const [ax, az] = S(0, 4.4)
    b.add(ax, 0.2, az, 4.4, 0.4, 3, '#4d4d80', [0, yaw, 0]).add(ax, 0.55, az, 3.4, 0.35, 2.2, '#5b5c92', [0, yaw, 0]).add(ax, 1.05, az, 1.8, 0.7, 0.9, '#6d6ea8', [0, yaw, 0])
    for (const [r, d, n] of [[-4.6, 4.6, 9], [4.4, 5, 8], [8.4, 0.4, 7], [-8.6, 0.2, 8]] as const) b.rubble(...S(r, d), 2, n, stone)
    // Neon mirrored stained glass between the arches.
    const glass = (r: number, d: number, w: number, h: number, a: string, c: string) => {
      const [x, z] = S(r, d)
      const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h * 0.62), new THREE.Vector2(0, h), new THREE.Vector2(-w / 2, h * 0.62)])
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), additive(`uniform vec3 a,b; void main(){
          vec2 q=vec2(atan(vP.x,vP.y-${(h * 0.58).toFixed(2)})*3.2, length(vec2(vP.x,vP.y-${(h * 0.58).toFixed(2)}))*2.1);
          float line=step(.86,max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))*2.);
          float n=h21(floor(q)); gl_FragColor=vec4(mix(a,b,n)*(.35+n*.9)*(1.-line), .75+.15*sin(uTime*2.+n*9.)); }`,
        { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(c) } }))
      m.position.set(x, 0.05, z)
      m.rotation.y = yaw
      scene.add(m)
    }
    glass(0, 7.7, 4.7, 8.1, '#1ecfd0', '#5636e8')
    glass(-5.6, 6.7, 2.8, 5.8, '#ff2f8f', '#6a22c8')
    glass(5.6, 6.7, 2.8, 5.8, '#ff2f8f', '#6a22c8')

    const mainMesh = b.mesh(toon({ grime: 0.4 }))
    const cyan = glowA.mesh(neon('#25e6e0', 2.2))
    const pink = glowB.mesh(neon('#ff2f92', 2.2))
    cyan.castShadow = pink.castShadow = false
    scene.add(mainMesh, cyan, pink)

    const halo = new THREE.Group()
    halo.position.set(ax, 3.6, az)
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.06, 6, 40, 5.2), neon('#ffcf5a', 2.4)))
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.035, 6, 32), neon('#ff3f9e', 2.4)))
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), neon('#ffe7a0', 2.6))
    core.scale.y = 1.7
    halo.add(core)
    scene.add(halo)
    lamp(scene, '#ffb85a', 34, ax + 0.3, 3.4, az + 0.3, 14, true)
    lamp(scene, '#ff2f92', 38, ...tri(-5.6, 5.6, 2.6), 10)
    lamp(scene, '#ff2f92', 38, ...tri(5.6, 5.6, 2.6), 10)
    lamp(scene, '#22e6e0', 24, ...tri(0, -7.5, 2), 9)
    return {
      unmirrored: [deck, towers],
      tick(t) {
        halo.rotation.y = yaw + Math.sin(t * 0.5) * 0.35
        halo.position.y = 3.6 + Math.sin(t * 1.3) * 0.1
        halo.children[0].rotation.z = t * 0.4
        halo.children[1].rotation.z = -t * 0.7
        core.rotation.y = t
      },
    }
  },
}

function tri(r: number, d: number, y: number): [number, number, number] {
  const [x, z] = S(r, d)
  return [x, y, z]
}

// ---------------------------------------------------------------- crypt
const crypt: World = {
  look: {
    palette: hex(`08060f 110d1f 1b1630 282044 3a2d5c 514070 6f5a8c 2a0e1a 4b1522 74222a a2382c d3562d f38335 ffb24c ffdb7c fff7d2
      2b1b27 452a33 673f42 91594c bc8362 e2b58c 14213c 22395a 38597c 5f8ba3 a6d0d0 2f86a8 4fc9ea d4f8ff 5f2f96 a45cf0 e6bcff`),
    sky: '#0a0716', exposure: 1.3, bloom: 0.85, dither: 0.04, vignette: 0.65, rays: { color: '#3b4c92', strength: 0.1 }, rim: '#fff0d2',
  },
  foe: { color: '#938abf', glow: '#b06cff', outfit: candles },
  motes: { color: '#ff9a3c', rise: 0.9 },
  dust: '#7a5648',
  mirrorY: 0,
  build(scene) {
    const random = rng(21)
    scene.add(new THREE.HemisphereLight('#4a55a8', '#2a1430', 0.75))
    sun(scene, '#6b7fe0', 0.95, [-0.75, 1, 0.05])

    const { pools = [] } = ARENAS.crypt.shape as Hall
    // As deep at its edge as in the rest of the Crypt, where water runs out over the length of a cell.
    const deep = pools.map((p) => `wet=max(wet,.5+(${p.r.toFixed(2)}-distance(vW.xz,vec2(${p.x.toFixed(2)},${p.z.toFixed(2)})))/${CELL.toFixed(1)});`).join('')
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2).translate(0, -0.05, 0), toon({
      color: '#3b3048', grime: 0.5, after: `{ float wet=0.; ${deep} wet=min(wet,1.); ${WATER} }`,
    }))
    floor.receiveShadow = true
    scene.add(floor)

    const slabs = new Blocks(8)
    for (let i = -13; i < 13; i++)
      for (let k = -13; k < 13; k++) {
        const x = i * 1.25 + (k % 2) * 0.6
        const z = k * 1.25
        if (Math.hypot(x, z) < 3 || random() < 0.24 || pools.some((p) => dist(p, { x, z }) < p.r + 0.35 - random() * 0.7)) continue
        const [r, d] = [(x - z) * Math.SQRT1_2, -(x + z) * Math.SQRT1_2]
        if (d > 10) continue
        void r
        slabs.add(x, -0.05 + random() * 0.05, z, 1.19, 0.14, 1.19, '#5a4a66', [0, 0, 0], 0.04)
      }
    const slabMesh = slabs.mesh(toon({
      grime: 0.55,
      albedo: 'float cr=abs(vn(vW.xz*1.7+9.)-.5); if(cr<.018) c*=.45;',
    }))
    scene.add(slabMesh)

    const b = new Blocks(9)
    const stone = '#85707f'
    // Octagonal fire basin.
    for (const [radius, h, w] of [[2.75, 0.45, 0.62], [2.15, 0.75, 0.5]] as const)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        b.add(Math.sin(a) * radius, h / 2, Math.cos(a) * radius, radius * 0.8, h, w, stone, [0, a, 0])
      }
    b.add(0, 0.5, 0, 0.9, 1, 0.9, stone).add(0, 1.15, 0, 0.55, 0.7, 0.55, stone).add(0, 1.6, 0, 1.4, 0.28, 1.4, stone).add(0, 1.6, 0, 1.4, 0.28, 1.4, stone, [0, yaw45, 0])
    for (const [r, d, h] of [[-5.4, 4.6, 5.6], [5.4, 4.6, 5.6], [-7, -1.6, 3.1], [7, -1.6, 4.2], [-3.6, -7, 1.2], [4.8, -6.4, 1.6]] as const) {
      const [x, z] = S(r, d)
      b.pillar(x, z, h, 0.95, stone)
      b.rubble(x + 0.6, z + 0.6, 2.4, 6, stone)
    }
    // Back walls follow the two far edges of the room.
    for (let i = 0; i < 9; i++)
      for (const side of [0, 1]) {
        const along = -9.4 + i * 2.35
        const [x, z] = side ? [along, -9.6] : [-9.6, along]
        for (let row = 0; row < 7; row++) {
          if (row > 3 && random() < 0.3 + (i % 3) * 0.2) continue
          for (const o of [-0.6, 0.6])
            b.add(x + (side ? o + (row % 2) * 0.3 : 0), 0.4 + row * 0.8, z + (side ? 0 : o + (row % 2) * 0.3), side ? 1.17 : 0.9, 0.78, side ? 0.9 : 1.17, '#5c4c69', [0, 0, 0], 0.06)
        }
        if (i % 2 === 1) b.arch(x + (side ? 0 : 0.55), z + (side ? 0.55 : 0), side ? 0 : Math.PI / 2, 1.7, 3.4, 0.28, stone)
      }
    // Fallen column and tombs.
    for (let i = 0; i < 4; i++) {
      const [x, z] = S(6.6 + i * 0.75, 1.6 - i * 0.12)
      b.add(x, 0.42, z, 0.8, 0.82, 0.8, stone, [0.15 * i, 0.72, 0.1], 0.05)
    }
    for (const [r, d] of [[-8.6, 1.6], [-8, -5]] as const) {
      const [x, z] = S(r, d)
      b.add(x, 0.35, z, 1.2, 0.7, 2.3, '#6d5f7c').add(x + 0.12, 0.8, z, 1.35, 0.2, 2.45, stone, [0, 0.09, 0])
    }
    scene.add(b.mesh(toon({ grime: 0.45 })))

    const fires: { m: THREE.Object3D; l: THREE.PointLight; base: number }[] = []
    const fire = (x: number, y: number, z: number, size: number, power: number, reach: number, shadow = false) => {
      const m = flame(size, ['#d8231f', '#ff7a1c', '#ffd44a'])
      m.position.set(x, y, z)
      scene.add(m)
      fires.push({ m, l: lamp(scene, '#ff7a2a', power, x, y + size * 0.9, z, reach, shadow), base: power })
    }
    fire(0, 1.75, 0, 1.35, 115, 17, true)
    const bowls = new Blocks(12)
    for (const [r, d] of [[-2.9, 7.4], [2.9, 7.4], [9, -3.4]] as const) {
      const [x, z] = S(r, d)
      bowls.add(x, 0.6, z, 0.16, 1.2, 0.16, '#3a2a30').add(x, 1.25, z, 0.62, 0.22, 0.62, '#6a4038', [0, yaw45, 0])
      fire(x, 1.35, z, 0.55, 26, 8)
    }
    scene.add(bowls.mesh(toon({ grime: 0.2 })))
    const candles = new Blocks(14)
    const wicks = new Blocks(15)
    for (let i = 0; i < 46; i++) {
      const [cr, cd] = [[-8.2, 2.6], [-2, 8.2], [2.2, 8.2], [-7.2, -4.2], [6, 5.6]][i % 5]
      const [x, z] = S(cr + (random() - 0.5) * 1.8, cd + (random() - 0.5) * 1.4)
      const h = 0.12 + random() * 0.32
      candles.add(x, h / 2, z, 0.11, h, 0.11, '#e6d2ac')
      wicks.add(x, h + 0.07, z, 0.06, 0.13, 0.06, '#ffffff')
    }
    scene.add(candles.mesh(toon({ emissive: '#7a4a20', glow: 0.5 })), wicks.mesh(neon('#ffb545', 2.6)))
    return {
      unmirrored: [floor, slabMesh],
      tick(t) {
        fires.forEach((f, i) => {
          f.l.intensity = f.base * (0.88 + 0.1 * Math.sin(t * 9 + i * 3) + 0.08 * Math.sin(t * 23 + i))
        })
      },
    }
  },
}
const yaw45 = Math.PI / 4

// ---------------------------------------------------------------- wilds
const MEADOW = `{ float n=fbm(vW.xz*.33+1.3)+(vn(vW.xz*5.)-.5)*.16;
  c = n>.6 ? vec3(.30,.50,.10) : n>.47 ? vec3(.115,.32,.115) : n>.34 ? vec3(.05,.2,.12) : vec3(.03,.13,.11); }`

const wilds: World = {
  look: {
    palette: hex(`040810 08131f 0d2130 133243 1b495a 2a6878 4c919b 86c0bf cdeedc 0a221f 0f382b 185334 2a7539 529a3c 90bf48 d5e276
      1c182e 2e2849 473e69 6a6190 9b95bb d2d0e2 5d2f92 a259d8 eaa5ff 4a2229 8c4036 d6744a ffbf78 fff0c0 2fe0d8 c9fff6`),
    sky: '#0f2a3a', exposure: 1.35, bloom: 0.75, dither: 0.022, vignette: 0.5, rays: { color: '#5fb8b4', strength: 0.26 }, rim: '#fff6dc',
  },
  foe: { color: '#7d7699', glow: '#ff5a3c', outfit: roots },
  motes: { color: '#d6ff9a', rise: 0.18 },
  dust: '#4f7a33',
  mirrorY: -0.14,
  build(scene) {
    const random = rng(31)
    scene.add(new THREE.HemisphereLight('#5fa9c0', '#183040', 1.05))
    sun(scene, '#d8f5d0', 2.3, [0.55, 1, -0.62])
    const pond = S(5.2, 3.6)
    const inPond = (x: number, z: number) => Math.hypot(x - pond[0], z - pond[1]) + Math.sin(Math.atan2(x - pond[0], z - pond[1]) * 3) * 0.35
    // Screen-down side falls away as a cliff.
    const edge = (r: number) => -8.6 + Math.sin(r * 0.55) * 1.1 + Math.sin(r * 1.7) * 0.4
    const height = (x: number, z: number) => {
      const r = (x - z) * Math.SQRT1_2
      const d = -(x + z) * Math.SQRT1_2
      let y = 0
      const p = inPond(x, z)
      if (p < 3) y -= Math.min(0.9, (3 - p) * 0.9)
      const over = edge(r) - d
      if (over > 0) y -= Math.min(15, over * 5.5 + Math.sin(r * 3 + over) * 0.5)
      const far = Math.hypot(x, z) - 11.5
      if (far > 0 && d > 0) y += Math.min(1.8, far * 0.35)
      return y
    }
    const g = new THREE.PlaneGeometry(64, 64, 200, 200).rotateX(-Math.PI / 2)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
    g.computeVertexNormals()
    const ground = new THREE.Mesh(g, toon({
      albedo: `${MEADOW} if(vW.y<-.1){ float s=vn(vec2((vW.x-vW.z)*2.2, vW.y*.5)); c = s>.55?vec3(.17,.13,.3):vec3(.09,.07,.18); }`,
    }))
    ground.receiveShadow = true
    scene.add(ground)

    const water = new THREE.Mesh(new THREE.CircleGeometry(3.7, 40).rotateX(-Math.PI / 2).translate(pond[0], -0.14, pond[1]), toon({
      color: '#1d5f74',
      after: `vec2 wob=(vec2(vn(vW.xz*3.+uTime*.5),vn(vW.zx*3.-uTime*.4))-.5)*.02; o=o*.45+mirror(wob)*.85;
        float s=vn(vW.xz*vec2(2.2,5.)+vec2(uTime*.35,0.)); if(s>.86) o+=vec3(.5,.85,.8);
        float rim=length(vW.xz-vec2(${pond[0].toFixed(2)},${pond[1].toFixed(2)}))+sin(atan(vW.x-(${pond[0].toFixed(2)}),vW.z-(${pond[1].toFixed(2)}))*3.)*.35;
        if(rim>2.72+.05*sin(uTime*1.4)) o+=vec3(.28,.55,.52);`,
    }))
    water.receiveShadow = true
    scene.add(water)

    const tufts: [number, number, number][] = []
    while (tufts.length < 15000) {
      const r = (random() - 0.5) * 34
      const d = (random() - 0.5) * 30 + 3
      const [x, z] = S(r, d)
      if (inPond(x, z) < 2.85 || d < edge(r) - 0.12) continue
      tufts.push([x, height(x, z) - 0.02, z])
    }
    const meadow = grass(tufts, MEADOW, 3)
    scene.add(meadow)

    const b = new Blocks(33)
    const rock = '#6b6192'
    for (const [r, d, h] of [[-8.4, -1.6, 3.6], [-2.8, -6.6, 1.5], [1, 8.2, 5], [3.2, 8.6, 2.6]] as const) b.pillar(...S(r, d), h, 0.8, rock)
    for (const [r, d, n] of [[2, 1.4, 6], [8, 1.6, 8], [-8, -2.8, 7], [4, 6.6, 8], [-2.4, 3.6, 6]] as const) b.rubble(...S(r, d), 2, n, rock)
    for (let i = 0; i < 14; i++) {
      const [x, z] = S(-3 + i * 0.55 + random(), -1 + Math.sin(i * 0.6) * 1.2 + random())
      b.add(x, 0.0, z, 0.8 + random() * 0.4, 0.09, 0.6 + random() * 0.4, rock, [0, random() * 3, 0])
    }
    const mossy = `float moss=smoothstep(.5,.6,fbm(vW.xz*.9+vW.y*.4)); c=mix(c,vec3(.1,.27,.1),moss*step(.4,vn(vW.xz*6.+vW.y*6.))*.9);`
    scene.add(b.mesh(toon({ grime: 0.45, albedo: mossy })))

    // The fallen titan: head half sunk, one hand still reaching out.
    const metal = toon({ color: '#8d86a8', grime: 0.35, albedo: `${mossy} if(vn(vW.xz*4.+vW.y*3.)>.78) c=vec3(.4,.15,.08);` })
    const titan = new THREE.Group()
    titan.position.set(S(-5.8, 4.4)[0], 0.55, S(-5.8, 4.4)[1])
    titan.rotation.set(0.12, 0.95, -0.3)
    const piece = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0], m: THREE.Material = metal) => {
      const o = new THREE.Mesh(geo, m)
      o.position.set(x, y, z)
      o.rotation.set(...rot)
      o.castShadow = o.receiveShadow = true
      titan.add(o)
      return o
    }
    piece(new THREE.CylinderGeometry(1.35, 1.75, 2.6, 8), 0, 0.7, 0)
    piece(new THREE.CylinderGeometry(0.7, 1.35, 0.7, 8), 0, 2.35, 0)
    piece(new THREE.BoxGeometry(2.1, 0.45, 0.6), 0, 1.45, 1.35)
    piece(new THREE.BoxGeometry(0.5, 1.5, 0.5), 0, 0.5, 1.6)
    piece(new THREE.BoxGeometry(1.5, 0.7, 0.5), 0, -0.35, 1.5)
    for (const s of [-1, 1]) {
      piece(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 8), s * 1.62, 0.8, 0, [0, 0, Math.PI / 2])
      piece(new THREE.BoxGeometry(0.14, 1.9, 0.5), s * 1.75, 2, -0.2, [-0.25, 0, -s * 0.12])
    }
    const eye = neon('#2ff0e0', 2)
    piece(new THREE.BoxGeometry(0.55, 0.2, 0.2), -0.62, 1.1, 1.42, [0, 0, 0], eye)
    piece(new THREE.BoxGeometry(0.55, 0.2, 0.2), 0.62, 1.1, 1.42, [0, 0, 0], toon({ color: '#1a1828' }))
    bake(titan)
    scene.add(titan)
    const eyeLamp = lamp(scene, '#2ff0e0', 9, ...tri(-4.9, 2.6, 1.6), 7)
    const hand = new THREE.Group()
    hand.position.set(...tri(7.8, -3, -0.2))
    hand.rotation.set(0.15, 0.6, 0.12)
    const hb = (w: number, h: number, dd: number, x: number, y: number, z: number, rx = 0, rz = 0) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), metal)
      o.position.set(x, y, z)
      o.rotation.set(rx, 0, rz)
      o.castShadow = o.receiveShadow = true
      hand.add(o)
    }
    hb(1.5, 1.3, 0.55, 0, 0.6, 0)
    for (let i = 0; i < 4; i++) {
      hb(0.3, 0.85, 0.36, -0.57 + i * 0.38, 1.65, 0.08, 0.2)
      hb(0.26, 0.7, 0.3, -0.57 + i * 0.38, 2.22, 0.42, 0.95)
    }
    hb(0.34, 0.9, 0.36, 0.95, 0.95, 0.2, 0.3, -0.6)
    bake(hand)
    scene.add(hand)

    const trunks = new Blocks(35)
    const clumps: { p: THREE.Vector3; r: number }[] = []
    const tree = (r: number, d: number, size: number, base?: number) => {
      const [x, z] = S(r, d)
      const y = base ?? height(x, z)
      for (let i = 0; i < 5; i++) trunks.add(x + Math.sin(i * 0.9 + r) * 0.1 * size, y + (i + 0.5) * 0.62 * size, z, (0.5 - i * 0.055) * size, 0.66 * size, (0.5 - i * 0.055) * size, '#4a3550', [0.05 * i, i * 0.5, 0.06])
      clumps.push({ p: new THREE.Vector3(x, y + 3.9 * size, z), r: 1.45 * size })
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.28 + r
        clumps.push({ p: new THREE.Vector3(x + Math.cos(a) * 1.2 * size, y + (3 + random() * 0.8) * size, z + Math.sin(a) * 1.2 * size), r: (0.85 + random() * 0.35) * size })
      }
    }
    for (const [r, d, s] of [[-11, 7, 1.35], [-7.5, 10.5, 1.5], [-2.6, 11.5, 1.25], [6.5, 10.5, 1.4], [11, 7.4, 1.3], [12.6, 1.8, 1.15], [-12.6, 0.6, 1.15], [-12.5, -5.4, 0.95], [0.6, 15, 1.7], [-14, 12, 1.7], [13, 13, 1.7]] as const) tree(r, d, s)
    for (let i = 0; i < 15; i++) tree(-19 + i * 2.8 + random(), -14 - random() * 6, 1.2 + random() * 0.6, -9.5)
    for (const [r, d, s] of [[-9.8, 3, 0.75], [9.6, 5.4, 0.8], [-6.2, -6.6, 0.6], [2.6, 7.2, 0.7], [9.8, -0.6, 0.6], [-1.6, 9.4, 0.9]] as const)
      for (let i = 0; i < 3; i++) clumps.push({ p: new THREE.Vector3(S(r, d)[0] + (random() - 0.5) * s * 1.5, 0.3 * s, S(r, d)[1] + (random() - 0.5) * s * 1.5), r: s * (0.7 + random() * 0.4) })
    scene.add(trunks.mesh(toon({ grime: 0.5 })), foliage(clumps, '#2f7d3f', 36))

    const petals = new Blocks(38)
    const caps = new Blocks(39)
    for (let i = 0; i < 150; i++) {
      const [cr, cd] = [[-3.4, 1.8], [3, -4.2], [-7, -4.6], [8.6, -5.4], [1.6, 5.6], [-0.5, -7.2]][i % 6]
      const [x, z] = S(cr + (random() - 0.5) * 3.4, cd + (random() - 0.5) * 2.4)
      if (inPond(x, z) < 3) continue
      if (i % 6 === 4) caps.add(x, 0.2, z, 0.2, 0.09, 0.2, '#d6533c')
      else petals.add(x, 0.3 + random() * 0.2, z, 0.13, 0.05, 0.13, '#b266e8', [0.4, random() * 3, 0])
    }
    scene.add(petals.mesh(toon({ emissive: '#7a35b0', glow: 0.7 })), caps.mesh(toon({ emissive: '#5a1810', glow: 0.5 })))
    return {
      unmirrored: [ground, water, meadow],
      tick(t) {
        const k = 0.75 + 0.25 * Math.sin(t * 1.7) * Math.sin(t * 0.6)
        eyeLamp.intensity = 9 * k
      },
    }
  },
}

export const WORLDS: Record<Area['world'], World> = { nexus, crypt, reliquary, wilds, grey, terrace, gallery: zoneWorld({ ...cryptSurface, surface: ARENAS.gallery }), 'crypt-zone': kitCrypt, 'wilds-zone': works }
