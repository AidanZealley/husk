import * as THREE from 'three'
import { type Area, CELL, cellAt, isOpen, middle, type Plan } from '../sim/area'
import { candles, roots } from './foes/dress'
import { additive, neon, toon } from './materials'
import { Fog } from './fog'
import { PitMark } from './pit'
import type { World } from './worlds'

/**
 * A plain world that takes the shape of any plan: flat floor, blocks for walls, and darkness over what has not been seen.
 * Going from one area to the next only refills what is already there, so it never compiles a shader.
 */

const [TALL, LOW] = [2.6, 0.35]
const [MOST_BLOCKS, MOST_EXITS] = [2600, 4]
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
export function opaque(plan: Plan, high: number[]) {
  const wall = high.map((h) => h === TALL)
  const queue = wall.flatMap((w, i) => (w ? [i] : []))
  for (let q = 0; q < queue.length; q++)
    for (const next of [queue[q] - 1, queue[q] + 1, queue[q] - plan.cols, queue[q] + plan.cols]) if (plan.solid[next] && !wall[next]) { wall[next] = true; queue.push(next) }
  return wall
}

/** What tells one plain world from another. */
type Paint = Omit<World, 'build' | 'mirrorY'> & {
  sky: [above: string, below: string, power: number]
  sun: [color: string, power: number]
  floor: { color: string; /** GLSL, as in `toon`. */ albedo: string }
  /** Colours of a wall that stands tall and of one kept low, and GLSL for both. */
  walls: { tall: string; low: string; albedo?: string }
}
/** Mire: dark and wet, with a pale edge that says where it begins. Never red, because it harms nobody. */
const MIRE = `{ float m=texture2D(uMire,vW.xz/uSize+.5).r+(vn(vW.xz*1.7)-.5)*.34;
  float wet=smoothstep(.44,.5,m); vec2 wob=(vec2(vn(vW.xz*3.+uTime*.35),vn(vW.zx*3.-uTime*.3))-.5)*.02;
  if(wet>0.){ o=mix(o,vec3(.012,.05,.06)+mirror(wob)*.55,wet);
    o+=vec3(.16,.34,.3)*wet*(1.-smoothstep(.5,.6,m+.03*sin(uTime*1.3+vW.x)));
    if(vn(vW.xz*vec2(2.,4.)+vec2(uTime*.2,0.))>.84) o+=vec3(.1,.22,.2)*wet; } }`

const plain = ({ sky, sun: light, floor: ground, walls: rock, ...world }: Paint): World => ({
  ...world,
  mirrorY: 0,
  build(scene) {
    scene.add(new THREE.HemisphereLight(...sky))
    const sun = new THREE.DirectionalLight(...light)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 })
    sun.shadow.bias = -0.0008
    sun.shadow.normalBias = 0.03
    scene.add(sun, sun.target)

    const fog = new Fog()
    const dark = { fragmentHead: Fog.HEAD, after: 'o *= seen(vec3(vW.x,0.,vW.z));' }
    const uMire = { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) as THREE.DataTexture }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), toon({
      fragmentHead: `${Fog.HEAD} uniform sampler2D uMire;`, after: `${MIRE} ${dark.after}`, ...ground,
    }, { ...fog.uniforms, uMire }))
    floor.receiveShadow = true

    const pool = (material: THREE.Material, n: number, g: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)) => {
      const m = new THREE.InstancedMesh(g, material, n)
      m.setColorAt(0, C.set('#ffffff'))
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    const walls = pool(toon({ ...dark, albedo: rock.albedo }, fog.uniforms), MOST_BLOCKS)
    walls.castShadow = walls.receiveShadow = true
    const doors = pool(neon('#ffffff', 1), MOST_EXITS)
    const mats = pool(additive(`void main(){ float r=max(abs(vP.x),abs(vP.z))*2.; float rim=step(.88,r); if(vI.x<.5&&rim<.5) discard;
      gl_FragColor=vec4(vec3(1.,.93,.8)*(vI.x>.5?1.5:.5), rim>.5?.9:.25+.2*sin(uTime*3.)); }`), MOST_EXITS, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
    scene.add(floor)
    const pit = new PitMark(scene)

    let plan: Plan

    return {
      unmirrored: [floor, walls, doors, mats, pit.group],
      tick() {},
      shift: {
        enter(next) {
          if (next.shape.kind !== 'plan') throw new Error(`${next.id} has no plan`)
          plan = next.shape
          const { cols, rows, solid } = plan
          floor.scale.set(cols * CELL, 1, rows * CELL)
          floor.updateMatrix()

          uMire.value.dispose()
          const wet = (uMire.value = new THREE.DataTexture(Uint8Array.from(solid, (_, c) => (plan.mire?.[c] ? 255 : 0)), cols, rows, THREE.RedFormat))
          wet.minFilter = wet.magFilter = THREE.LinearFilter
          wet.unpackAlignment = 1
          wet.needsUpdate = true

          const high = heights(plan)
          fog.enter(plan, opaque(plan, high))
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
            walls.setColorAt(walls.count++, C.set(high[cell] === TALL ? rock.tall : rock.low))
          })
          walls.instanceMatrix.needsUpdate = walls.instanceColor!.needsUpdate = true
        },
        follow(run, focus, dt) {
          fog.follow(run.heroes, dt)
          // Whole steps, so the edges of shadows do not crawl.
          sun.target.position.set(Math.round(focus.x), 0, Math.round(focus.z))
          sun.position.copy(SUN).add(sun.target.position)

          pit.draw(run, !!run.area.pit && fog.shows(run.area.pit))

          doors.count = mats.count = 0
          for (const exit of run.area.exits) {
            if (!fog.shows(exit.at)) continue
            const cell = cellAt(plan, exit.at)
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
          for (const m of [doors, mats]) {
            m.visible = m.count > 0
            m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = m.visible
          }
        },
        shows: fog.shows,
      },
    }
  },
})

export const grey = plain({
  look: {
    palette: `08080b 101014 18181d 222228 2d2d34 3a3a42 494952 5b5b65 70707a 888892 a3a3ac c2c2c9 e2e2e6 ffffff
      2c1714 4e2a20 7d4230 ae5e3c d98a55 f3b27c ff9430 ffdc8e 124d3e 2fbf8a a8ffd8 2a3a4a 5f8ba3 a6d0d0`.trim().split(/\s+/),
    sky: '#08080b', exposure: 1.3, bloom: 0.7, dither: 0.02, vignette: 0.45, rays: { color: '#303038', strength: 0 }, rim: '#fff0d2',
  },
  // Warm, because everything else here is grey and the hero is steel and blue.
  foe: { color: '#c8805c', glow: '#ff9430', outfit: candles },
  dust: '#6a6a74',
  sky: ['#aab0c8', '#3a3a44', 1.3],
  sun: ['#e4e6ff', 1.7],
  floor: {
    color: '#565660',
    // Faint tiles, because on a blank floor nobody can tell that they are moving.
    albedo: `{ vec2 q=vW.xz/${CELL.toFixed(2)}; vec2 f=abs(fract(q)-.5); c*=.94+.1*h21(floor(q)); if(max(f.x,f.y)>.48) c*=.8; }`,
  },
  walls: { tall: '#7c7c88', low: '#33333a' },
})

const GRASS = `{ float n=fbm(vW.xz*.33+1.3)+(vn(vW.xz*5.)-.5)*.2; c=n>.62?vec3(.2,.36,.09):n>.47?vec3(.1,.25,.1):n>.34?vec3(.05,.17,.1):vec3(.035,.12,.1); }`
/** The open country of the second region, until it has a look of its own: the Wilds' colours on plain ground. */
export const country = (wilds: World): World => plain({
  look: wilds.look, foe: { ...wilds.foe, outfit: roots }, motes: wilds.motes, dust: wilds.dust,
  sky: ['#5fa9c0', '#183040', 1.05],
  sun: ['#d8f5d0', 1.9],
  floor: { color: '#3c6a3a', albedo: GRASS },
  walls: { tall: '#6b6192', low: '#4a4468', albedo: `float moss=smoothstep(.45,.6,fbm(vW.xz*.9+vW.y*.4)); c=mix(c,vec3(.08,.2,.08),moss*.8);` },
})
