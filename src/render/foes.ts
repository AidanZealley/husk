import * as THREE from 'three'
import { FOES } from '../sim/foes'
import type { Foe, FoeKind } from '../sim/run'
import { decal, neon, toon } from './materials'
import { bake, box, cyl, part } from './parts'

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.15, 1.15) })

export class FoeView {
  readonly root = new THREE.Group()
  private body = new THREE.Group()
  private arms: THREE.Group[] = []
  private legs: THREE.Group[] = []
  private meshes: { mesh: THREE.Mesh; mat: THREE.Material }[] = []
  private warn: THREE.Mesh
  private warnMat: THREE.ShaderMaterial
  private flashing = false

  constructor(readonly kind: FoeKind, color: string, glow: string) {
    const spec = FOES[kind]
    const mat = toon({ color, grime: 0.35 })
    const dark = toon({ color: new THREE.Color(color).multiplyScalar(0.55), grime: 0.2 })
    const hot = neon(glow, 2.4)
    this.root.add(this.body)
    const limb = (list: THREE.Group[], x: number, y: number, z = 0) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      this.body.add(g)
      list.push(g)
      return g
    }

    if (kind === 'husk') {
      part(this.body, cyl(0.34, 0.2, 0.62, 6), mat, 0, 1, 0.05, [0.35, 0, 0])
      part(this.body, box(0.2, 0.2, 0.1), hot, 0, 1.02, 0.34)
      part(this.body, new THREE.IcosahedronGeometry(0.21, 0), mat, 0, 1.42, 0.3)
      part(this.body, box(0.24, 0.06, 0.08), hot, 0, 1.43, 0.48)
      part(this.body, box(0.1, 0.5, 0.1), dark, 0.12, 1.4, -0.25, [-0.7, 0, 0.2])
      for (const s of [-1, 1]) {
        const leg = limb(this.legs, s * 0.16, 0.7)
        part(leg, box(0.13, 0.7, 0.15), dark, 0, -0.34, 0)
        const arm = limb(this.arms, s * 0.42, 1.22, 0.1)
        part(arm, box(0.13, 0.5, 0.13), dark, 0, -0.22, 0)
        part(arm, new THREE.ConeGeometry(0.1, 0.85, 4), mat, 0, -0.8, 0.08, [Math.PI - 0.15, 0, 0])
      }
    } else if (kind === 'acolyte') {
      part(this.body, new THREE.ConeGeometry(0.5, 1.4, 7), mat, 0, 0.85, 0)
      part(this.body, new THREE.ConeGeometry(0.28, 0.6, 6), dark, 0, 1.62, 0.05, [0.25, 0, 0])
      part(this.body, box(0.22, 0.07, 0.07), hot, 0, 1.52, 0.24)
      part(this.body, new THREE.TorusGeometry(0.42, 0.035, 4, 14), hot, 0, 1.75, -0.22)
      const arm = limb(this.arms, 0.48, 1.2, 0.2)
      part(arm, box(0.06, 1.9, 0.06), dark, 0, 0, 0)
      part(arm, new THREE.OctahedronGeometry(0.17), hot, 0, 1.08, 0)
    } else {
      part(this.body, cyl(0.88, 0.55, 1.25, 7), mat, 0, 1.45, 0, [0.15, 0, 0])
      part(this.body, box(0.62, 0.5, 0.2), hot, 0, 1.45, 0.62)
      for (let i = -1; i < 2; i++) part(this.body, box(0.09, 0.62, 0.12), dark, i * 0.2, 1.45, 0.72)
      part(this.body, new THREE.IcosahedronGeometry(0.28, 0), dark, 0, 2.22, 0.35)
      part(this.body, box(0.3, 0.08, 0.1), hot, 0, 2.24, 0.6)
      for (const s of [-1, 1]) {
        part(this.body, cyl(0.12, 0.17, 0.9, 5), dark, s * 0.35, 2.35, -0.5, [-0.3, 0, 0])
        part(this.body, box(0.6, 0.45, 0.7), mat, s * 0.95, 2.02, 0, [0, 0, -s * 0.3])
        const leg = limb(this.legs, s * 0.36, 0.95)
        part(leg, box(0.36, 0.9, 0.42), dark, 0, -0.45, 0)
        const arm = limb(this.arms, s * 1.05, 1.85, 0.05)
        part(arm, box(0.3, 0.75, 0.32), dark, 0, -0.4, 0)
        part(arm, box(0.62, 0.68, 0.66), mat, 0, -1.05, 0.05)
        part(arm, box(0.66, 0.12, 0.7), hot, 0, -0.85, 0.05)
      }
    }
    bake(this.body)
    this.body.traverse((o) => { if (o instanceof THREE.Mesh) this.meshes.push({ mesh: o, mat: o.material as THREE.Material }) })

    // The warning is drawn from the same numbers the simulation uses to land the hit.
    const line = spec.reach === 0
    this.warnMat = decal(line
      ? `uniform float p,rise; uniform vec3 col; void main(){
          float x=abs(vUv.x*2.-1.); if(x>.9-.55*p) discard;
          gl_FragColor=vec4(col*1.5, (1.-vUv.y)*(.25+.6*p)*step(.35,fract(vUv.y*9.-uTime*3.))); }`
      : `uniform float p,rise; uniform vec3 col; void main(){
          float r=length(vP.xz)/${spec.reach.toFixed(2)}; float a=abs(atan(vP.x,vP.z));
          if(rise>.0){ if(r>.32||r<.25*rise) discard; gl_FragColor=vec4(col*1.6,.8); return; }
          if(r>1.||a>${spec.arc.toFixed(3)}) discard;
          bool rim=r>.955||(${spec.arc.toFixed(3)}<3. && (${spec.arc.toFixed(3)}-a)*r<.03);
          gl_FragColor=vec4(col*(rim?1.9:1.2), rim?.95:(r<p?.5:.16)); }`,
      { p: { value: 0 }, rise: { value: 0 }, col: { value: new THREE.Color(glow) } })
    const g = line ? new THREE.PlaneGeometry(0.7, 9).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 5) : new THREE.CircleGeometry(spec.reach, 40).rotateX(-Math.PI / 2)
    this.warn = new THREE.Mesh(g, this.warnMat)
    this.warn.position.y = 0.13
    this.root.add(this.warn)
  }

  /** Shows every material this view can use, for the warm-up frame. */
  prepare() {
    this.root.visible = this.warn.visible = true
    this.root.position.set(3, 0, 3)
  }

  /** A killed foe is thrown, spinning, until it breaks apart. */
  tumble(x: number, y: number, z: number, dx: number, dz: number, turns: number) {
    this.root.position.set(x, 0, z)
    this.body.position.y = y
    this.warn.visible = false
    // Tip over away from the blow, whatever way the foe was facing.
    const s = Math.sin(this.root.rotation.y)
    const c = Math.cos(this.root.rotation.y)
    this.body.rotation.set((dx * s + dz * c) * turns, 0, -(dx * c - dz * s) * turns)
    this.arms.forEach((a, i) => { a.rotation.set(-1.6 - turns, 0, i ? -0.9 : 0.9) })
    if (this.flashing) this.setFlash(false)
  }

  private setFlash(on: boolean) {
    this.flashing = on
    for (const m of this.meshes) m.mesh.material = on ? flashMat : m.mat
  }

  pose(f: Foe, time: number, warning: number) {
    const spec = FOES[this.kind]
    const { kind, t } = f.action
    const wind = kind === 'windup' ? clamp(t / (spec.windup * warning)) : 0
    const strike = kind === 'strike' ? 1 : kind === 'recover' ? Math.max(0, 1 - t / 0.35) : 0
    const rise = kind === 'rise' ? clamp(t / 0.9) : 1
    const walk = Math.sin(time * (this.kind === 'brute' ? 5 : 9) + f.phase) * Math.min(1, Math.hypot(f.vx, f.vz) / 2)
    this.root.position.set(f.x, 0, f.z)
    this.root.rotation.y = f.facing
    this.body.position.y = (rise - 1) * (this.kind === 'brute' ? 2.8 : 2) + (this.kind === 'acolyte' ? Math.sin(time * 2.4 + f.phase) * 0.1 + 0.12 : Math.abs(walk) * 0.06)
    this.body.rotation.set(kind === 'stagger' ? -0.95 * (1 - t / 0.32) ** 2 : -wind * 0.34 + strike * 0.6, 0, kind === 'stagger' ? Math.sin(f.phase * 9) * 0.35 * (1 - t / 0.32) : 0)
    // A tremble at the end of the wind-up is the cue to dodge.
    this.body.position.x = wind > 0.55 ? Math.sin(time * 90) * 0.035 : 0
    // Squash on impact.
    const squash = f.flash / 0.09
    this.body.scale.set(1 + squash * 0.22, 1 - squash * 0.16, 1 + squash * 0.22)
    this.legs.forEach((l, i) => { l.rotation.x = walk * (i ? -0.7 : 0.7) })
    this.arms.forEach((a, i) => {
      if (this.kind === 'acolyte') a.rotation.set(-wind * 0.35 + strike * 0.7, 0, 0)
      else a.rotation.set(walk * (i ? 0.4 : -0.4) - 0.25 - wind * 2.3 + strike * -0.9, 0, 0)
    })
    this.warn.visible = wind > 0 || (rise < 1 && spec.reach > 0)
    this.warnMat.uniforms.p.value = wind
    this.warnMat.uniforms.rise.value = rise < 1 ? 1 - rise : 0
    const flash = f.flash > 0.03
    if (flash !== this.flashing) this.setFlash(flash)
  }
}
