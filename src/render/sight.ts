import * as THREE from 'three'
import type { Area } from '../sim/area'
import type { Vec } from '../sim/math'
import type { Hero, Run } from '../sim/run'
import { landing } from '../sim/step'
import { GUNS } from '../sim/weapons'
import { decal, marked } from './materials'
import { UNREFLECTED } from './pipeline'
import { mix } from './rig'
import { astray, lobHeight } from './flights'
import { MUZZLE } from './swings'
import { R, U } from './view'

const SEGMENTS = 32
/** Half the width of the arc's strip, which its glow fades out within. */
const HALF = 0.5
/** Where the lance starts and ends, ahead of the hero. */
const LANCE = [1, 7.6]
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

/** Shows where a controller is aiming: a lance of light along a shot, or the same lance bent along a shell's path to where it lands. */
export class Sight {
  readonly group = new THREE.Group()
  private lance: THREE.Group
  private arc: THREE.Group
  private strip = new THREE.BufferGeometry()
  private zone: THREE.Group

  constructor(c: THREE.IUniform<THREE.Color>) {
    const add = (g: THREE.BufferGeometry, fragment: string) => {
      const m = lit(g, { c }, 'uniform vec3 c;', fragment)
      this.group.add(m)
      return m
    }
    // Both start as a spearhead by the hero and thin to a thread, with pulses running out along it.
    this.lance = add(new THREE.PlaneGeometry(1.2, 6.6).rotateX(-Math.PI / 2).translate(0, 0, 4.3), `
      float x=abs(vP.x), k=clamp((vP.z-1.)/6.6,0.,1.);
      float pulse=pow(max(0.,1.-abs(fract(vP.z*.3-uTime*1.5)-.5)*5.),2.);
      float head=vP.z<2.3?.27*sin((vP.z-1.)*2.+.2):0.;
      float f=max(head,(.05+.07*pulse)*(1.-k*.6))-x;
      float glow=max(0.,1.-x/(.42*(1.-k*.7)+.12*pulse)), fade=1.-smoothstep(.45,1.,k);
      vec4 o=vec4(c*(1.1+pulse),glow*glow*.6*fade);`)

    const { strip } = this
    strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3))
    strip.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: SEGMENTS + 1 }, (_, i) => [i / SEGMENTS, -1, i / SEGMENTS, 1]).flat()), 2))
    strip.setIndex(Array.from({ length: SEGMENTS }, (_, i) => [0, 1, 2, 2, 1, 3].map((n) => n + i * 2)).flat())
    this.arc = add(strip, `
      float k=vUv.x, x=abs(vUv.y)*${HALF};
      float pulse=pow(max(0.,1.-abs(fract(k*2.-uTime*1.4)-.5)*5.),2.);
      float h=(k-.1)/.2, head=h>0.&&h<1.?.24*sin(h*2.8+.2):0.;
      float w=max(head,.045+.075*pulse), f=w-x, glow=max(0.,1.-x/(w+.3));
      float fade=smoothstep(.09,.11,k)*(1.-.55*smoothstep(.3,.6,k)+.55*smoothstep(.7,1.,k));
      vec4 o=vec4(c*(1.1+pulse),glow*glow*.55*fade);`)

    // The blast's true reach, left clear inside so a red warning still shows through.
    const b = BLAST.toFixed(2)
    this.zone = add(new THREE.PlaneGeometry(BLAST * 2 + 0.6, BLAST * 2 + 0.6).rotateX(-Math.PI / 2), `
      float r=length(vP.xz), a=atan(vP.x,vP.z), fade=1.;
      float f=max(min(min(r-${b}+.11,${b}-r),(abs(fract(a/1.5708)-.5)-.13)*r),.15-r);
      vec4 o=vec4(c,r<${b}?.16*pow(r/${b},9.):0.);`)
  }

  /** For whoever is aiming a gun, which is only ever the player. It starts at `barrel` once the gun is up, and where that would be until then. */
  draw({ area }: Run, hero: Hero, aim: Vec | null, barrel: THREE.Vector3, drawn: number) {
    const { off } = hero.loadout
    this.group.visible = !!aim && off.kind === 'gun'
    if (!aim || off.kind !== 'gun') return
    const facing = Math.atan2(aim.x - hero.x, aim.z - hero.z)
    const lob = !!GUNS[off.gun].blast
    this.lance.visible = !lob
    this.arc.visible = this.zone.visible = lob
    const [s, c] = [Math.sin(facing), Math.cos(facing)]
    const from = new THREE.Vector3(hero.x + s, MUZZLE, hero.z + c).lerp(barrel, drawn)
    if (lob) return this.bend(area, hero, facing, aim, from)
    // At the height shots fly, so on screen they run along it.
    const to = new THREE.Vector3(hero.x + s * LANCE[1], MUZZLE, hero.z + c * LANCE[1])
    const long = to.distanceTo(from) / (LANCE[1] - LANCE[0])
    this.lance.scale.z = long
    this.lance.lookAt(to.sub(from).add(this.lance.position.set(0, 0, 0)))
    this.lance.position.copy(from).addScaledVector(to.normalize(), -LANCE[0] * long)
  }

  private bend(area: Area, hero: Hero, facing: number, aim: Vec, from: THREE.Vector3) {
    const land = landing(hero, facing, aim, area)
    this.zone.position.set(land.x, 0.2, land.z)
    this.zone.rotation.y = facing
    const { muzzle } = GUNS.mortar
    const [x, z] = [hero.x + Math.sin(facing) * muzzle, hero.z + Math.cos(facing) * muzzle]
    // The shell joins its path the same way, in `Flights`.
    const off = from.clone().sub(new THREE.Vector3(x, lobHeight(0), z))
    const far = Math.hypot(land.x - x, land.z - z)
    const path = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
      const k = i / SEGMENTS
      return new THREE.Vector3(mix(x, land.x, k), lobHeight(k), mix(z, land.z, k)).addScaledVector(off, astray(k * far))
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
