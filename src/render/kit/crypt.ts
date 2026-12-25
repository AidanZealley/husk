import * as THREE from 'three'
import { type Area, isOpen, type Plan } from '../../sim/area'
import { isCamp } from '../../sim/camp'
import { candles } from '../foes/dress'
import { gustOf } from '../boss/view'
import { CampMark } from '../camp'
import { heights, opaque } from '../grey'
import { additive, NOISE, shared, toon } from '../materials'
import { UNREFLECTED } from '../pipeline'
import { lightOf, PitMark } from '../pit'
import { Fog } from '../fog'
import type { World } from '../worlds'
import { type Beam, type Kit, type Layer, LAYERS } from './kit'
import { Lamps } from './lamps'
import { lay } from './lay'
import { LANTERN, POST } from './parts'
import { isNear, MOST, type Patch, patches, WIDEST } from './patches'

/**
 * The Crypt, in the shape of any drawn area. `lay` says where every piece is, and this draws the ones near the view. All meshes and
 * materials are made once. Moving about and entering an area only refill them, so neither ever compiles a shader.
 */

const [MOST_FIRES, MOST_BEAMS] = [96, 24]
const MOONSHINE = new THREE.Vector3(-0.75, 1, 0.05).multiplyScalar(30)
/** How far from the middle of the view the moon casts shadows. */
const REACH = 22
const [M, C] = [new THREE.Matrix4(), new THREE.Color()]

/** An area always comes out the same, so coming back to one costs nothing. */
const laid = new WeakMap<Area, { kit: Kit; all: Patch[] }>()
function dressed(area: Area) {
  const had = laid.get(area)
  if (had) return had
  const kit = lay(area)
  const made = { kit, all: patches(kit.pieces) }
  laid.set(area, made)
  return made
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
    const sky = new THREE.HemisphereLight('#4c6cb4', '#241c3a', 1)
    scene.add(sky)
    const moon = new THREE.DirectionalLight('#7296e6', 1.25)
    moon.castShadow = true
    moon.shadow.mapSize.set(2048, 2048)
    Object.assign(moon.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 100 })
    moon.shadow.bias = -0.0008
    moon.shadow.normalBias = 0.03
    scene.add(moon, moon.target)
    const lamps = new Lamps(scene)

    const fog = new Fog()
    /** Where feet have worn the floor. The stones know it already, and this carries it across them and into the joints. */
    const uWorn = { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) as THREE.DataTexture }
    // Dust lies in drifts, thickest where the wear is, and never has an edge that could be followed.
    const WORN = `uniform sampler2D uWorn; float worn(vec3 p){ return texture2D(uWorn,p.xz/uSize+.5).r; }
      float dust(vec3 p){ return smoothstep(.3,1.,worn(p)*(.45+.9*fbm(p.xz*.9+5.))); }`
    /** How deep water stands, a cell at a time. */
    const uWet = { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) as THREE.DataTexture }
    /** Entering an area is the only time either changes. */
    const chart = (into: { value: THREE.DataTexture }, data: Uint8Array, cols: number, rows: number) => {
      into.value.dispose()
      const t = (into.value = new THREE.DataTexture(data, cols, rows, THREE.RedFormat))
      t.minFilter = t.magFilter = THREE.LinearFilter
      t.unpackAlignment = 1
      t.needsUpdate = true
    }
    const unseen = { fragmentHead: Fog.HEAD, after: `o = mix(${DARK}, o, seen(vW));` }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, -0.05, 0), toon({
      color: '#2f3146', grime: 0.5, fragmentHead: `${Fog.HEAD + WORN} uniform sampler2D uWet;`,
      albedo: 'c=mix(c,vec3(.13,.11,.1),dust(vW));',
      // Standing water, and slow mist over whatever has not been seen.
      after: `{ float wet=texture2D(uWet,vW.xz/uSize+.5).r; float w=smoothstep(.5,.58,fbm(vW.xz*.42+3.7)+wet*.3)*(1.-worn(vW)*(1.-wet)); vec2 wob=(vec2(vn(vW.xz*5.+uTime*.6),vn(vW.zx*5.-uTime*.5))-.5)*.007;
        o=mix(o,o*.35+mirror(wob)*.85+vec3(.002,.011,.017)*wet,w);
        float mist=fbm(vW.xz*.16+vec2(uTime*.02,0.)); o=mix(${DARK}+vec3(.008,.009,.03)*smoothstep(.45,.75,mist),o,seen(vW)); }`,
    }, { ...fog.uniforms, uWorn, uWet }))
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
      wall: pool(box, toon({ grime: 0.45, ...unseen }, fog.uniforms), MOST.wall),
      stone: pool(new THREE.BoxGeometry(1, 1, 1), toon({ grime: 0.4, ...unseen }, fog.uniforms), MOST.stone),
      slab: pool(box, toon({
        grime: 0.5, ...unseen, fragmentHead: Fog.HEAD + WORN,
        albedo: 'float cr=abs(vn(vW.xz*1.7+9.)-.5); if(cr<.012&&vn(vW.xz*.6)>.5) c*=.6; c=mix(c,vec3(.2,.17,.15),dust(vW)*.4);',
      }, { ...fog.uniforms, uWorn }), MOST.slab),
      // Lights show faintly before the place they are in has been seen, which is what draws the player on.
      glow: pool(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
        uniforms: { ...fog.uniforms, uTime: shared.uTime },
        vertexShader: 'varying vec3 vC,vW; void main(){ vC=instanceColor; vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec3 vC,vW; uniform float uTime; ${NOISE} ${Fog.HEAD} void main(){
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
        gl_FragColor=vec4(f>.42?vec3(2.6,1.75,.9):f>.2?vC*2.4:vC*vC*1.7,1.); }`,
    }), MOST_FIRES)
    const pools = pool(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), additive(
      'void main(){ float r=length(vP.xz); gl_FragColor=vec4(vI,(1.-r)*(1.-r)*(.9+.1*sin(uTime*9.+vI.x*40.))); }'), MOST_FIRES)
    const beams = pool(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), additive(
      `void main(){ float x=1.-abs(vUv.x*2.-1.); float dust=.75+.5*vn(vec2(vUv.x*7.,vUv.y*9.-uTime*.35)); gl_FragColor=vec4(vI*dust,smoothstep(0.,.55,x)*(1.-vUv.y)*(1.-vUv.y*.5)); }`), MOST_BEAMS)
    for (const m of [pools, beams]) m.layers.set(UNREFLECTED)

    const pit = new PitMark(scene, { x: POST, y: LANTERN, z: POST, size: 0.3 })
    const camp = new CampMark(scene)

    let near: Patch[] = []
    let all: Patch[] = []
    let shafts: Beam[] = []
    /** Where the view was when pieces were last copied, and in `y` how much it showed. */
    const filled = new THREE.Vector3(Infinity, 0, 0)
    function fill(focus: THREE.Vector3, height: number) {
      if (Math.abs(focus.x - filled.x) + Math.abs(focus.z - filled.z) + Math.abs(height - filled.y) * 2 < 1.5) return
      filled.set(focus.x, height, focus.z)
      // Half the width of the view, and room for shadows that fall into it.
      const side = Math.min(WIDEST, (height / 2) * (innerWidth / innerHeight) + 3)
      const now = all.filter((p) => isNear(p, focus, side))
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
      unmirrored: [floor, meshes.slab, pit.group],
      tick(t) { time = t; camp.tick(t) },
      shift: {
        enter(area) {
          if (area.shape.kind !== 'plan') throw new Error(`${area.id} has no plan`)
          const plan: Plan = area.shape
          camp.enter(area)
          // Nobody hides behind a counter.
          fog.enter(plan, isCamp(area) ? plan.solid.map(() => false) : opaque(plan, heights(plan)))
          floor.matrix.makeScale(plan.cols * 1.5 + 60, 1, plan.rows * 1.5 + 60)
          const { kit, all: pieces } = dressed(area)
          all = pieces
          const { worn } = kit.land
          chart(uWorn, worn.data, worn.cols, worn.rows)
          chart(uWet, kit.wet, plan.cols, plan.rows)
          moon.intensity = area.deep ? 0.45 : 1.25
          sky.intensity = area.deep ? 0.6 : 1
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
            const r = f.great ? 7 : f.size ? 3.6 : 2.4
            pools.setMatrixAt(pools.count, M.makeScale(r, 1, r).setPosition(f.x + 0.6, 0.1, f.z + 0.6))
            pools.setColorAt(pools.count++, C.set(f.color).multiplyScalar(f.great ? 0.16 : 0.13))
          }
          for (const m of [flames, pools]) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
        },
        follow(run, focus, dt, height) {
          fog.follow(run.heroes, dt)
          fill(focus, height)
          const way = run.area.pit
          pit.draw(run, !!way && fog.shows(way))
          const light = way && lightOf(run)
          lamps.follow(focus, run.heroes, time, light ? [{ x: way.x, y: 1.3, z: way.z, size: 0, color: light.color, power: 13 + light.stones * 4 }] : [], gustOf(run))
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
        shows: fog.shows,
      },
    }
  },
}
