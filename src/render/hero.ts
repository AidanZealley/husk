import * as THREE from 'three'
import type { Hero } from '../sim/run'
import { additive, neon, toon } from './materials'
import { bake, box, cyl, part } from './parts'

export type Kit = { body: string; trim: string; cloth: string; skin: string; glow: string; helm: 'visor' | 'crown' | 'hood' }
export type WeaponKind = 'blade' | 'hammer' | 'glaive'

/** Weapons point along +Z from the hand. */
function weapon(kind: WeaponKind, kit: Kit, glow: string) {
  const g = new THREE.Group()
  const steel = toon({ color: kit.trim })
  const dark = toon({ color: kit.body })
  const hot = neon(glow, 2.6)
  if (kind === 'blade') {
    part(g, box(0.07, 0.07, 0.42), dark, 0, 0, 0)
    part(g, box(0.38, 0.09, 0.09), steel, 0, 0, 0.24)
    part(g, box(0.05, 0.17, 1.35), steel, 0, 0.03, 0.92)
    part(g, box(0.075, 0.075, 1.45), hot, 0, -0.06, 0.98)
  } else if (kind === 'hammer') {
    part(g, box(0.09, 0.09, 1.5), dark, 0, 0, 0.45)
    part(g, box(0.85, 0.48, 0.48), steel, 0, 0, 1.25)
    part(g, box(0.16, 0.56, 0.56), hot, 0.24, 0, 1.25)
    part(g, box(0.16, 0.56, 0.56), hot, -0.24, 0, 1.25)
  } else {
    part(g, box(0.075, 0.075, 2), dark, 0, 0, 0.1)
    for (const s of [1, -1]) {
      part(g, box(0.05, 0.34, 0.72), steel, 0, 0, s * 1.25 + 0.05)
      part(g, box(0.08, 0.1, 0.95), hot, 0, s * 0.17, s * 1.33 + 0.05)
    }
  }
  return g
}

export class HeroView {
  readonly root = new THREE.Group()
  private body = new THREE.Group()
  private legs: THREE.Group[] = []
  private arm = new THREE.Group()
  private off = new THREE.Group()
  private hand = new THREE.Group()
  private cape: THREE.Mesh
  private arcMat: THREE.ShaderMaterial
  private light: THREE.PointLight
  private shades: THREE.Mesh[] = []

  constructor(private kit: Kit) {
    const body = toon({ color: kit.body, grime: 0.15 })
    const trim = toon({ color: kit.trim })
    const cloth = toon({ color: kit.cloth, double: true })
    const hot = neon(kit.glow, 2.4)
    this.root.add(this.body)
    this.root.scale.setScalar(1.22)
    for (const s of [-1, 1]) {
      const leg = new THREE.Group()
      leg.position.set(s * 0.15, 0.72, 0)
      part(leg, box(0.2, 0.42, 0.22), body, 0, -0.2, 0)
      part(leg, box(0.24, 0.34, 0.27), trim, 0, -0.5, 0.01)
      part(leg, box(0.24, 0.1, 0.38), body, 0, -0.67, 0.06)
      this.legs.push(leg)
      this.root.add(leg)
    }
    part(this.body, cyl(0.33, 0.23, 0.62), body, 0, 1.03, 0)
    part(this.body, box(0.42, 0.34, 0.12), trim, 0, 1.16, 0.22, [-0.12, 0, 0])
    part(this.body, box(0.1, 0.1, 0.06), hot, 0, 1.18, 0.3)
    part(this.body, cyl(0.27, 0.36, 0.26), cloth, 0, 0.72, 0)
    part(this.body, box(0.4, 0.2, 0.36), trim, -0.41, 1.36, 0, [0, 0, 0.35])
    part(this.body, box(0.3, 0.16, 0.3), trim, 0.39, 1.33, 0, [0, 0, -0.35])
    part(this.body, box(0.34, 0.05, 0.05), hot, -0.43, 1.45, 0.12, [0, 0, 0.35])

    const head = new THREE.Group()
    head.position.set(0, 1.62, 0.03)
    this.body.add(head)
    if (kit.helm === 'visor') {
      part(head, new THREE.IcosahedronGeometry(0.25, 1), body)
      part(head, box(0.36, 0.09, 0.2), hot, 0, 0.02, 0.15)
      part(head, box(0.05, 0.3, 0.4), trim, 0, 0.2, -0.08, [-0.4, 0, 0])
      for (const s of [-1, 1]) part(head, box(0.04, 0.34, 0.07), trim, s * 0.24, 0.16, -0.05, [-0.5, 0, 0])
    } else if (kit.helm === 'crown') {
      part(head, cyl(0.23, 0.26, 0.42, 7), trim)
      part(head, box(0.3, 0.06, 0.1), hot, 0, 0.03, 0.2)
      for (const s of [-1, 1]) {
        part(head, new THREE.ConeGeometry(0.075, 0.36, 4), trim, s * 0.3, 0.2, 0, [0, 0, -s * 0.85])
        part(head, new THREE.ConeGeometry(0.06, 0.34, 4), trim, s * 0.42, 0.42, 0, [0, 0, s * 0.15])
      }
    } else {
      part(head, new THREE.IcosahedronGeometry(0.2, 1), toon({ color: kit.skin }), 0, 0, 0.05)
      part(head, new THREE.ConeGeometry(0.31, 0.62, 7), cloth, 0, 0.1, -0.06, [-0.35, 0, 0])
      part(head, box(0.22, 0.05, 0.05), hot, 0, 0.0, 0.24)
    }

    const cg = new THREE.PlaneGeometry(0.72, 1.15, 5, 5).translate(0, -0.575, 0)
    this.cape = part(this.body, cg, cloth, 0, 1.42, -0.26)

    for (const [g, s] of [[this.arm, 1], [this.off, -1]] as const) {
      g.position.set(s * 0.42, 1.3, 0)
      part(g, box(0.15, 0.36, 0.17), body, 0, -0.18, 0)
      part(g, box(0.19, 0.28, 0.21), trim, 0, -0.44, 0.04)
      this.body.add(g)
    }
    this.hand.position.set(0, -0.58, 0.08)
    this.arm.add(this.hand)
    // Off hand carries the gun.
    part(this.off, box(0.13, 0.18, 0.5), trim, 0, -0.6, 0.2)
    part(this.off, box(0.07, 0.07, 0.42), hot, 0, -0.55, 0.3)

    this.arcMat = additive(`uniform float p,dir,spin; uniform vec3 col; void main(){
        float a=atan(vP.x,vP.z)*dir; float reach=mix(1.75,3.05,spin);
        float head=mix(-reach, reach, p); float t=head-a; if(spin>.5 && t<0.) t+=6.283;
        float len=mix(1.7,2.6,spin)*smoothstep(1.35,.7,p)+.05;
        float k=t/len; float r=length(vP.xz);
        if(t<0.||k>1.||(spin<.5&&a<-reach)) discard;
        float inner=mix(1.0,2.25,pow(k,.7)); if(r<inner) discard;
        float edge=(r-inner)/(2.5-inner);
        gl_FragColor=vec4(edge>.8-.2*(1.-k)?vec3(1.7):col*(.55+edge*.7), (1.-k)*.9); }`, {
      p: { value: 1 }, dir: { value: 1 }, spin: { value: 0 }, col: { value: new THREE.Color(kit.glow) },
    })
    this.cape.name = 'cape' // keeps its own geometry, which moves every frame
    bake(this.root)
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.5, 48, 1).rotateX(Math.PI / 2), this.arcMat)
    arc.name = 'arc'
    arc.position.y = 0.95
    arc.frustumCulled = false
    this.root.add(arc)
    this.light = new THREE.PointLight(kit.glow, 1.8, 5, 1.5)
    this.light.position.set(0.4, 1.5, 1.2)
    this.root.add(this.light)
    this.equip('blade', kit.glow)
  }

  equip(kind: WeaponKind, glow: string) {
    this.hand.clear()
    const held = weapon(kind, this.kit, glow)
    bake(held)
    this.hand.add(held)
    this.arcMat.uniforms.col.value.set(glow)
    this.light.color.set(glow)
    this.outlineWhenHidden(glow)
  }

  /** Draws a flat copy of the hero wherever scenery or a crowd covers them. */
  private outlineWhenHidden(glow: string) {
    for (const s of this.shades) s.removeFromParent()
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(0.55), depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide })
    const solid: THREE.Mesh[] = []
    this.root.traverse((o) => { if (o instanceof THREE.Mesh && o.name !== 'arc') solid.push(o) })
    this.shades = solid.map((o) => {
      o.renderOrder = 2
      const s = new THREE.Mesh(o.geometry, m)
      s.renderOrder = 1
      o.add(s)
      return s
    })
  }

  /** Dash lean and stride are visual only, so the view owns them. */
  private lean = 0
  private stride = 0

  pose(hero: Hero, t: number, dt: number) {
    const act = hero.action
    const speed = Math.hypot(hero.vx, hero.vz)
    this.lean += ((act.kind === 'dash' ? 1 : 0) - this.lean) * Math.min(1, dt * 22)
    this.stride += speed * dt * 1.9
    const h = {
      stride: this.stride, dash: this.lean, gun: hero.shotWait,
      swing: act.kind === 'swing' ? act.t : 1, combo: act.kind === 'swing' ? act.n : 0,
    }
    this.root.position.set(hero.x, 0, hero.z)
    this.root.rotation.y = hero.facing
    const down = act.kind === 'dead' ? Math.min(1, act.t * 2.4) : 0
    this.root.rotation.z = down * 1.4
    this.root.position.y = down * 0.25
    // Blink while protected, so the safe window is readable.
    this.root.visible = down > 0 || act.kind === 'dash' || hero.safe <= 0 || Math.sin(t * 45) > -0.4
    const run = act.kind === 'hurt' ? 0 : Math.min(1, speed / 6)
    const s = Math.sin(h.stride)
    this.legs[0].rotation.x = s * 0.95 * run
    this.legs[1].rotation.x = -s * 0.95 * run
    this.body.position.y = Math.abs(Math.cos(h.stride)) * 0.09 * run + Math.sin(t * 2.2) * 0.012 - h.dash * 0.22
    this.body.rotation.x = run * 0.17 + h.dash * 0.55 - (act.kind === 'hurt' ? 0.5 : 0)
    const swinging = h.swing < 1
    const spin = h.combo === 2 ? 1 : 0
    const dir = h.combo === 1 ? -1 : 1
    const e = 1 - (1 - Math.min(1, h.swing * 1.5)) ** 3
    const arc = this.root.getObjectByName('arc')!
    arc.visible = swinging
    this.arcMat.uniforms.p.value = e
    this.arcMat.uniforms.dir.value = dir
    this.arcMat.uniforms.spin.value = spin
    const sweep = swinging ? (spin ? e * Math.PI * 2 : (e - 0.5) * 2.5 * dir) : 0
    this.body.rotation.y = swinging ? sweep * (spin ? 1 : 0.55) : 0
    this.arm.rotation.set(swinging ? -1.35 : -0.35 - s * 0.35 * run, swinging && !spin ? sweep * 0.6 : 0, 0)
    this.hand.rotation.x = swinging ? 1.35 : 0.2
    this.off.rotation.x = h.gun > 0 ? -1.5 : -0.2 + s * 0.5 * run
    const p = this.cape.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const k = 1 - Math.floor(i / 6) / 5
      const d = 1 - k
      p.setZ(i, -d * d * (0.16 + run * 0.7 + h.dash * 0.8) + Math.sin(t * 7 + d * 5 + p.getX(i) * 3) * 0.06 * d * (0.4 + run))
      p.setY(i, -d * 1.15 * (1 - 0.3 * run - 0.25 * h.dash))
    }
    p.needsUpdate = true
    this.cape.geometry.computeVertexNormals()
  }
}
