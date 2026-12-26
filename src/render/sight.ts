import * as THREE from 'three'
import type { Area } from '../sim/area'
import { floorOf } from '../sim/signatures'
import type { Vec } from '../sim/math'
import type { Hero, Run } from '../sim/run'
import { landing } from '../sim/step'
import { GUNS } from '../sim/weapons'
import { decal, marked } from './materials'
import { UNREFLECTED } from './pipeline'
import { mix } from './rig'
import { lobHeight } from './flights'
import { MUZZLE } from './swings'
import { R, U } from './view'

const SEGMENTS = 32
/** Half the width of the arc's strip, which its glow fades out within. */
const HALF = 0.5
const BLAST = GUNS.mortar.blast!

const FINISH = `if(f>0.) o=vec4(c*1.6+.6,fade); else if(f>-.06) o=vec4(mix(vec3(.01,.01,.03),o.rgb,o.a*.5),max(o.a,fade*.85));
  if(o.a<.03) discard; gl_FragColor=o;`
/**
 * What everything the player aims is lit with. `main` leaves `f`, the distance inside a bright shape, for light with a dark rim, and `o`, the
 * soft glow round it. The glow is a material of its own, drawn first: beams keep their own colour over a warning, but a mark as faint as the
 * glow would itself be read as a warning, and turned red.
 */
export const lights = (uniforms: Record<string, THREE.IUniform>, head: string, main: string) => ['f>-.06', 'f<=-.06'].map((not, i) => {
  const m = decal(`${head} void main(){ ${main} if(${not}) discard; ${FINISH} }`, uniforms)
  if (i) marked(m, 'mine')
  // Drawn over grass and crowds alike, because aim matters most when it is busy.
  m.depthTest = false
  return m
})
/** The same, on one shape. It is left out of reflections. */
export function lit(shape: THREE.BufferGeometry, ...how: Parameters<typeof lights>) {
  const group = new THREE.Group()
  lights(...how).forEach((m, i) => {
    const mesh = new THREE.Mesh(shape, m)
    mesh.frustumCulled = false
    mesh.renderOrder = 2 + i * 0.1
    mesh.layers.set(UNREFLECTED)
    group.add(mesh)
  })
  return group
}

/**
 * Shows where a controller is aiming: a lance of light along a shot, or the same lance bent along a shell's path to where it lands. And for
 * everyone, all that a heavy attack would reach while it is being aimed, which it asks the simulation.
 */
export class Sight {
  readonly group = new THREE.Group()
  private lance: THREE.Group
  private arc: THREE.Group
  private strip = new THREE.BufferGeometry()
  private zone: THREE.Group
  private floor: THREE.Group
  /** Of the heavy attack's shape: how long, how wide at each end, and the circle round the hero. */
  private reach = { value: new THREE.Vector4() }
  /** How far ahead of them the middle of the circle is. */
  private off = { value: 0 }

  constructor(c: THREE.IUniform<THREE.Color>) {
    const add = (g: THREE.BufferGeometry, fragment: string, more: Record<string, THREE.IUniform> = {}, head = '') => {
      const m = lit(g, { c, ...more }, `uniform vec3 c; ${head}`, fragment)
      this.group.add(m)
      return m
    }
    // Both start as a spearhead by the hero and thin to a thread, with pulses running out along it. The beam itself never fades, because half
    // of it would pass for a warning and be turned red: it narrows to nothing, and only the glow round it fades.
    this.lance = add(new THREE.PlaneGeometry(1.2, 6.6).rotateX(-Math.PI / 2).translate(0, 0, 4.3), `
      float x=abs(vP.x), k=clamp((vP.z-1.)/6.6,0.,1.);
      if(k>.94) discard;
      float pulse=pow(max(0.,1.-abs(fract(vP.z*.3-uTime*1.5)-.5)*5.),2.);
      float head=vP.z<2.3?.27*sin((vP.z-1.)*2.+.2):0.;
      float f=max(head,(.05+.07*pulse)*(1.-k*.6)*min(1.,(1.-k)*5.))-x;
      float glow=max(0.,1.-x/(.42*(1.-k*.7)+.12*pulse)), fade=1.;
      vec4 o=vec4(c*(1.1+pulse),glow*glow*.6*(1.-smoothstep(.45,1.,k)));`)

    const { strip } = this
    strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3))
    strip.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: SEGMENTS + 1 }, (_, i) => [i / SEGMENTS, -1, i / SEGMENTS, 1]).flat()), 2))
    strip.setIndex(Array.from({ length: SEGMENTS }, (_, i) => [0, 1, 2, 2, 1, 3].map((n) => n + i * 2)).flat())
    this.arc = add(strip, `
      float k=vUv.x, x=abs(vUv.y)*${HALF};
      float pulse=pow(max(0.,1.-abs(fract(k*2.-uTime*1.4)-.5)*5.),2.);
      float h=(k-.1)/.2, head=h>0.&&h<1.?.24*sin(h*2.8+.2):0.;
      float w=max(head,.045+.075*pulse), f=w-x, glow=max(0.,1.-x/(w+.3));
      float fade=1.; if(k<.1) discard;
      vec4 o=vec4(c*(1.1+pulse),glow*glow*.55*(1.-.55*smoothstep(.3,.6,k)+.55*smoothstep(.7,1.,k)));`)

    // The blast's true reach, left clear inside so a red warning still shows through.
    const b = BLAST.toFixed(2)
    this.zone = add(new THREE.PlaneGeometry(BLAST * 2 + 0.6, BLAST * 2 + 0.6).rotateX(-Math.PI / 2), `
      float r=length(vP.xz), a=atan(vP.x,vP.z), fade=1.;
      float f=max(min(min(r-${b}+.11,${b}-r),(abs(fract(a/1.5708)-.5)-.13)*r),.15-r);
      vec4 o=vec4(c,r<${b}?.16*pow(r/${b},9.):0.);`)

    // One edge round the lane and the circle together, clear inside for the same reason. Pulses run out along the lane, or with no lane, in to the hero.
    this.floor = add(new THREE.PlaneGeometry(12, 16).rotateX(-Math.PI / 2).translate(0, 0, 4), `
      float r=length(vP.xz-vec2(0.,off)), z=vP.z, x=abs(vP.x), fade=1., far=w.x;
      float lane=far>0.?max(x-mix(w.y,w.z,clamp(z/far,0.,1.)),max(-z,z-far)):9.;
      float d=min(lane,w.w>0.?r-w.w:9.);
      float edge=min(d+.13,-d), f=edge;
      if(far>0.){
        float k=fract(z*.36-uTime*1.3), v=.09-abs(k-.5+x*.36)/.36*.7;
        f=max(f,min(min(v,.62-x),min(z-1.1,far-.5-z)));
      } else {
        float a=atan(vP.x,vP.z-off), run=fract(r*.3+uTime*1.1), side=(abs(fract((a+r*.4)/1.0472)-.5)-.0)*1.0472*r;
        f=max(f,min(min(.09-side,.3-abs(run-.5)),min(w.w-.5-r,r-min(1.,w.w*.3))));
      }
      vec4 o=vec4(c,d<0.?.2*exp(d*4.):0.);`, { w: this.reach, off: this.off }, 'uniform vec4 w; uniform float off;')
  }

  /** For whoever is aiming, which is only ever the player. A gun's turns about the middle of the hero, as aim does, wherever the gun itself is. */
  draw({ area }: Run, hero: Hero, aim: Vec | null) {
    const gun = GUNS[hero.loadout.gun]
    this.group.visible = !!aim || !!hero.readies
    this.floor.visible = !!hero.readies
    if (hero.readies) {
      this.lance.visible = this.arc.visible = this.zone.visible = false
      const { far, wide, round, off } = floorOf(area, hero)
      this.reach.value.set(far, ...wide, round)
      this.off.value = off
      this.floor.position.set(hero.x, 0.2, hero.z)
      this.floor.rotation.y = hero.facing
      return
    }
    if (!aim) return
    const facing = Math.atan2(aim.x - hero.x, aim.z - hero.z)
    const lob = !!gun.blast
    this.lance.visible = !lob
    this.arc.visible = this.zone.visible = lob
    if (lob) return this.bend(area, hero, facing, aim)
    // At the height shots fly, so on screen they run along it.
    this.lance.position.set(hero.x, MUZZLE, hero.z)
    this.lance.rotation.y = facing
  }

  private bend(area: Area, hero: Hero, facing: number, aim: Vec) {
    const land = landing(hero, facing, aim, area)
    this.zone.position.set(land.x, 0.2, land.z)
    this.zone.rotation.y = facing
    const { muzzle } = GUNS.mortar
    const [x, z] = [hero.x + Math.sin(facing) * muzzle, hero.z + Math.cos(facing) * muzzle]
    const path = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
      const k = i / SEGMENTS
      return new THREE.Vector3(mix(x, land.x, k), lobHeight(k), mix(z, land.z, k))
    })
    const spots = this.strip.attributes.position as THREE.BufferAttribute
    const [way, out] = [new THREE.Vector3(), new THREE.Vector3()]
    path.forEach((p, i) => {
      way.subVectors(path[Math.min(SEGMENTS, i + 1)], path[Math.max(0, i - 1)])
      // Turned flat to the screen, so it is equally wide from every direction.
      const [r, u] = [way.dot(R), way.dot(U)]
      const l = Math.hypot(r, u) || 1
      out.set(0, 0, 0).addScaledVector(R, (-u / l) * HALF).addScaledVector(U, (r / l) * HALF)
      spots.setXYZ(i * 2, p.x - out.x, p.y - out.y, p.z - out.z)
      spots.setXYZ(i * 2 + 1, p.x + out.x, p.y + out.y, p.z + out.z)
    })
    spots.needsUpdate = true
  }
}
