import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lay } from './arms'
import type { Hand } from './arms/catalogue'
import { tailor } from './cape'
import { type Dye, fit } from './finish'
import { BUILD, FLAP_UP, FLAPS, frameOf, grade, measure, place } from './frame'
import { type Drive, isKnight, type Joints, JOINTS, type KnightId, modelOf, paints, type Slot } from './gear'
import { body } from './gear/body'
import { facet, gem, horn, type KnightSet } from './gear/kit'
import { lift, part } from './parts'
import { aim, mix, smooth, span } from './rig'
import { heapOf, isStuff, STUFF, type StuffId } from './stuff'

/**
 * One thing by itself, off the hero, as it lies on the floor. The geometry is made for the material in `finish.ts`, is round its own middle, and faces +Z.
 * `low` is how high that middle is when it lies there.
 */
export type Shape = { geometry: THREE.BufferGeometry; low: number }

/** How large each is from end to end. Larger than it is on the hero, or nobody could tell what it is. */
const SIZES: Record<Slot | Hand, number> = { helm: 1.2, chest: 1.6, gloves: 1.35, legs: 1.6, boots: 1.3, cloak: 1.7, weapon: 2.3, gun: 1.6 }
const BITS: Record<StuffId, number> = { ore: 0.4, scrap: 0.62, cores: 0.85, splinters: 0.95, trophies: 0.8 }

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const M = measure(frameOf(BUILD.base))
const [AHEAD, BACK] = [v(0, 0, 1), v(0, -0.5, -1)]
const STILL = { t: 0, dt: 0, run: 0, stride: 0, ahead: 0, side: 0 }

/** The hero's joints with nobody in them, set out so that a piece for this place stands as it would by itself. */
function stand(slot?: Slot | Hand): Joints & { all: THREE.Group; drives: [THREE.Group, Drive][] } {
  const { f } = M
  const all = new THREE.Group()
  const joints = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Group()])) as Record<(typeof JOINTS)[number], THREE.Group>
  for (const n of JOINTS) Object.assign(joints[n].userData, { part: n, limb: /^(thigh|shin|upper|fore)/.test(n), line: f.line })
  for (const [k, s] of [['L', 1], ['R', -1]] as const) {
    const shoulder = v(s * 0.224 * f.wide, 0.46 * f.torso, 0)
    aim(joints[`upper${k}`], shoulder, shoulder.clone().add(v(s * 0.1, -1, 0.05)), BACK)
    // The backs of the hands to the camera, fingers up and a little apart.
    aim(joints[`fore${k}`], v(s * 0.09, 0, 0), v(s * 0.3, 1, 0), v(s, 0, 0))
    // Legs stand astride. Knees belong to them and hang from the shins, while boots stand on the floor.
    const astride = v(s * 0.24, -1, 0.06)
    aim(joints[`thigh${k}`], v(s * 0.105, 0, 0), v(s * 0.105, 0, 0).add(astride), AHEAD)
    const knee = slot === 'legs' ? v(s * 0.105, 0, 0).addScaledVector(astride.clone().normalize(), M.thigh) : v(s * 0.115, M.shin, 0)
    aim(joints[`shin${k}`], knee, knee.clone().add(slot === 'legs' ? astride : v(0, -1, 0)), AHEAD)
    joints[`foot${k}`].position.set(s * 0.115, 0, 0)
    joints[`foot${k}`].rotation.y = s * 0.25
  }
  const skirt = FLAPS.map(([x, z, yaw]) => {
    const flap = new THREE.Group()
    const inner = new THREE.Group()
    place(f, 'hips', flap.position.set(x, FLAP_UP, z))
    flap.rotation.y = yaw
    Object.assign(inner.userData, { part: 'skirt', line: f.line })
    joints.hips.add(flap.add(inner))
    return inner
  })
  all.add(...Object.values(joints))
  const drives: [THREE.Group, Drive][] = []
  const move: Joints['move'] = (parent, drive) => {
    const g = new THREE.Group()
    Object.assign(g.userData, parent.userData)
    parent.add(g)
    drives.push([g, drive])
    return g
  }
  return { ...joints, skirt, move, all, drives }
}

/** Everything under a tree as one geometry, with its paints in it. */
function flatten(root: THREE.Object3D, graded = false) {
  root.updateMatrixWorld(true)
  let own = 0
  const pieces = lift(root, (piece, m) => fit(piece, (m as Dye).userData, (own += 0.618) % 1))
  return pieces.map((piece) => {
    if (graded) grade(M.f, piece)
    return piece.geometry.applyMatrix4(piece.joint.matrixWorld)
  })
}

/** A cloak by itself, standing as if round somebody's shoulders, open in front and with its clasp shut. */
function drape(set: KnightId) {
  const cloth = tailor(modelOf(set).cloak, paints[set], 0)
  const { position, skinIndex, skinWeight } = cloth.attributes
  for (let i = 0; i < position.count; i++) {
    // Where it is on the cloth, from the bones it hangs between: three across and eight down, as `cape.ts` has them.
    let [u, down] = [0, 0]
    for (let k = 0; k < 4; k++) { const [bone, w] = [skinIndex.getComponent(i, k), skinWeight.getComponent(i, k)]; u += w * (1 - (bone % 3)); down += (w * Math.floor(bone / 3)) / 7 }
    const [a, over] = [u * 2.2, smooth(span(down, 0, 0.2))]
    const r = mix(0.13, 0.36, over) + 0.2 * down + 0.05 * Math.sin(a * 5.5) * down + position.getZ(i)
    position.setXYZ(i, Math.sin(a) * r * 1.15, -0.1 * over - down, -Math.cos(a) * r)
  }
  for (const n of Object.keys(cloth.attributes)) if (!['position', 'normal', 'color', 'stuff'].includes(n)) cloth.deleteAttribute(n)
  const clasp = new THREE.Group()
  part(clasp, horn([[-0.16, -0.06, 0.1], [0, -0.13, 0.19], [0.16, -0.06, 0.1]], 0.035, 0.035), paints[set].edge)
  part(clasp, gem(0.1, 1, 1, 0.6), paints[set].spark, 0, -0.13, 0.2)
  return [facet(cloth), ...flatten(clasp)]
}

/** Puts it round its own middle at the size it should have. `deep` is how much of it is stuck in the floor. */
function settle(parts: THREE.BufferGeometry[], size: number, turn?: THREE.Matrix4, deep = 0): Shape {
  const geometry = mergeGeometries(parts)
  if (turn) geometry.applyMatrix4(turn)
  geometry.computeBoundingBox()
  const [c, s] = [geometry.boundingBox!.getCenter(v(0, 0, 0)), geometry.boundingBox!.getSize(v(0, 0, 0))]
  const k = size / Math.max(s.x, s.y, s.z)
  geometry.translate(-c.x, -c.y, -c.z).scale(k, k, k)
  return { geometry, low: (s.y * k) / 2 - deep }
}

const tip = (x: number, y = 0, z = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z))
/**
 * How each lies, so that whoever looks down on it sees what it is. The camera is 35 degrees up, so whatever has a face leans back to show it. A pair
 * is a pair. A sword stands where it struck, leaning, with its flat side to the camera. A gun lies against its grip.
 */
const TURNS: Record<Slot | Hand, THREE.Matrix4> = {
  helm: tip(-0.5, 0.35), chest: tip(-0.4), gloves: tip(-0.35), legs: tip(-0.4, 0.2), boots: tip(-0.12, 0.5), cloak: tip(-0.3),
  weapon: tip(-0.3, 0, 0.62).multiply(new THREE.Matrix4().makeBasis(v(0, 0, 1), v(-1, 0, 0), v(0, -1, 0))),
  gun: tip(-0.6, 0, 0.3).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)),
}

/** Helms with a muzzle, which shows from the side. */
const MUZZLED = ['hound', 'drake', 'wyrm']

function build(item: string): Shape[] {
  const [slot, id] = item.split('/') as [Slot | Hand, string]
  if (slot === 'weapon' || slot === 'gun') {
    const { hand, move, drives } = stand(slot)
    hand.userData.part = slot === 'gun' ? 'gun' : 'hand'
    lay(slot, id, hand, move)
    drives.forEach(([g, drive]) => drive(g, STILL))
    return [settle(flatten(hand, true), SIZES[slot], TURNS[slot], slot === 'weapon' ? 0.1 : 0)]
  }
  if (!isKnight(id as KnightId)) throw new Error(`Nothing looks like ${item}`)
  if (slot === 'cloak') return [settle(drape(id as KnightId), SIZES.cloak, TURNS.cloak)]
  const [joints, paint] = [stand(slot), paints[id as KnightId]]
  // Gloves without hands in them are only tubes, and legs without legs only a skirt.
  const filled = slot === 'gloves' ? [joints.foreL, joints.foreR] : slot === 'legs' ? [joints.thighL, joints.thighR] : []
  if (filled.length) {
    body(joints, { ...paint, body: slot === 'gloves' ? paint.trim : paint.glass }, 'open')
    for (const j of Object.values(joints)) if (j instanceof THREE.Group && !filled.includes(j)) j.remove(...j.children.filter((o) => o instanceof THREE.Mesh))
  }
  ;(modelOf(id as KnightId) as KnightSet)[slot](joints, paint)
  joints.drives.forEach(([g, drive]) => drive(g, STILL))
  return [settle(flatten(joints.all, true), SIZES[slot], slot === 'helm' && MUZZLED.includes(id) ? tip(-0.5, 0.75) : TURNS[slot])]
}

const made = new Map<string, Shape[]>()
/** What an item or a material looks like by itself. Something common comes as several shapes, to be thrown about in any number. */
export function shapesOf(item: string): Shape[] {
  let shapes = made.get(item)
  if (!shapes) made.set(item, (shapes = isStuff(item) ? STUFF[item].bits.map((bit) => { const g = new THREE.Group(); bit(g); return settle(flatten(g), BITS[item]) }) : build(item)))
  return shapes
}
/** All of a material in one heap, about 3 from end to end, for its icon. */
export const heapShape = (id: StuffId) => mergeGeometries(flatten(heapOf(id)))
