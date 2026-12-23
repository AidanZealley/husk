import * as THREE from 'three'
import { FOES } from '../sim/foes'
import type { Blow, Foe, FoeKind, Run } from '../sim/run'
import { buildModels, type Model, type Part } from './foes'
import { decal, toon } from './materials'
import { type Body, impact, newBody, pose } from './moves'

const HOLD = 72
const KINDS: FoeKind[] = ['husk', 'acolyte', 'brute']
const UP = new THREE.Vector3(0, 1, 0)
/** How long a dying brute burns before it bursts. */
const THROES = 0.5

/** Something the crowd did that deserves an effect. The stage decides what each looks like. */
export type Moment = { type: 'step' | 'land' | 'erupt'; x: number; z: number; dx: number; dz: number }

/** A piece of a killed enemy: several parts tumbling together until they hit the floor and come apart. */
type Wreck = {
  parts: { part: Part; at: THREE.Matrix4 }[]
  pos: THREE.Vector3
  vel: THREE.Vector3
  turn: THREE.Quaternion
  axis: THREE.Vector3
  spin: number
  /** Height of the centre when lying on the floor. */
  low: number
  t: number
  landed: number
  heat: number
}
type Dying = { body: Body; blow: Blow; dx: number; dz: number; t: number }

const M = new THREE.Matrix4()
const N = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const V = new THREE.Vector3()
const ONE = new THREE.Vector3(1, 1, 1)
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/**
 * Draws every enemy, living and dead. Each kind of part is one instanced mesh, refilled from nothing every
 * frame, so a crowd costs the same number of draw calls as one enemy and no pool has to be kept in step.
 */
export class Crowd {
  private models: Record<FoeKind, Model>
  private bodies = new Map<number, Body>()
  private dying: Dying[] = []
  private wrecks: Wreck[] = []
  private warnings: Record<FoeKind, THREE.InstancedMesh>

  constructor(scene: THREE.Scene, look: { color: string; glow: string }, private tell: (m: Moment) => void) {
    const ember = new THREE.Color(look.glow).multiplyScalar(2.6).toArray().map((n) => n.toFixed(3)).join(',')
    const own = new THREE.Color(look.color)
    const hue = own.multiplyScalar(1 / (own.r * 0.3 + own.g * 0.6 + own.b * 0.1)).toArray().map((n) => n.toFixed(3)).join(',')
    const rim = new THREE.Color(look.glow).lerp(new THREE.Color('#ffffff'), 0.25).multiplyScalar(0.55).toArray().map((n) => n.toFixed(3)).join(',')
    // Each instance carries flash (turns it white), heat (drives its lights) and burn (eats it away).
    const material = toon({
      grime: 0.25,
      vertexHead: 'attribute vec3 aState; varying vec3 vState;',
      vertex: 'vState = aState;',
      fragmentHead: 'varying vec3 vState;',
      // Lamps decide how bright an enemy is but only partly what colour, so it keeps its own hue on any floor.
      // A rim in the world's glow separates them from a floor lit by the same lamps.
      // Anything still under the floor is cut away, or mirrored floors would show it.
      after: `if(vW.y<0.) discard;
        o=mix(o,vec3(${hue})*dot(o,vec3(.3,.6,.1)),.7);
        o+=vec3(${rim})*pow(1.-abs(normalize(vNormal).z),2.5)*(.35+.65*max(0.,normalize(vNormal).y+.3));
        if(max(vColor.r,max(vColor.g,vColor.b))>1.) o=vColor.rgb*vState.y;
        if(vState.z>0.){ float n=vn(vW.xz*8.+vW.y*6.)-vState.z*1.25+.2; if(n<0.) discard; if(n<.16) o=vec3(${ember}); }
        o=mix(o,vec3(1.15),vState.x);`,
    })
    material.vertexColors = true
    this.models = buildModels(look, (g) => {
      const mesh = new THREE.InstancedMesh(g, material, HOLD)
      const state = new THREE.InstancedBufferAttribute(new Float32Array(HOLD * 3), 3).setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('aState', state)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      scene.add(mesh)
      return { mesh, state }
    })
    this.warnings = Object.fromEntries(KINDS.map((k) => {
      const mesh = new THREE.InstancedMesh(...warning(k, look.glow), HOLD)
      mesh.setColorAt(0, new THREE.Color())
      mesh.frustumCulled = false
      scene.add(mesh)
      return [k, mesh]
    })) as Record<FoeKind, THREE.InstancedMesh>
  }

  /** Puts one of everything in view, so the warm-up frame compiles every shader. */
  prepare() {
    this.clear()
    M.makeTranslation(3, 0, 3)
    for (const kind of KINDS) {
      for (const p of this.models[kind].parts) this.put(p, M, 0, 1, 0)
      this.warn(kind, M, 0.5, 0)
    }
    this.flush()
  }

  hit(id: number, blow: Blow, dx: number, dz: number) {
    const b = this.bodies.get(id)
    if (b) impact(b, blow, dx, dz)
  }

  kill(id: number, blow: Blow, dx: number, dz: number) {
    const b = this.bodies.get(id)
    if (!b) return
    this.bodies.delete(id)
    if (b.kind === 'brute') {
      impact(b, blow, dx, dz)
      this.dying.push({ body: b, blow, dx, dz, t: 0 })
    } else this.wreck(b, blow, dx, dz)
  }

  draw(run: Run, time: number, dt: number, warning: number) {
    this.clear()
    const frozen = run.freeze > 0
    const step = frozen ? 0 : dt
    const alive = new Set<number>()
    for (const f of run.foes) {
      alive.add(f.id)
      let b = this.bodies.get(f.id)
      if (!b) this.bodies.set(f.id, (b = newBody(f, this.models[f.kind].parts.length)))
      const foot = pose(b, f, this.models[f.kind], time, step, warning)
      if (foot) this.tell({ type: 'step', x: f.x + foot.x, z: f.z + foot.z, dx: 0, dz: 0 })
      const white = f.flash > 0.03
      // Whatever was struck shudders while time stands still.
      if (frozen && f.flash > 0) this.shudder(b, time)
      this.drawBody(b, white ? 1 : 0)
      this.warnFor(f, warning)
    }
    for (const id of this.bodies.keys()) if (!alive.has(id)) this.bodies.delete(id)

    this.dying = this.dying.filter((d) => {
      d.t += step
      const { body } = d
      const k = d.t / (d.blow === 'slam' ? THROES * 0.7 : THROES)
      if (k >= 1) {
        this.wreck(body, d.blow, d.dx, d.dz)
        this.tell({ type: 'erupt', x: body.x, z: body.z, dx: d.dx, dz: d.dz })
        return false
      }
      pose(body, null, this.models.brute, time, step, warning, k)
      this.shudder(body, time, frozen ? 1 : k)
      // It flickers white faster and faster before it goes.
      this.drawBody(body, frozen || Math.sin(k * k * 34) > 0.75 ? 1 : 0)
      return true
    })
    const more: Wreck[] = []
    this.wrecks = this.wrecks.filter((w) => this.fly(w, step, more))
    this.wrecks.push(...more)
    for (const w of this.wrecks) {
      M.compose(w.pos, w.turn, ONE)
      const burn = w.parts.length > 1 ? 0 : Math.max(0, w.landed - 0.12) / 0.55
      for (const p of w.parts) this.put(p.part, N.multiplyMatrices(M, p.at), w.t === 0 ? 1 : 0, w.heat, burn)
    }
    this.flush()
  }

  private shudder(b: Body, time: number, k = 1) {
    const by = Math.sin(time * 120) * 0.055 * k
    for (const m of b.shown) { m.elements[12] += by; m.elements[14] -= by }
  }

  private drawBody(b: Body, flash: number) {
    const { parts } = this.models[b.kind]
    for (let i = 0; i < parts.length; i++) this.put(parts[i], b.shown[i], flash, b.now.heat, 0)
  }

  // ---------------------------------------------------------------- the dead

  /** Each blow kills in its own way: cuts halve, the slam scatters, a bolt knocks the whole body flat. */
  private wreck(b: Body, blow: Blow, dx: number, dz: number) {
    const { parts } = this.models[b.kind]
    const all = parts.map((_, i) => i)
    if (b.kind === 'brute') {
      for (const i of all) this.launch(b, [i], rand(-3.5, 3.5) + dx * 2, rand(3.5, 8), rand(-3.5, 3.5) + dz * 2, V.randomDirection(), rand(4, 9))
      return
    }
    if (blow === 'slam') {
      for (const i of all) this.launch(b, [i], dx * rand(2, 6.5) + rand(-3, 3), rand(4, 9), dz * rand(2, 6.5) + rand(-3, 3), V.randomDirection(), rand(7, 15))
    } else if (blow === 'bolt') {
      this.launch(b, all, dx * 5.5, 2, dz * 5.5, V.set(dz, 0, -dx), 5.2)
    } else {
      // The top half leaves along the cut while the legs are still standing.
      const way = blow === 'cut' ? 1 : -1
      const [tx, tz] = [dz * way, -dx * way]
      this.launch(b, all.filter((i) => parts[i].upper), dx * 4.6 + tx * 3.2, 5.2, dz * 4.6 + tz * 3.2, V.set(dz * 0.6 + tz * 0.3, -way, -dx * 0.6 - tx * 0.3).normalize(), 9.5)
      this.launch(b, all.filter((i) => !parts[i].upper), dx * 2.4, 1.2, dz * 2.4, V.set(dz, 0, -dx), 3.6)
    }
  }

  private launch(b: Body, which: number[], vx: number, vy: number, vz: number, axis: THREE.Vector3, spin: number) {
    const { parts } = this.models[b.kind]
    // `axis` is often the shared scratch vector, so it is copied before anything here reuses it.
    const about = axis.clone()
    const pos = new THREE.Vector3()
    for (const i of which) pos.add(V.copy(parts[i].centre).applyMatrix4(b.shown[i]))
    pos.divideScalar(which.length)
    this.wrecks.push({
      parts: which.map((i) => ({ part: parts[i], at: new THREE.Matrix4().makeTranslation(-pos.x, -pos.y, -pos.z).multiply(b.shown[i]) })),
      pos, vel: new THREE.Vector3(vx, vy, vz), turn: new THREE.Quaternion(), axis: about, spin,
      low: which.length > 1 ? 0.34 : parts[which[0]].low, t: 0, landed: 0, heat: b.kind === 'brute' ? 2 : 1,
    })
  }

  /** Moves a wreck. Returns false once it is gone, and adds what it broke into to `more`. */
  private fly(w: Wreck, dt: number, more: Wreck[]) {
    if (!dt) return true
    w.t += dt
    w.vel.y -= 21 * dt
    w.pos.addScaledVector(w.vel, dt)
    w.turn.premultiply(Q.setFromAxisAngle(w.axis, w.spin * dt))
    w.heat *= Math.exp(-dt * 1.6)
    if (w.landed) w.landed += dt
    if (w.pos.y <= w.low && w.vel.y < 0) {
      if (w.parts.length > 1) {
        this.tell({ type: 'land', x: w.pos.x, z: w.pos.z, dx: w.vel.x, dz: w.vel.z })
        M.compose(w.pos, w.turn, ONE)
        for (const { part, at } of w.parts) {
          const world = new THREE.Matrix4().multiplyMatrices(M, at)
          const pos = part.centre.clone().applyMatrix4(world)
          world.elements[12] -= pos.x
          world.elements[13] -= pos.y
          world.elements[14] -= pos.z
          const out = V.subVectors(pos, w.pos).multiplyScalar(3.2)
          more.push({
            parts: [{ part, at: world }], pos, turn: new THREE.Quaternion(), axis: new THREE.Vector3().randomDirection(), spin: rand(4, 10),
            vel: new THREE.Vector3(w.vel.x * 0.55 + out.x + rand(-0.8, 0.8), rand(1.4, 3.6), w.vel.z * 0.55 + out.z + rand(-0.8, 0.8)),
            low: part.low, t: w.t, landed: 0, heat: w.heat,
          })
        }
        return false
      }
      w.pos.y = w.low
      w.landed ||= dt
      const hard = w.vel.y < -2.2
      w.vel.set(w.vel.x * 0.55, hard ? w.vel.y * -0.34 : 0, w.vel.z * 0.55)
      w.spin *= hard ? 0.5 : 0
    }
    return w.landed < 0.72
  }

  // ---------------------------------------------------------------- warnings

  private warnFor(f: Foe, warning: number) {
    const spec = FOES[f.kind]
    const { kind, t } = f.action
    const wind = kind === 'windup' ? Math.min(1, t / (spec.windup * warning)) : 0
    const rise = kind === 'rise' && spec.reach > 0 ? 1 - Math.min(1, Math.max(0, t / 0.9)) : 0
    if (!wind && !rise) return
    this.warn(f.kind, M.compose(V.set(f.x, 0.13, f.z), Q.setFromAxisAngle(UP, f.facing), ONE), wind, rise)
  }

  private warn(kind: FoeKind, at: THREE.Matrix4, wind: number, rise: number) {
    const mesh = this.warnings[kind]
    if (mesh.count >= HOLD) return
    mesh.setMatrixAt(mesh.count, at)
    mesh.instanceColor!.setXYZ(mesh.count++, wind, rise, 0)
  }

  // ---------------------------------------------------------------- instances

  private put({ mesh, state }: Part, at: THREE.Matrix4, flash: number, heat: number, burn: number) {
    if (mesh.count >= HOLD) return
    mesh.setMatrixAt(mesh.count, at)
    state.setXYZ(mesh.count++, flash, heat, burn)
  }

  private clear() {
    for (const k of KINDS) {
      this.warnings[k].count = 0
      for (const p of this.models[k].parts) p.mesh.count = 0
    }
  }

  private flush() {
    const send = (mesh: THREE.InstancedMesh, extra: THREE.BufferAttribute) => {
      if (!(mesh.visible = mesh.count > 0)) return
      for (const [a, size] of [[mesh.instanceMatrix, 16], [extra, 3]] as const) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, mesh.count * size)
        a.needsUpdate = true
      }
    }
    for (const k of KINDS) {
      send(this.warnings[k], this.warnings[k].instanceColor!)
      for (const p of this.models[k].parts) send(p.mesh, p.state)
    }
  }
}

/** Attack warnings are drawn from the same numbers the simulation uses to land the hit. */
function warning(kind: FoeKind, glow: string): [THREE.BufferGeometry, THREE.Material] {
  const { reach, arc } = FOES[kind]
  const col = { col: { value: new THREE.Color(glow) } }
  if (!reach)
    return [new THREE.PlaneGeometry(0.7, 9).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 5), decal(`uniform vec3 col; void main(){
      float p=vI.x; float x=abs(vUv.x*2.-1.); if(x>.9-.55*p) discard;
      gl_FragColor=vec4(col*1.5, (1.-vUv.y)*(.25+.6*p)*step(.35,fract(vUv.y*9.-uTime*3.))); }`, col)]
  return [new THREE.CircleGeometry(reach, 40).rotateX(-Math.PI / 2), decal(`uniform vec3 col; void main(){
      float p=vI.x, rise=vI.y; float r=length(vP.xz)/${reach.toFixed(2)}; float a=abs(atan(vP.x,vP.z));
      if(rise>.0){ if(r>.32||r<.25*rise) discard; gl_FragColor=vec4(col*1.6,.8); return; }
      if(r>1.||a>${arc.toFixed(3)}) discard;
      bool rim=r>.955||(${arc.toFixed(3)}<3. && (${arc.toFixed(3)}-a)*r<.03);
      gl_FragColor=vec4(col*(rim?1.9:1.2), rim?.95:(r<p?.5:.16)); }`, col)]
}
