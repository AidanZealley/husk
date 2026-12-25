import * as THREE from 'three'
import type { Area } from '../sim/area'
import type { Vec } from '../sim/math'
import type { Hero, Run } from '../sim/run'
import { landing } from '../sim/step'
import { GUNS } from '../sim/weapons'
import { layer, LINE } from './areas'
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

/** Shows where a controller is aiming, in the look of `areas.ts`: a lane along a shot, or a line bent along a shell's path to the circle where it lands. */
export class Sight {
  readonly group = new THREE.Group()
  private lance: THREE.Mesh
  private arc: THREE.Mesh
  private zone = new THREE.Group()

  constructor(c: THREE.IUniform<THREE.Color>) {
    const head = 'uniform vec3 c;'
    // A shot goes no further than this, and thins out before it does. Its light is in the air with it, and not on the floor.
    this.lance = layer(new THREE.PlaneGeometry(1.2, 6.8).rotateX(-Math.PI / 2).translate(0, 0, 4.3), 'edge', `
      float z=vP.z, inside=min(min(z-1.,7.6-z),.2-abs(vP.x)); o=edge(inside,c*1.1,.035);
      if(inside>.07) o=fill(inside,c,z*2.,2.6)*vec4(1.,1.,1.,2.); o.a*=1.-smoothstep(.55,1.,(z-1.)/6.6);`, { c }, head)

    const strip = new THREE.BufferGeometry()
    strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3))
    strip.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: SEGMENTS + 1 }, (_, i) => [i / SEGMENTS, -1, i / SEGMENTS, 1]).flat()), 2))
    strip.setIndex(Array.from({ length: SEGMENTS }, (_, i) => [0, 1, 2, 2, 1, 3].map((n) => n + i * 2)).flat())
    // One line and not two, because it has no width to show. The same light runs along it.
    this.arc = layer(strip, 'edge', `
      float k=vUv.x, run=smoothstep(.7,1.,fract(k*3.-uTime*1.6));
      o=edge(${LINE}-abs(vUv.y)*${HALF}+.02*run,c*(.9+.5*run),${LINE}); o.a*=smoothstep(.09,.11,k)*(.55+.45*smoothstep(.6,1.,k));`, { c }, head)
    this.arc.position.y = 0

    // The blast's true reach.
    const disc = new THREE.PlaneGeometry(BLAST * 2 + 0.6, BLAST * 2 + 0.6).rotateX(-Math.PI / 2)
    const inside = `float r=length(vP.xz), inside=${BLAST.toFixed(2)}-r;`
    this.zone.add(layer(disc, 'fill', `${inside} o=fill(inside,c,r,1.2);`, { c }, head), layer(disc, 'edge', `${inside} o=edge(inside,c*1.1,${LINE});`, { c }, head))
    this.group.add(this.lance, this.arc, this.zone)
  }

  /** For whoever is aiming, which is only ever the player. It starts at `barrel` once the gun is up, and where that would be until then. */
  draw({ area }: Run, hero: Hero, aim: Vec | null, barrel: THREE.Vector3, drawn: number) {
    this.group.visible = !!aim
    if (!aim) return
    const facing = Math.atan2(aim.x - hero.x, aim.z - hero.z)
    const lob = !!GUNS[hero.loadout.gun].blast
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
    this.zone.position.set(land.x, 0, land.z)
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
    const spots = this.arc.geometry.attributes.position as THREE.BufferAttribute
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
