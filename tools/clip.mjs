// Reads an animation clip into the numbers the hero is posed with, so that nothing of the clip itself is in the game.
// Usage: node tools/clip.mjs <file.glb> <clip> stride [share of the stride each foot is on the floor], for a `Gait` in `src/render/strides.ts`
//        node tools/clip.mjs <file.glb> <clip> poses <seconds> ..., for key poses in `src/render/motions.ts`
// Made for the CC0 "Universal Animation Library" 1 and 2 by Quaternius:
// https://opengameart.org/content/universal-animation-library and https://opengameart.org/content/universal-animation-library-2
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

const [path, name, what, ...rest_] = process.argv.slice(2)
const D = Number(rest_[0] ?? .3)
const bytes = readFileSync(path)
const long = bytes.readUInt32LE(12)
const file = JSON.parse(bytes.subarray(20, 20 + long).toString())
const data = bytes.subarray(28 + long)
const read = (i) => {
  const { type, count, bufferView, byteOffset = 0, componentType } = file.accessors[i]
  if (componentType !== 5126) throw new Error('Only floats are read')
  const [view, n] = [file.bufferViews[bufferView], { SCALAR: 1, VEC3: 3, VEC4: 4 }[type]]
  return Array.from({ length: count }, (_, k) => Array.from({ length: n }, (_, c) => data.readFloatLE((view.byteOffset ?? 0) + byteOffset + (view.byteStride ?? n * 4) * k + c * 4)))
}
const nodes = file.nodes.map(({ translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1] }) => {
  const o = new THREE.Object3D()
  o.position.fromArray(translation)
  o.quaternion.fromArray(rotation)
  o.scale.fromArray(scale)
  return o
})
file.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])))
const root = new THREE.Object3D().add(...file.scenes[0].nodes.map((i) => nodes[i]))
const tracks = file.animations.find((a) => a.name === name).channels.map(({ target, sampler }, _, all) => {
  const s = file.animations.find((a) => a.name === name).samplers[sampler]
  return { o: nodes[target.node], path: target.path, at: read(s.input).map(([v]) => v), to: read(s.output) }
})
const length = Math.max(...tracks.map((t) => t.at.at(-1)))
/** The second library names its bones another way. */
const OTHER = { hips: 'pelvis', head: 'Head', upper_arm: 'upperarm', forearm: 'lowerarm', shin: 'calf', toe: 'ball', 'f_index.01': 'index_01', 'f_middle.01': 'middle_01', 'f_pinky.01': 'pinky_01' }
const joint = (n) => {
  const [, part, side] = /^(.*?)(?:\.([LR]))?$/.exec(n)
  const other = `${OTHER[part] ?? part}${side ? `_${side.toLowerCase()}` : ''}`
  return nodes[file.nodes.findIndex((o) => o.name === `DEF-${n}` || o.name === other)].getWorldPosition(new THREE.Vector3())
}
const [Q, W] = [new THREE.Quaternion(), new THREE.Quaternion()]

/** The whole body at a share of the clip. */
function body(phase) {
  const t = (((phase % 1) + 1) % 1) * length
  for (const { o, path, at, to } of tracks) {
    let i = 1
    while (i < at.length - 1 && at[i] < t) i++
    const k = Math.min(1, Math.max(0, (t - at[i - 1]) / (at[i] - at[i - 1])))
    if (path === 'rotation') o.quaternion.copy(Q.fromArray(to[i - 1]).slerp(W.fromArray(to[i]), k))
    else (path === 'translation' ? o.position : o.scale).fromArray(to[i - 1].map((v, c) => v + (to[i][c] - v) * k))
  }
  root.updateMatrixWorld(true)
  const side = (s) => Object.fromEntries(['thigh', 'shin', 'foot', 'toe', 'upper_arm', 'forearm', 'hand'].map((n) => [n, joint(`${n}.${s}`)]))
  return { hips: joint('hips'), l: side('L'), r: side('R') }
}
/** Lean, turn and tilt of a part, in the order the game puts them on, from the line across it and the line up it. */
function turns(left, right, low) {
  const x = left.clone().sub(right).normalize()
  const y = left.clone().add(right).multiplyScalar(0.5).sub(low).normalize()
  y.addScaledVector(x, -y.dot(x)).normalize()
  const m = new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))
  const e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ')
  return { lean: e.x, yaw: e.y, roll: e.z, back: m.transpose() }
}

const rest = body(0)
const leg = rest.l.thigh.distanceTo(rest.l.shin) + rest.l.shin.distanceTo(rest.l.foot)
const arm = rest.l.upper_arm.distanceTo(rest.l.forearm) + rest.l.forearm.distanceTo(rest.l.hand)
const flat = (n) => Number(n.toFixed(3))
const say = (v) => String(flat(v)).replace(/^(-?)0\./, '$1.')

// -------------------------------------------------------------------- key poses

/** The pose at a moment, in the channels of `Pose`. The hero's own lengths: a leg of .93, an arm of .72, shoulders .224 out and .46 up. */
function pose(seconds) {
  const b = body(seconds / length)
  const chest = turns(b.l.upper_arm, b.r.upper_arm, b.hips)
  const line = b.l.thigh.clone().sub(b.r.thigh)
  const hipYaw = Math.atan2(-line.z, line.x)
  const [LEG, ARM] = [0.93 / leg, 0.72 / arm]
  const feet = b.l.toe.clone().add(b.r.toe).multiplyScalar(0.5)
  const hand = b.r.hand.clone().sub(b.r.upper_arm).applyMatrix4(chest.back).multiplyScalar(ARM)
  // Held across the palm, so it points the way the knuckles run.
  const blade = joint('f_index.01.R').sub(joint('f_pinky.01.R')).normalize()
  const off = b.l.hand.clone().sub(b.hips).multiplyScalar(LEG)
  return {
    hipX: (b.hips.x - feet.x) * LEG, hipY: 0.1 + (b.hips.y - 0.104) * LEG, hipZ: (b.hips.z - feet.z) * LEG, hipYaw,
    lean: chest.lean, roll: chest.roll, twist: chest.yaw - hipYaw, tilt: Math.atan2(line.y, Math.hypot(line.x, line.z)) - chest.roll / 2,
    step: ((b.l.toe.z - b.r.toe.z) / 2) * LEG / 0.95, spread: ((b.l.toe.x - b.r.toe.x) / 2) * LEG,
    az: Math.atan2(blade.x, blade.z), el: Math.asin(blade.y), px: hand.x - 0.224 + 0.12, py: hand.y + 0.46 - 0.36, pz: hand.z - 0.04,
    offX: off.x + (b.hips.x - feet.x) * LEG, offY: 0.94 + off.y, offZ: off.z + (b.hips.z - feet.z) * LEG,
  }
}
if (what === 'poses') {
  for (const t of rest_) console.log(`  // ${name} at ${t}\n  { ${Object.entries(pose(Number(t))).map(([k, v]) => `${k}: ${say(v)}`).join(', ')} },`)
  process.exit()
}

// -------------------------------------------------------------------- a stride

/** How high the heel and the ball of a flat foot are on this body. */
const [HEEL, sole] = [0.104, 0.015]
// A foot is on the floor while its heel or its ball is.
const FINE = 400
const down = Array.from({ length: FINE }, (_, i) => { const { foot, toe } = body(i / FINE).l; return toe.y < sole + 0.03 || foot.y < HEEL + 0.012 })
const lands = down.findIndex((d, i) => d && !down[(i + FINE - 1) % FINE]) / FINE
let leaves = lands
while (down[Math.round(leaves * FINE) % FINE]) leaves += 1 / FINE
/** Our stride to the clip's, landing on the left foot at 0, with the time on the floor stretched to what our speed needs. */
const clip = (u) => {
  const half = Math.floor(u * 2) / 2
  const k = u - half
  const [d, on] = [Math.min(D, 0.499), Math.min(leaves - lands, 0.499)]
  return lands + half + (k < d ? (k / d) * on : on + ((k - d) / (0.5 - d)) * (0.5 - on))
}
const over = (n, f) => Array.from({ length: n }, (_, i) => f(i / n))

const at = (u) => {
  const b = body(clip(u))
  const chest = turns(b.l.upper_arm, b.r.upper_arm, b.hips)
  const line = b.l.thigh.clone().sub(b.r.thigh)
  const hand = b.l.hand.clone().sub(b.l.upper_arm).applyMatrix4(chest.back).divideScalar(arm)
  return { ...chest, hipY: b.hips.y / leg, hipX: b.hips.x / leg, hipYaw: Math.atan2(-line.z, line.x), tilt: Math.atan2(line.y, Math.hypot(line.x, line.z)), hand }
}
const stride = over(16, at)
/** Both halves of a stride are made the same, so that the run cannot limp. */
const same = (key) => { const v = stride.map((s) => s[key]); const all = v.reduce((a, b) => a + b) / 16; return Array.from({ length: 8 }, (_, i) => flat((v[i] + v[i + 8]) / 2 - all)) }
const mirrored = (key) => Array.from({ length: 8 }, (_, i) => flat((stride[i][key] - stride[i + 8][key]) / 2))

/** How far the heel is up, in radians. It can go right over the toes, so the way the foot points has to count. */
const pitch = ({ foot, toe }) => Math.atan2(foot.y - toe.y, toe.z - foot.z)
const level = Math.atan2(HEEL - sole, 0.148)
const foot = (from, to) => Array.from({ length: 9 }, (_, i) => {
  const { hips, l } = body(from + ((to - from) * i) / 8)
  return { ahead: (l.toe.z - hips.z) / leg, up: (l.toe.y - sole) / leg, pitch: pitch(l) - level }
})
const [on, off] = [foot(lands, leaves), foot(leaves, lands + 1)]
const [back, front] = [off[0].ahead, off[8].ahead]
console.log(`// ${name}: ${length.toFixed(3)} s, on the floor ${(leaves - lands).toFixed(2)} of it, from ${front.toFixed(2)} ahead to ${back.toFixed(2)} behind (in legs). Mean lean ${(stride.reduce((a, s) => a + s.lean, 0) / 16).toFixed(2)}, hips ${(stride.reduce((a, s) => a + s.hipY, 0) / 16).toFixed(2)} legs up.`)
const row = (n, v) => console.log(`  ${n}: [${v.map(say).join(', ')}],`)
row('hipY', same('hipY')); row('hipX', mirrored('hipX')); row('hipYaw', mirrored('hipYaw')); row('tilt', mirrored('tilt'))
row('lean', same('lean')); row('chestYaw', mirrored('yaw')); row('chestRoll', mirrored('roll'))
for (const c of ['x', 'y', 'z']) row(`hand${c.toUpperCase()}`, stride.map((s) => s.hand[c]))
row('ahead', off.map((f) => (f.ahead - back) / (front - back))); row('lift', off.map((f) => Math.max(0, f.up))); row('heelOff', off.map((f) => f.pitch)); row('heelOn', on.map((f) => f.pitch))
