import * as THREE from 'three'
import { glowsOf, type Hand } from './arms'
import { worn } from './finish'
import { sceneOf, type Show } from './forging'
import { auraOf, glowOf, type Slot, SLOTS } from './gear'
import type { HeroView } from './hero'
import { decal } from './materials'
import { mix } from './rig'
import { type Level, type Lit, newLit, temper } from './temper'
import type { Kit } from './stage'
import { F, R, U } from './view'

/** What lies on the anvil: one piece of what the hero is trying on, as it is and, if there is more to come, as it would be. */
export type OnAnvil = { place: Slot | Hand; now: Level; next: Level | null; show: Show | null }

/** From the anvil's middle to either side, and how high over it a piece hangs. */
const [APART, OVER] = [0.6, 0.5]
/** How far they are drawn toward the eye, in front of the smith and the hammer, and where between those hangs the dusk that sets them off. The view has no depth, so neither moves them in the picture. */
const [NEAR, DUSK] = [2.4, 1.6]
/** How wide the dusk is. */
const WIDE = 16
/** Which way the view looks from, for whoever is to face it. */
export const FACING = Math.PI / 4
type Way = 'upright' | 'raised' | 'across'
/**
 * How each piece is shown: the joint it is seen round, what of that joint's space is its middle, how large it is drawn, and how it is held.
 * `upright` keeps it as it is worn, `raised` stands a gauntlet on its cuff, and `across` lays a weapon up over the picture.
 */
const SHOWN: Record<Slot | Hand, { joint: 'head' | 'chest' | 'hips' | 'foreL' | 'hand' | 'gun'; middle: [number, number, number]; size: number; way: Way; turn?: number }> = {
  helm: { joint: 'head', middle: [0, 0.03, 0.02], size: 2.2, way: 'upright' },
  chest: { joint: 'chest', middle: [0, 0.27, 0], size: 1, way: 'upright' },
  gloves: { joint: 'foreL', middle: [0, 0, 0.2], size: 2, way: 'raised' },
  legs: { joint: 'hips', middle: [0, -0.24, 0], size: 1.05, way: 'upright' },
  boots: { joint: 'hips', middle: [0, -0.72, 0.03], size: 1.2, way: 'upright' },
  cloak: { joint: 'chest', middle: [0, 0.1, -0.2], size: 1.05, way: 'upright', turn: Math.PI },
  weapon: { joint: 'hand', middle: [0, 0, 0.78], size: 0.62, way: 'across' },
  gun: { joint: 'gun', middle: [0, 0.02, 0.28], size: 1.1, way: 'across' },
}
const isSlot = (place: Slot | Hand): place is Slot => (SLOTS as readonly string[]).includes(place)
const [ONE, UP] = [new THREE.Vector3(1, 1, 1), new THREE.Vector3(0, 1, 0)]
const [M, HOLD, P, S, Q, T, BASIS] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()]
const [ALONG, SIDE, TOP] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
/** Up over the picture from the lower left, with the edge of the blade down. */
const ACROSS = new THREE.Quaternion().setFromRotationMatrix(BASIS.makeBasis(SIDE.crossVectors(TOP.copy(U).addScaledVector(R, -0.62).normalize(), ALONG.copy(R).addScaledVector(U, 1.6).normalize()).normalize(), TOP.crossVectors(ALONG, SIDE), ALONG))
const RAISED = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)

/**
 * The anvil of the smith, with a piece of gear on it. It is the hero's own mesh, on their own bones, with everything but that piece left out and
 * moved to the anvil. So it is exactly what they would wear, down to the hang of a cloak, and no model has to be made for it. It is made with the
 * stage out of the hero's one material, so showing it compiles nothing.
 */
export class Bench {
  private pair: { mesh: THREE.SkinnedMesh; own: Lit }[]
  /** The hero's own points, and which of them are in the piece. */
  private cut = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint32Array(3), 1))
  private dusk = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), decal(`uniform float a; uniform vec3 c; void main(){ vec2 p=(vUv-.5)*${WIDE}.; float r=length(p)/8.;
    float glow=max(0.,1.-length(p-vec2(${APART},${OVER}))/.95); gl_FragColor=vec4(vec3(.02,.014,.045)+c*glow*glow,a*(1.-.35*smoothstep(.1,.6,r))); }`, { a: { value: 0 }, c: { value: new THREE.Color() } }))
  private of: { geometry: THREE.BufferGeometry; place: Slot | Hand } | null = null

  constructor(scene: THREE.Object3D, private hero: HeroView) {
    this.pair = [0, 1].map(() => {
      const own = newLit(3)
      const mesh = new THREE.SkinnedMesh(this.cut, worn(own))
      // Detached, so that the bones put it where the hero is, and its own place moves it from there.
      mesh.bindMode = THREE.DetachedBindMode
      mesh.bind(hero.figure.skeleton, new THREE.Matrix4())
      mesh.boundingSphere = new THREE.Sphere(undefined, Infinity)
      mesh.frustumCulled = mesh.matrixAutoUpdate = false
      mesh.castShadow = mesh.receiveShadow = true
      mesh.renderOrder = 2
      scene.add(mesh)
      return { mesh, own }
    })
    this.dusk.quaternion.setFromRotationMatrix(BASIS.makeBasis(R, U, P.copy(F).negate()))
    this.dusk.scale.setScalar(WIDE)
    this.dusk.frustumCulled = false
    this.dusk.renderOrder = 1
    scene.add(this.dusk)
    // Something to draw in the first frame, which makes every shader.
    this.take('helm')
  }

  /** Leaves out everything but one piece, which is known by the bones it hangs from. */
  private take(place: Slot | Hand) {
    const { geometry } = this.hero.figure
    if (this.of?.geometry === geometry && this.of.place === place) return
    this.of = { geometry, place }
    for (const name in geometry.attributes) this.cut.setAttribute(name, geometry.attributes[name])
    const mine = this.hero.carries(place)
    const { skinIndex } = geometry.attributes
    if (this.cut.index!.count < skinIndex.count) this.cut.setIndex(new THREE.BufferAttribute(new Uint32Array(skinIndex.count), 1))
    const index = this.cut.index!
    let n = 0
    for (let i = 0; i < skinIndex.count; i += 3) if (mine[skinIndex.getX(i)]) for (let k = 0; k < 3; k++) index.array[n++] = i + k
    index.needsUpdate = true
    this.cut.setDrawRange(0, n)
  }

  /** `kit` is what the hero has on, and `at` the middle of the anvil's top. Call after the hero was posed. */
  draw(on: OnAnvil | null, { look, arms }: Kit, at: THREE.Vector3, time: number) {
    for (const { mesh } of this.pair) mesh.visible = !!on
    this.dusk.visible = !!on
    if (!on) return
    const { place, now, next, show } = on
    this.take(place)
    const { joint, middle, size, way, turn = 0 } = SHOWN[place]
    const set = isSlot(place) ? look[place] : null
    const tint = set ? glowOf(set) : glowsOf(arms)[place as Hand]
    const aura = set ? auraOf(set) : tint
    const scene = show && sceneOf(show)
    // The smith is seen at work, and otherwise only what lies there.
    const { a, c } = this.dusk.material.uniforms
    // Light behind the one to come, in its own colour and more of it for every temper.
    c.value.set(aura).multiplyScalar(show || !next ? 0 : 0.035 * next ** 1.6)
    a.value = mix(a.value, show ? 0.42 : 0.8, 0.12)
    this.dusk.position.copy(at).addScaledVector(F, -DUSK)
    // Both turn alike, so that they differ in nothing but their temper.
    const sway = Math.sin(time * 0.7) * 0.55
    if (way === 'across') Q.copy(ACROSS).multiply(T.setFromAxisAngle(P.set(0, 0, 1), sway * 0.7))
    else { Q.setFromAxisAngle(UP, FACING + turn + sway); if (way === 'raised') Q.multiply(RAISED) }
    // Out of the hero's place: with the joint's own turn for what is held, and only the hero's for what is worn, or it would lean as they do.
    const { joints, root } = this.hero
    joints[joint].updateWorldMatrix(true, false)
    root.matrixWorld.decompose(P, T, S)
    if (way === 'upright') HOLD.compose(P.setFromMatrixPosition(joints[joint].matrixWorld), T, S).invert()
    else HOLD.copy(joints[joint].matrixWorld).invert()
    this.pair.forEach(({ mesh, own }, i) => {
      const alone = !!show || next === null
      mesh.visible = !i || !alone
      if (!mesh.visible) return
      const side = alone ? 0 : i ? APART : -APART
      const sunk = scene && !scene.done ? -0.12 : 0
      P.copy(at).addScaledVector(R, side).addScaledVector(UP, OVER + sunk + (scene ? 0 : Math.sin(time * 1.3 + i) * 0.015)).addScaledVector(F, -NEAR)
      mesh.matrix.compose(P, Q, S.setScalar(size)).multiply(M.compose(P.set(-middle[0], -middle[1], -middle[2]), T.identity(), ONE)).multiply(HOLD)
      mesh.matrixWorldNeedsUpdate = true
      const row = temper(i || scene?.done ? next! : now, tint, aura, own)
      if (!scene) return
      // Every blow leaves it glowing, and the last one leaves it as it will be from now on.
      own.uGlow.value = row.glow * (1 + 1.5 * scene.heat)
      own.uBright.value = row.bright * mix(1, 2.6, scene.heat)
      own.uBurn.value = row.burn + 1.4 * scene.heat
    })
  }
}
