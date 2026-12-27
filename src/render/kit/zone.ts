import * as THREE from 'three'
import { type Area, isOpen, type Plan } from '../../sim/area'
import { Barriers } from '../barriers'
import { gustOf } from '../boss/view'
import { CampMark } from '../camp'
import { heights, opaque } from '../grey'
import { additive, NOISE, shared, toon } from '../materials'
import { UNREFLECTED } from '../pipeline'
import { lightOf, PitMark } from '../pit'
import { Fog } from '../fog'
import { F, R, U } from '../view'
import type { World } from '../worlds'
import { dressed } from './dressed'
import { blades, leaves } from './growth'
import { beatOf, beatsIn, blowsBetween } from './heart'
import { type Beam, type Fire, type Layer, LAYERS, type Shaft } from './kit'
import { Lamps } from './lamps'
import { LANTERN, POST } from './faces'
import { isNear, MOST, type Patch, WIDEST } from './patches'

/**
 * Any drawn area, in the look of its region. `lay` says where every piece is, and this draws the ones near the view. All meshes and
 * materials are made once. Moving about and entering an area only refill them, so neither ever compiles a shader.
 */

const [MOST_FIRES, MOST_BEAMS, MOST_SHAFTS] = [96, 24, 24]
/** How far from the middle of the view the sun casts shadows. */
const REACH = 22
/** How far a shaft of light leans across the screen for each metre up it. */
const SLANT = 0.28
const [AX, AY] = [new THREE.Vector3(), new THREE.Vector3()]
const [M, C] = [new THREE.Matrix4(), new THREE.Color()]

/** A box without the three sides the camera never sees, which halves what every pass has to draw. */
function openBox() {
  const g = new THREE.BoxGeometry(1, 1, 1)
  // Six sides of six corners each, in the order +x, -x, +y, -y, +z, -z.
  const all = [...g.index!.array]
  return g.setIndex([0, 2, 4].flatMap((s) => all.slice(s * 6, s * 6 + 6)))
}

/** What one region looks like: its colours, its light, and what its floor is made of. What stands on it is its `Theme`. */
export type Surface = Omit<World, 'mirrorY' | 'build'> & {
  /** The colour of whatever has not been seen yet, as three numbers in GLSL. */
  dark: string
  /** Light from all round, above ground and in a dungeon. */
  sky: { above: string; below: string; power: Power }
  /** The one light that casts shadows everywhere, and where it stands from what it shines on. */
  sun: { color: string; from: THREE.Vector3; power: Power }
  /** What is different on each floor of its delve, from the first. GLSL for the floor and the slabs may use `uFloor`, which floor this is from 0. */
  floors?: readonly Partial<Pick<Surface, 'sky' | 'sun'>>[]
  /** What the hero carries, so that nobody ever fights in the dark. */
  carried: string
  /** What lies under the slabs. GLSL may use `worn(vW)`, from 0 to 1, and `dust(vW)`. `water` changes `o` by how deep it stands there, `wet`, from 0 to 1. */
  floor: { color: string; /** Functions the rest may use. */ head?: string; albedo: string; water: string; /** Added to `dark` as slow mist. */ mist: string }
  /** GLSL for the slabs, and for walls and everything else that stands. */
  slab: string
  stone?: string
  /** GLSL for light that moves over everything that stands still. `after` changes `o`, and `uOpen` is 1 above ground and 0 below it. */
  shade?: { head: string; after: string }
  /** Only where things grow: GLSL for the colour of the grass, which is best that of the floor, and the light that falls between the leaves. */
  growth?: { blade: string; shaft: string; haze: string }
  /** The heart of a flame, brighter than its own colour. */
  flame: string
}
type Power = { open: number; deep: number }

/** The world of a region. */
export const zoneWorld = ({ dark, sky: air, sun, carried, floor: ground, slab, stone, shade, growth, flame, floors, ...world }: Surface): World => ({
  ...world,
  mirrorY: 0,
  build(scene) {
    const sky = new THREE.HemisphereLight(air.above, air.below, air.power.open)
    scene.add(sky)
    const shine = new THREE.DirectionalLight(sun.color, sun.power.open)
    shine.castShadow = true
    shine.shadow.mapSize.set(2048, 2048)
    Object.assign(shine.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 100 })
    shine.shadow.bias = -0.0008
    shine.shadow.normalBias = 0.03
    scene.add(shine, shine.target)
    /** The light of the floor that is shown. */
    const lit = { sun, sky: air }
    const lamps = new Lamps(scene, carried)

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
    const uOpen = { value: 1 }
    const uFloor = { value: 0 }
    const [head, moving] = shade ? [`${Fog.HEAD} uniform float uOpen; ${shade.head}`, shade.after] : [Fog.HEAD, '']
    const still = shade ? { ...fog.uniforms, uOpen } : fog.uniforms
    const unseen = { fragmentHead: head, after: `${moving} o = mix(vec3(${dark}), o, seen(vW));` }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, -0.05, 0), toon({
      color: ground.color, grime: 0.5, fragmentHead: `${head + WORN} uniform sampler2D uWet; uniform float uFloor; ${ground.head ?? ''}`,
      albedo: ground.albedo,
      // Standing water, and slow mist over whatever has not been seen.
      after: `{ float wet=texture2D(uWet,vW.xz/uSize+.5).r; ${ground.water} ${moving}
        float mist=fbm(vW.xz*.16+vec2(uTime*.02,0.)); o=mix(vec3(${dark})+vec3(${ground.mist})*smoothstep(.45,.75,mist),o,seen(vW)); }`,
    }, { ...still, uWorn, uWet, uFloor }))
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
    const meshes: Partial<Record<Layer, THREE.InstancedMesh>> & Record<'wall' | 'stone' | 'slab', THREE.InstancedMesh> = {
      wall: pool(box, toon({ grime: 0.45, ...unseen, albedo: stone }, still), MOST.wall),
      stone: pool(new THREE.BoxGeometry(1, 1, 1), toon({ grime: 0.4, ...unseen, albedo: stone }, still), MOST.stone),
      slab: pool(box, toon({
        grime: 0.5, ...unseen, fragmentHead: `${head + WORN} uniform float uFloor;`,
        albedo: slab,
      }, { ...still, uWorn, uFloor }), MOST.slab),
      // Lights show faintly before the place they are in has been seen, which is what draws the player on.
      glow: pool(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
        uniforms: { ...fog.uniforms, uTime: shared.uTime },
        vertexShader: 'varying vec3 vC,vW; void main(){ vC=instanceColor; vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec3 vC,vW; uniform float uTime; ${NOISE} ${Fog.HEAD} void main(){
          gl_FragColor=vec4(vC*mix(.3,1.,seen(vW))*(.86+.14*sin(uTime*${growth ? '5.+vW.y*6.' : '2.2'}-(vW.x+vW.z)*.8)),1.); }`,
      }), MOST.glow),
    }
    const rails = world.surface && pool(new THREE.BoxGeometry(), meshes.stone.material as THREE.Material, 400)
    const loose = world.surface && pool(new THREE.BoxGeometry(), toon({ grime: 0.4, ...unseen, albedo: stone }, still), 400)
    let barriers: Barriers | undefined
    if (rails && loose) {
      rails.castShadow = loose.castShadow = true
      floor.renderOrder = meshes.slab.renderOrder = meshes.stone.renderOrder = meshes.wall.renderOrder = rails.renderOrder = -2
      loose.renderOrder = -1
      loose.material.depthWrite = false
    }
    if (growth) {
      // Trees nobody has walked up to are only dim, so that there is forest before the view and not a hole.
      const dim = { ...unseen, after: `${moving} o = mix(mix(vec3(${dark}), o*.5+vec3(${growth.haze}), smoothstep(.2,1.6,vW.y)), o, seen(vW));` }
      meshes.round = pool(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), toon({ grime: 0.4, ...dim, albedo: stone }, still), MOST.round)
      meshes.leaf = pool(...leaves(dim, still), MOST.leaf)
      meshes.blade = pool(...blades(growth.blade, unseen, still), MOST.blade)
      meshes.blade.renderOrder = 3 // After the outline of a hidden hero, so that grass never sets it off.
    }
    for (const l of ['wall', 'stone', 'round', 'leaf'] as const) if (meshes[l]) meshes[l].castShadow = true
    for (const l of ['wall', 'stone', 'slab', 'round', 'blade'] as const) if (meshes[l]) meshes[l].receiveShadow = true

    // Fires are few, so those of a whole area are drawn at once. Each has a flame, and a warm pool on the floor that stays when its lamp is needed elsewhere.
    const flames = pool(new THREE.PlaneGeometry(1, 1.9).translate(0, 0.8, 0), new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uR: shared.uR, uU: shared.uU },
      vertexShader: `varying vec2 vUv; varying vec3 vC; varying float vS; uniform vec3 uR,uU; void main(){ vUv=uv; vC=instanceColor;
        vec3 at=instanceMatrix[3].xyz; vS=at.x+at.z; float s=instanceMatrix[0].x; gl_Position=projectionMatrix*viewMatrix*vec4(at+(uR*position.x+uU*position.y)*s,1.); }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; varying float vS; uniform float uTime; ${NOISE} void main(){
        float t=uTime+vS; vec2 p=vec2(vUv.x*2.-1.,vUv.y); p.x+=(vn(vec2(p.y*3.-t*3.2,t*.7))-.5)*p.y*1.5;
        float f=(1.-p.y)*sqrt(max(p.y,0.))*1.9*(.75+.5*vn(vec2(t*2.,p.y*4.-t*4.)))-abs(p.x); if(f<0.) discard;
        gl_FragColor=vec4(f>.42?vec3(${flame}):f>.2?vC*2.4:vC*vC*1.7,1.); }`,
    }), MOST_FIRES)
    const pools = pool(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), additive(
      'void main(){ float r=length(vP.xz); gl_FragColor=vec4(vI,(1.-r)*(1.-r)*(.9+.1*sin(uTime*9.+vI.x*40.))); }'), MOST_FIRES)
    const beams = pool(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), additive(
      `void main(){ float x=1.-abs(vUv.x*2.-1.); float dust=.75+.5*vn(vec2(vUv.x*7.,vUv.y*9.-uTime*.35)); gl_FragColor=vec4(vI*dust,smoothstep(0.,.55,x)*(1.-vUv.y)*(1.-vUv.y*.5)); }`), MOST_BEAMS)
    /** Light that comes down through leaves, leaning the way the sun does. Nothing hides it, and it is only ever put behind where people walk. */
    const shafts = growth && pool(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), additive(
      `void main(){ float x=1.-abs(vUv.x*2.-1.); float d=.7+.6*vn(vec2(vUv.x*6.+vI.z*9.,vUv.y*5.-uTime*.2)); 
      vec2 g=vec2(vUv.x*vI.y*5.,vUv.y*60.-uTime*.35+vUv.x*2.); float dust=step(.965,h21(floor(g)))*step(length(fract(g)-.5),.2+.1*sin(uTime*2.+floor(g.x)))*step(vUv.y,.75);
      gl_FragColor=vec4(vec3(${growth.shaft})*(d+dust*11.)*vI.x,smoothstep(0.,1.,x)*smoothstep(0.,.5,vUv.y)*(.35+.65*vUv.y)); }`), MOST_SHAFTS)
    if (shafts) { (shafts.material as THREE.Material).depthTest = false; shafts.renderOrder = 5 }
    for (const m of [pools, beams, ...(shafts ? [shafts] : [])]) m.layers.set(UNREFLECTED)

    const pit = new PitMark(scene, { x: POST, y: LANTERN, z: POST, size: 0.3 })
    const camp = new CampMark(scene)

    let near: Patch[] = []
    let all: Patch[] = []
    let sheets: Beam[] = []
    let falls: Shaft[] = []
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
        const mesh = meshes[l]
        if (!mesh) continue
        const { instanceMatrix: at, instanceColor: color } = mesh
        let n = 0
        for (const p of near) {
          at.array.set(p.at[l], n * 16)
          color!.array.set(p.color[l], n * 3)
          n += p.at[l].length / 16
        }
        mesh.count = n
        for (const a of [at, color!]) {
          a.clearUpdateRanges()
          a.addUpdateRange(0, n * a.itemSize)
          a.needsUpdate = true
        }
      }
    }

    let fixed: Fire[] = []
    const lightFires = (fires: Fire[], area: Area) => {
      lamps.enter(fires)
      flames.count = pools.count = 0
      for (const f of fires) {
        if (f.size) {
          flames.setMatrixAt(flames.count, M.makeScale(f.size, f.size, f.size).setPosition(f.x, f.y, f.z))
          flames.setColorAt(flames.count++, C.set(f.color))
        }
        const r = f.great ? 7 : f.size ? 3.6 : 2.4
        pools.setMatrixAt(pools.count, M.makeScale(r, 1, r).setPosition(f.x + 0.6, 0.1 + (area.terrain?.height({ x: f.x + 0.6, z: f.z + 0.6 }) ?? 0), f.z + 0.6))
        pools.setColorAt(pools.count++, C.set(f.color).multiplyScalar(f.great ? 0.16 : 0.13))
      }
      for (const m of [flames, pools]) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
    }

    let time = 0
    /** The instant its heart was last listened to. */
    let beaten = 0
    return {
      unmirrored: [floor, ...(rails && loose ? [rails, loose] : []), meshes.slab, pit.group, ...(meshes.blade ? [meshes.blade] : [])],
      tick(t, hammer) { time = t; camp.tick(t, hammer) },
      shift: {
        dispose() { barriers?.dispose() },
        smash(e) { barriers?.smash(e) },
        enter(area) {
          if (area.shape.kind !== 'plan') throw new Error(`${area.id} has no plan`)
          const plan: Plan = area.shape
          const high = heights(plan)
          fog.enter(plan, opaque(plan, high))
          barriers?.dispose()
          if (rails && loose) barriers = new Barriers(rails, loose, '#c9ad89', area, high)
          floor.matrix.makeScale(plan.cols * 1.5 + 60, 1, plan.rows * 1.5 + 60)
          const { worn, wet, ...kit } = dressed(area)
          all = kit.patches
          chart(uWorn, worn.data, worn.cols, worn.rows)
          chart(uWet, wet, plan.cols, plan.rows)
          uOpen.value = area.deep ? 0 : 1
          uFloor.value = area.floor ?? 0
          Object.assign(lit, { sun, sky: air }, floors?.[uFloor.value])
          shine.color.set(lit.sun.color)
          sky.color.set(lit.sky.above)
          sky.groundColor.set(lit.sky.below)
          shine.intensity = lit.sun.power[area.deep ? 'deep' : 'open']
          sky.intensity = lit.sky.power[area.deep ? 'deep' : 'open']
          near = []
          filled.x = Infinity
          sheets = kit.beams
          falls = kit.shafts
          fixed = kit.fires
          lightFires(barriers ? [...fixed, ...barriers.fires()] : fixed, area)
        },
        follow(run, focus, dt, height, tell) {
          fog.follow(run.heroes, dt)
          if (barriers?.draw(run.broken, dt, tell)) lightFires([...fixed, ...barriers.fires()], run.area)
          camp.heroes = run.heroes
          camp.show(run)
          fill(focus, height)
          const way = run.area.pit
          pit.draw(run, !!way && fog.shows(way))
          const light = way && lightOf(run)
          lamps.follow(focus, run.heroes, time, light ? [{ x: way.x, y: 1.3, z: way.z, size: 0, color: light.color, power: 13 + light.stones * 4 }] : [], gustOf(run), run.area.terrain)
          // Whole steps, so the edges of shadows do not crawl.
          shine.target.position.set(Math.round(focus.x), 0, Math.round(focus.z))
          shine.position.copy(lit.sun.from).add(shine.target.position)
          beams.count = 0
          for (const b of sheets) {
            const pace = b.when && 'beats' in b.when && ['awake', 'lull'].includes(run.groups[b.when.beats].kind) ? 'fast' : 'slow'
            if (b.when && 'beats' in b.when) for (const power of blowsBetween(beatsIn(beaten, pace), beatsIn(time, pace))) tell({ type: 'beat', x: b.x, z: b.z, power })
            const on = !b.when ? 1 : 'beats' in b.when ? beatOf(beatsIn(time, pace)) : 'exit' in b.when ? (isOpen(run, run.area.exits[b.when.exit]) ? 1 : 0) : run.finds[b.when.find]?.now.kind === 'lying' ? 1 : 0.3
            if (!on) continue
            beams.setMatrixAt(beams.count, M.makeRotationY(b.yaw).scale(new THREE.Vector3(b.w, b.h, 1)).setPosition(b.x, b.y, b.z))
            beams.setColorAt(beams.count++, C.set(b.color).multiplyScalar(b.power * on))
          }
          beaten = time
          beams.instanceMatrix.needsUpdate = beams.instanceColor!.needsUpdate = true
          if (shafts) {
            shafts.count = 0
            for (const s of falls) {
              if (shafts.count === MOST_SHAFTS || Math.abs(s.x - focus.x) + Math.abs(s.z - focus.z) > 26 || !fog.shows(s)) continue
              shafts.setMatrixAt(shafts.count, M.makeBasis(AX.copy(R).multiplyScalar(s.w), AY.copy(U).addScaledVector(R, SLANT).multiplyScalar(s.h), F).setPosition(s.x, 0.1, s.z))
              shafts.setColorAt(shafts.count++, C.setRGB(s.power, s.w, (s.x * 0.37 + s.z * 0.11) % 1))
            }
            shafts.instanceMatrix.needsUpdate = shafts.instanceColor!.needsUpdate = true
          }
        },
        fog,
      },
    }
  },
})
