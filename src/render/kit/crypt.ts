import * as THREE from 'three'
import { isOpen, type Plan } from '../../sim/area'
import { candles } from '../foes/dress'
import { heights, opaque } from '../grey'
import { additive, NOISE, shared, toon } from '../materials'
import { UNREFLECTED } from '../pipeline'
import { Sight } from '../sight'
import type { World } from '../worlds'
import { type Beam, type Layer, LAYERS } from './kit'
import { Lamps } from './lamps'
import { lay } from './lay'

/**
 * The Crypt, in the shape of any drawn area. `lay` says where every piece is, and this draws the ones near the view. All meshes and
 * materials are made once. Moving about and entering an area only refill them, so neither ever compiles a shader.
 */

/** Pieces are kept in square patches of this many metres, and whole patches come and go. */
const PATCH = 6
/** How far from the middle of the view pieces are drawn: to either side, away from the camera, and toward it, where tall things reach up into view. */
const [SIDE, BACK, FRONT] = [17, 17, 21]
/** Most pieces of each layer near the view at once. `test/kit.test.ts` walks every area to check. */
export const MOST: Record<Layer, number> = { wall: 1100, stone: 420, slab: 1500, glow: 240 }
const [MOST_FIRES, MOST_BEAMS] = [48, 16]
const MOONSHINE = new THREE.Vector3(-0.75, 1, 0.05).multiplyScalar(30)
const [M, C] = [new THREE.Matrix4(), new THREE.Color()]

type Patch = { x: number; z: number; at: Record<Layer, Float32Array>; color: Record<Layer, Float32Array> }

/** Sorts pieces into patches, ready to be copied. */
export function patches(pieces: ReturnType<typeof lay>['pieces']): Patch[] {
  const sorted = new Map<string, typeof pieces>()
  for (const p of pieces) {
    const key = [p.at.elements[12], p.at.elements[14]].map((v) => Math.floor(v / PATCH)).join()
    if (!sorted.has(key)) sorted.set(key, [])
    sorted.get(key)!.push(p)
  }
  return [...sorted].map(([key, all]) => {
    const [x, z] = key.split(',').map((v) => (Number(v) + 0.5) * PATCH)
    const each = (f: (own: typeof pieces) => number[]) => Object.fromEntries(LAYERS.map((l) => [l, new Float32Array(f(all.filter((p) => p.layer === l)))])) as Record<Layer, Float32Array>
    return { x, z, at: each((own) => own.flatMap((p) => p.at.elements)), color: each((own) => own.flatMap((p) => p.color.toArray())) }
  })
}
export function isNear(p: { x: number; z: number }, focus: { x: number; z: number }) {
  const [x, z] = [p.x - focus.x, p.z - focus.z]
  const [r, d] = [(x - z) * Math.SQRT1_2, -(x + z) * Math.SQRT1_2]
  return Math.abs(r) < SIDE + PATCH / 2 && d < BACK + PATCH / 2 && d > -FRONT - PATCH / 2
}

/** A box without the three sides the camera never sees, which halves what every pass has to draw. */
function openBox() {
  const g = new THREE.BoxGeometry(1, 1, 1)
  // Six sides of six corners each, in the order +x, -x, +y, -y, +z, -z.
  const all = [...g.index!.array]
  return g.setIndex([0, 2, 4].flatMap((s) => all.slice(s * 6, s * 6 + 6)))
}

/** The same colours as the arena, but what was brick red is bronze, so that only warnings are red. */
const PALETTE = `08060f 110d1f 1b1630 282044 3a2d5c 514070 6f5a8c 241420 3f2428 643a2c 8f5630 c0762f f0993a ffb84c ffdf86 fff7d2
  2b2230 453644 675058 917468 bc9a76 e2c79a 14213c 22395a 38597c 5f8ba3 a6d0d0 2f86a8 4fc9ea d4f8ff 5f2f96 a45cf0 e6bcff`.trim().split(/\s+/)
const DARK = 'vec3(.0065,.005,.017)'

export const crypt: World = {
  look: { palette: PALETTE, sky: '#0a0716', exposure: 1.3, bloom: 0.8, dither: 0.04, vignette: 0.55, rays: { color: '#3b4c92', strength: 0.1 }, rim: '#fff0d2' },
  foe: { color: '#938abf', glow: '#b06cff', outfit: candles },
  dust: '#7a6a72',
  mirrorY: 0,
  build(scene) {
    scene.add(new THREE.HemisphereLight('#5a66c0', '#2a1a3c', 1))
    const moon = new THREE.DirectionalLight('#8093ee', 1.35)
    moon.castShadow = true
    moon.shadow.mapSize.set(2048, 2048)
    Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 })
    moon.shadow.bias = -0.0008
    moon.shadow.normalBias = 0.03
    scene.add(moon, moon.target)
    const lamps = new Lamps(scene)

    const sight = new Sight()
    const unseen = { fragmentHead: Sight.HEAD, after: `o = mix(${DARK}, o, seen(vW));` }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, -0.05, 0), toon({
      color: '#3b3350', grime: 0.5, fragmentHead: Sight.HEAD,
      // Standing water, and slow mist over whatever has not been seen.
      after: `{ float w=smoothstep(.5,.58,fbm(vW.xz*.42+3.7)); vec2 wob=(vec2(vn(vW.xz*5.+uTime*.6),vn(vW.zx*5.-uTime*.5))-.5)*.007;
        o=mix(o,o*.35+mirror(wob)*.85,w);
        float mist=fbm(vW.xz*.16+vec2(uTime*.02,0.)); o=mix(${DARK}+vec3(.008,.009,.03)*smoothstep(.45,.75,mist),o,seen(vW)); }`,
    }, sight.uniforms))
    floor.receiveShadow = true
    floor.matrixAutoUpdate = false
    scene.add(floor)

    const pool = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const mesh = new THREE.InstancedMesh(g, m, n)
      mesh.setColorAt(0, C.setRGB(0, 0, 0))
      mesh.frustumCulled = false
      mesh.count = 0
      scene.add(mesh)
      return mesh
    }
    const box = openBox()
    const meshes: Record<Layer, THREE.InstancedMesh> = {
      wall: pool(box, toon({ grime: 0.45, ...unseen }, sight.uniforms), MOST.wall),
      stone: pool(new THREE.BoxGeometry(1, 1, 1), toon({ grime: 0.4, ...unseen }, sight.uniforms), MOST.stone),
      slab: pool(box, toon({ grime: 0.5, ...unseen, albedo: 'float cr=abs(vn(vW.xz*1.7+9.)-.5); if(cr<.018) c*=.5;' }, sight.uniforms), MOST.slab),
      // Lights show faintly before the place they are in has been seen, which is what draws the player on.
      glow: pool(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
        uniforms: { ...sight.uniforms, uTime: shared.uTime },
        vertexShader: 'varying vec3 vC,vW; void main(){ vC=instanceColor; vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec3 vC,vW; uniform float uTime; ${NOISE} ${Sight.HEAD} void main(){
          gl_FragColor=vec4(vC*mix(.3,1.,seen(vW))*(.86+.14*sin(uTime*2.2-(vW.x+vW.z)*.8)),1.); }`,
      }), MOST.glow),
    }
    for (const l of ['wall', 'stone'] as const) meshes[l].castShadow = true
    for (const l of ['wall', 'stone', 'slab'] as const) meshes[l].receiveShadow = true

    // Fires are few, so those of a whole area are drawn at once. Each has a flame, and a warm pool on the floor that stays when its lamp is needed elsewhere.
    const flames = pool(new THREE.PlaneGeometry(1, 1.9).translate(0, 0.8, 0), new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uR: shared.uR, uU: shared.uU },
      vertexShader: `varying vec2 vUv; varying vec3 vC; varying float vS; uniform vec3 uR,uU; void main(){ vUv=uv; vC=instanceColor;
        vec3 at=instanceMatrix[3].xyz; vS=at.x+at.z; float s=instanceMatrix[0].x; gl_Position=projectionMatrix*viewMatrix*vec4(at+(uR*position.x+uU*position.y)*s,1.); }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; varying float vS; uniform float uTime; ${NOISE} void main(){
        float t=uTime+vS; vec2 p=vec2(vUv.x*2.-1.,vUv.y); p.x+=(vn(vec2(p.y*3.-t*3.2,t*.7))-.5)*p.y*1.5;
        float f=(1.-p.y)*sqrt(max(p.y,0.))*1.9*(.75+.5*vn(vec2(t*2.,p.y*4.-t*4.)))-abs(p.x); if(f<0.) discard;
        gl_FragColor=vec4(f>.42?vec3(2.6,2.3,1.5):f>.2?vC*2.4:vC*vC*1.7,1.); }`,
    }), MOST_FIRES)
    const pools = pool(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), additive(
      'void main(){ float r=length(vP.xz); gl_FragColor=vec4(vI,(1.-r)*(1.-r)*(.9+.1*sin(uTime*9.+vI.x*40.))); }'), MOST_FIRES)
    const beams = pool(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), additive(
      `void main(){ float x=1.-abs(vUv.x*2.-1.); float dust=.75+.5*vn(vec2(vUv.x*7.,vUv.y*9.-uTime*.35)); gl_FragColor=vec4(vI*dust,smoothstep(0.,.55,x)*(1.-vUv.y)*(1.-vUv.y*.5)); }`), MOST_BEAMS)
    for (const m of [pools, beams]) m.layers.set(UNREFLECTED)

    let near: Patch[] = []
    let all: Patch[] = []
    let shafts: Beam[] = []
    /** Where the view was when pieces were last copied. */
    const filled = new THREE.Vector3(Infinity, 0, 0)
    function fill(focus: THREE.Vector3) {
      if (Math.abs(focus.x - filled.x) + Math.abs(focus.z - filled.z) < 1.5) return
      filled.copy(focus)
      const now = all.filter((p) => isNear(p, focus))
      if (now.length === near.length && now.every((p, i) => p === near[i])) return
      near = now
      for (const l of LAYERS) {
        const { instanceMatrix: at, instanceColor: color } = meshes[l]
        let n = 0
        for (const p of near) {
          at.array.set(p.at[l], n * 16)
          color!.array.set(p.color[l], n * 3)
          n += p.at[l].length / 16
        }
        meshes[l].count = n
        for (const a of [at, color!]) {
          a.clearUpdateRanges()
          a.addUpdateRange(0, n * a.itemSize)
          a.needsUpdate = true
        }
      }
    }

    let time = 0
    return {
      unmirrored: [floor, meshes.slab],
      tick(t) { time = t },
      shift: {
        enter(area) {
          if (area.shape.kind !== 'plan') throw new Error(`${area.id} has no plan`)
          const plan: Plan = area.shape
          sight.enter(plan, opaque(plan, heights(plan)))
          floor.matrix.makeScale(plan.cols * 1.5 + 60, 1, plan.rows * 1.5 + 60)
          const kit = lay(area)
          all = patches(kit.pieces)
          near = []
          filled.x = Infinity
          shafts = kit.beams
          lamps.enter(kit.fires)
          flames.count = pools.count = 0
          for (const f of kit.fires) {
            if (f.size) {
              flames.setMatrixAt(flames.count, M.makeScale(f.size, f.size, f.size).setPosition(f.x, f.y, f.z))
              flames.setColorAt(flames.count++, C.set(f.color))
            }
            const r = f.great ? 6.5 : 3.6
            pools.setMatrixAt(pools.count, M.makeScale(r, 1, r).setPosition(f.x + 0.6, 0.1, f.z + 0.6))
            pools.setColorAt(pools.count++, C.set(f.color).multiplyScalar(f.great ? 0.3 : 0.22))
          }
          for (const m of [flames, pools]) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
        },
        follow(run, focus, dt) {
          sight.follow(run.hero, dt)
          fill(focus)
          lamps.follow(focus, run.hero, time)
          // Whole steps, so the edges of shadows do not crawl.
          moon.target.position.set(Math.round(focus.x), 0, Math.round(focus.z))
          moon.position.copy(MOONSHINE).add(moon.target.position)
          beams.count = 0
          for (const b of shafts) {
            const on = !b.when ? 1 : 'exit' in b.when ? (isOpen(run, run.area.exits[b.when.exit]) ? 1 : 0) : run.finds[b.when.find]?.now.kind === 'lying' ? 1 : 0.3
            if (!on) continue
            beams.setMatrixAt(beams.count, M.makeRotationY(b.yaw).scale(new THREE.Vector3(b.w, b.h, 1)).setPosition(b.x, b.y, b.z))
            beams.setColorAt(beams.count++, C.set(b.color).multiplyScalar(b.power * on))
          }
          beams.instanceMatrix.needsUpdate = beams.instanceColor!.needsUpdate = true
        },
        shows: sight.shows,
      },
    }
  },
}
