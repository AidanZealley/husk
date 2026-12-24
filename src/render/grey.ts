import * as THREE from 'three'
import { type Area, CELL, cellAt, isOpen, middle, type Plan } from '../sim/area'
import { dist, type Vec } from '../sim/math'
import type { Run } from '../sim/run'
import { candles } from './foes/dress'
import { additive, neon, toon } from './materials'
import type { World } from './worlds'

/**
 * A plain world that takes the shape of any plan: flat floor, blocks for walls, and darkness over what has not been seen.
 * Going from one area to the next only refills what is already there, so it never compiles a shader.
 */

const [TALL, LOW] = [2.6, 0.35]
/** How far the hero sees, which reaches past the edges of the screen. */
const SIGHT = 14
const [MOST_BLOCKS, MOST_EXITS, MOST_FINDS] = [2600, 4, 8]
const SUN = new THREE.Vector3(-0.75, 1, 0.05).multiplyScalar(30)
const [M, C] = [new THREE.Matrix4(), new THREE.Color()]

/** How high each wall stands: tall where it hides only more wall, and otherwise low, so that nothing on the floor is ever hidden. */
export function heights(plan: Plan): number[] {
  const { cols, rows, solid } = plan
  // A tall block hides the floor behind it, away from the camera, for this many cells.
  const deep = Math.ceil(TALL / Math.tan(THREE.MathUtils.degToRad(35)) / Math.SQRT2 / CELL)
  const floor = (i: number, j: number) => i >= 0 && j >= 0 && i < cols && j < rows && !solid[j * cols + i]
  return solid.map((s, cell) => {
    if (!s) return 0
    const [i, j] = [cell % cols, Math.floor(cell / cols)]
    for (let a = 0; a <= deep; a++) for (let b = 0; b <= deep; b++) if (Math.abs(a - b) <= 1 && floor(i - a, j - b)) return LOW
    return TALL
  })
}

/** Walls block the view, but a pillar standing alone does not: everything touching it is low, so the player sees over it. */
function opaque(plan: Plan, high: number[]) {
  const wall = high.map((h) => h === TALL)
  const queue = wall.flatMap((w, i) => (w ? [i] : []))
  for (let q = 0; q < queue.length; q++)
    for (const next of [queue[q] - 1, queue[q] + 1, queue[q] - plan.cols, queue[q] + plan.cols]) if (plan.solid[next] && !wall[next]) { wall[next] = true; queue.push(next) }
  return wall
}

export const grey: World = {
  look: {
    palette: `08080b 101014 18181d 222228 2d2d34 3a3a42 494952 5b5b65 70707a 888892 a3a3ac c2c2c9 e2e2e6 ffffff
      2c1714 4e2a20 7d4230 ae5e3c d98a55 f3b27c ff9430 ffdc8e 7a1f28 d8303c ff8a80 124d3e 2fbf8a a8ffd8 2a3a4a 5f8ba3 a6d0d0`.trim().split(/\s+/),
    sky: '#08080b', exposure: 1.3, bloom: 0.7, dither: 0.02, vignette: 0.45, rays: { color: '#303038', strength: 0 }, rim: '#fff0d2',
  },
  // Warm, because everything else here is grey and the hero is steel and blue.
  foe: { color: '#c8805c', glow: '#ff9430', outfit: candles },
  dust: '#6a6a74',
  mirrorY: 0,
  build(scene) {
    scene.add(new THREE.HemisphereLight('#aab0c8', '#3a3a44', 1.3))
    const sun = new THREE.DirectionalLight('#e4e6ff', 1.7)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 })
    sun.shadow.bias = -0.0008
    sun.shadow.normalBias = 0.03
    scene.add(sun, sun.target)

    // One byte for each cell, blurred between cells by the graphics card.
    const fog = { uFog: { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) as THREE.DataTexture }, uSize: { value: new THREE.Vector2(1, 1) } }
    const dark = { fragmentHead: 'uniform sampler2D uFog; uniform vec2 uSize;', after: 'o *= smoothstep(.12,.88,texture2D(uFog, vW.xz/uSize+.5).r);' }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), toon({
      ...dark, color: '#565660',
      // Faint tiles, because on a blank floor nobody can tell that they are moving.
      albedo: `{ vec2 q=vW.xz/${CELL.toFixed(2)}; vec2 f=abs(fract(q)-.5); c*=.94+.1*h21(floor(q)); if(max(f.x,f.y)>.48) c*=.8; }`,
    }, fog))
    floor.receiveShadow = true

    const pool = (material: THREE.Material, n: number, g: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)) => {
      const m = new THREE.InstancedMesh(g, material, n)
      m.setColorAt(0, C.set('#ffffff'))
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    const walls = pool(toon({ ...dark }, fog), MOST_BLOCKS)
    walls.castShadow = walls.receiveShadow = true
    const doors = pool(neon('#ffffff', 1), MOST_EXITS)
    const mats = pool(additive(`void main(){ float r=max(abs(vP.x),abs(vP.z))*2.; float rim=step(.88,r); if(vI.x<.5&&rim<.5) discard;
      gl_FragColor=vec4(vec3(1.,.93,.8)*(vI.x>.5?1.5:.5), rim>.5?.9:.25+.2*sin(uTime*3.)); }`), MOST_EXITS, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
    const finds = pool(neon('#2fd89a', 1.7), MOST_FINDS, new THREE.OctahedronGeometry(0.34))
    scene.add(floor)

    let plan: Plan
    let blocks: boolean[] = []
    /** Which cells have been seen. The floor's brightness eases toward it. */
    let seen = new Uint8Array(1)
    let brightening: number[] = []
    let stood = -1
    let clock = 0

    function inView(a: Vec, b: Vec) {
      const n = Math.ceil(dist(a, b) / 0.7)
      for (let i = 1; i < n; i++) if (blocks[cellAt(plan, { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })]) return false
      return true
    }
    function look(from: Vec) {
      const here = cellAt(plan, from)
      if (here === stood) return
      stood = here
      const reach = Math.ceil(SIGHT / CELL)
      const [ci, cj] = [here % plan.cols, Math.floor(here / plan.cols)]
      const see = (cell: number) => { if (!seen[cell]) { seen[cell] = 1; brightening.push(cell) } }
      for (let j = Math.max(1, cj - reach); j <= Math.min(plan.rows - 2, cj + reach); j++)
        for (let i = Math.max(1, ci - reach); i <= Math.min(plan.cols - 2, ci + reach); i++) {
          const cell = j * plan.cols + i
          if (seen[cell] || plan.solid[cell] || Math.hypot(i - ci, j - cj) > reach || !inView(middle(plan, cell), middle(plan, here))) continue
          // The walls around a floor are seen with it.
          for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
            const next = cell + dj * plan.cols + di
            if ((!di && !dj) || plan.solid[next]) see(next)
          }
        }
    }

    return {
      unmirrored: [floor, walls, doors, mats, finds],
      tick(t) { clock = t },
      shift: {
        enter(next) {
          if (next.shape.kind !== 'plan') throw new Error(`${next.id} has no plan`)
          plan = next.shape
          const { cols, rows, solid } = plan
          seen = new Uint8Array(cols * rows)
          brightening = []
          stood = -1
          fog.uFog.value.dispose()
          const t = (fog.uFog.value = new THREE.DataTexture(new Uint8Array(cols * rows), cols, rows, THREE.RedFormat))
          t.minFilter = t.magFilter = THREE.LinearFilter
          t.unpackAlignment = 1
          t.needsUpdate = true
          fog.uSize.value.set(cols * CELL, rows * CELL)
          floor.scale.set(cols * CELL, 1, rows * CELL)
          floor.updateMatrix()

          const high = heights(plan)
          blocks = opaque(plan, high)
          // Wall that touches no floor, even at a corner two cells away, is never lit and need not be there.
          const shown = solid.map((s, cell) => {
            if (!s) return false
            const [i, j] = [cell % cols, Math.floor(cell / cols)]
            for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + a >= 0 && i + a < cols && j + b >= 0 && j + b < rows && !solid[cell + b * cols + a]) return true
            return false
          })
          walls.count = 0
          solid.forEach((_, cell) => {
            if (!shown[cell]) return
            const { x, z } = middle(plan, cell)
            walls.setMatrixAt(walls.count, M.makeScale(CELL, high[cell], CELL).setPosition(x, high[cell] / 2, z))
            walls.setColorAt(walls.count++, C.set(high[cell] === TALL ? '#7c7c88' : '#33333a'))
          })
          walls.instanceMatrix.needsUpdate = walls.instanceColor!.needsUpdate = true
        },
        follow(run, focus, dt) {
          look(run.hero)
          if (brightening.length) {
            const t = fog.uFog.value
            const data = t.image.data as Uint8Array
            const by = Math.max(1, Math.round(dt * 700))
            brightening = brightening.filter((cell) => (data[cell] = Math.min(255, data[cell] + by)) < 255)
            t.needsUpdate = true
          }
          // Whole steps, so the edges of shadows do not crawl.
          sun.target.position.set(Math.round(focus.x), 0, Math.round(focus.z))
          sun.position.copy(SUN).add(sun.target.position)

          doors.count = mats.count = finds.count = 0
          for (const exit of run.area.exits) {
            const cell = cellAt(plan, exit.at)
            if (!seen[cell]) continue
            const open = isOpen(run, exit)
            const { x, z } = exit.at
            mats.setMatrixAt(mats.count, M.makeScale(CELL * 1.6, 1, CELL * 1.6).setPosition(x, 0.06, z))
            mats.setColorAt(mats.count++, C.setRGB(open ? 1 : 0, 0, 0))
            // The door stands against whichever far wall the exit is next to.
            const [di, dj] = plan.solid[cell - plan.cols] ? [0, -1] : [-1, 0]
            if (!plan.solid[cell + di + dj * plan.cols]) continue
            const off = CELL / 2 - 0.02
            doors.setMatrixAt(doors.count, M.makeScale(dj ? 1.9 : 0.12, 2.1, dj ? 0.12 : 1.9).setPosition(x + di * off, 1.05, z + dj * off))
            doors.setColorAt(doors.count++, open ? C.setRGB(1.5, 1.35, 1.1) : C.setRGB(0.05, 0.05, 0.06))
          }
          run.area.finds.forEach(({ at, after }) => {
            if (!seen[cellAt(plan, at)] || (after !== undefined && run.groups[after].kind !== 'clear')) return
            finds.setMatrixAt(finds.count++, M.makeRotationY(clock * 1.5).setPosition(at.x, 1 + Math.sin(clock * 2) * 0.1, at.z))
          })
          for (const m of [doors, mats, finds]) {
            m.visible = m.count > 0
            m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = m.visible
          }
        },
        shows: (p) => !!seen[cellAt(plan, p)],
      },
    }
  },
}
