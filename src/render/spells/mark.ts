import * as THREE from 'three'
import { fallsOf, nextJump, whereTo } from '../../sim/casting'
import { canPay } from '../../sim/dust'
import type { Vec } from '../../sim/math'
import { type Aimed, type Hero, type Jump, type Run, stands } from '../../sim/run'
import { gyreAt, lashAt } from '../../sim/spells'
import type { Tune } from '../../sim/tune'
import { UNREFLECTED } from '../pipeline'
import { lights } from '../sight'
import { HUES } from './looks'
import { Many } from './many'

/**
 * Where the player's spell would go while its button is held, in the same beams of light as `sight.ts`: from the hero to the spot, and then its
 * shape there. For Arc Lash that is everyone it would reach if it were cast now. All of it asks the simulation, so it cannot be wrong, and it is
 * clear inside, so that red shows through. It is dim until there is dust enough.
 */

/** The shapes: round someone lightning will reach, a bare spot, a whirl, and a place where something falls. */
const [WHO, SPOT, WHIRL, FALL] = [0, 1, 2, 3]
/** How far past its edge the quad of each shape goes, as a share of its size. */
const ROOM = 1.12
const [M, UP] = [new THREE.Matrix4(), new THREE.Vector3(0, 1, 0)]
const [Q, V, S] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()]

export class Mark {
  readonly group = new THREE.Group()
  private c = { value: new THREE.Color() }
  /** The light round them, and then the beams themselves. */
  private beams: Many[]
  private zones: Many[]
  /** For how long it has been shown. */
  private held = 0

  constructor() {
    const lit = (shape: THREE.BufferGeometry, fragment: string, n: number) =>
      lights({ c: this.c }, 'uniform vec3 c; float run(float k){ return pow(max(0.,1.-abs(fract(k)-.5)*5.),2.); }', fragment).map((m, i) => {
        const many = new Many(shape, m, n, 2 + i * 0.1)
        many.mesh.layers.set(UNREFLECTED)
        this.group.add(many.mesh)
        return many
      })
    // `vI` is how long it is, how many came before it, and how big its spearhead is.
    this.beams = lit(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), `
      float z=(1.-vUv.y)*vI.x, x=abs(vUv.x-.5), k=1.-vUv.y, fade=1.;
      float pulse=run(z*.3-uTime*1.5-vI.y*.4), tip=1.3*vI.z;
      float head=z>.05&&z<tip?.23*vI.z*sin(z/tip*2.9+.15):0.;
      float f=max(head,(.045+.07*pulse)*(1.-k*.35))-x, glow=max(0.,1.-x/(.36+.1*pulse));
      vec4 o=vec4(c*(1.1+pulse),glow*glow*.5);`, 14)
    // `vI` is how big it is, its shape, and how many came before it.
    this.zones = lit(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), `
      float R=vI.x, r=length(vP.xz)*R*${ROOM.toFixed(2)}, a=atan(vP.x,vP.z), kind=vI.y, fade=1., f; vec4 o=vec4(c,0.);
      float rim=min(r-R+.1,R-r);
      if(kind<.5){
        f=min(rim,(abs(fract(a/2.0944+uTime*.5-vI.z*.2)-.5)-.13)*r);
        o.a=r<R?.3*pow(r/R,5.):0.;
      } else if(kind<1.5){
        f=max(min(rim,(abs(fract(a/1.5708)-.5)-.2)*r),.1-r);
        o.a=r<R?.1*pow(r/R,8.):0.;
      } else if(kind<2.5){
        // Arcs that turn, and streaks that wind inward from them.
        f=min(rim,(abs(fract(a/1.0472+uTime*.2)-.5)-.09)*r);
        float lane=abs(fract((a+(R-r)*.5)/1.0472+uTime*.2)-.5)*1.0472*r, in_=run(r*.3+uTime*1.1);
        f=max(f,min((.05+.09*in_)*smoothstep(.3,1.4,r)-lane,min(R-.35-r,r-.55)));
        f=max(f,min(.42-r,r-.32));
        o.a=r<R?.2*pow(r/R,7.):0.;
      } else {
        // Four quarters, a middle, and a ring that closes on it over and over, in the time it takes to fall.
        f=max(min(rim,(abs(fract(a/1.5708)-.5)-.07)*r),.16-r);
        float in_=fract(uTime*1.1-vI.z*.33), closing=.045-abs(r-R*(1.-in_*.9));
        f=max(f,min(closing,(abs(fract(a/.7854)-.5)-.1)*r));
        o.a=r<R?.2*pow(r/R,8.):0.;
      }`, 14)
  }

  /** `to` is where they are sending it, or null while nobody is aiming one. */
  draw(run: Run, hero: Hero, to: Aimed | null, tune: Tune, dt: number) {
    for (const m of [...this.beams, ...this.zones]) m.begin()
    const { spell } = hero.loadout
    this.held = to && spell && stands(hero) ? this.held + dt : 0
    if (this.held && to && spell) {
      const at = whereTo(run, hero, spell, to, tune)
      const a = { spell: spell.id, level: spell.level }
      this.c.value.set(HUES[a.spell]).multiplyScalar(canPay(hero, tune[`${spell.id}Cost`]) ? 1 : 0.3)
      // It grows out of the hero as the button goes down.
      const grown = 1 - (1 - Math.min(1, this.held / 0.12)) ** 3
      if (a.spell === 'lash') {
        const spec = lashAt(a.level, tune)
        const hand = { x: hero.x, z: hero.z }
        const path: Jump[] = []
        for (let next = nextJump(run, { ...at, hand, path }, spec); next; next = nextJump(run, { ...at, hand, path }, spec)) path.push({ id: next.foe.id, x: next.on.x, z: next.on.z, from: next.from })
        path.forEach((j, i) => {
          this.beam(path[j.from] ?? hand, j, j.from < 0 ? 0.9 : 0.55, i, j.from < 0 ? 1 : 0.5, 0.55)
          this.zone(j, 0.62 * grown, WHO, i)
        })
        if (!path.length) { this.beam(hand, at, 0.9, 0, 1, 0.5); this.zone(at, 0.7 * grown, SPOT) }
      } else if (a.spell === 'gyre') {
        const { wide } = gyreAt(a.level)
        this.zone(at, wide * grown, WHIRL)
        this.beam(hero, at, 0.9, 0, 1, wide + 0.1)
      } else {
        const falls = fallsOf({ ...at, facing: Math.atan2(at.x - hero.x, at.z - hero.z) }, a.level, run.area)
        falls.forEach((f, i) => this.zone(f, f.wide * grown, FALL, i))
        this.beam(hero, at, 0.9, 0, 1, falls[0].wide + 0.1)
      }
    }
    for (const m of [...this.beams, ...this.zones]) m.end()
  }

  /** From one place to another along the floor, leaving out so much at either end. */
  private beam(from: Vec, to: Vec, start: number, order: number, head: number, end: number) {
    const [x, z] = [to.x - from.x, to.z - from.z]
    const far = Math.hypot(x, z)
    const long = far - start - end
    if (long < 0.15) return
    const k = (start + long / 2) / far
    Q.setFromAxisAngle(UP, Math.atan2(x, z))
    // The quad's far end is where its `z` is lowest, so it is turned round.
    M.compose(V.set(from.x + x * k, 0.2, from.z + z * k), Q.multiply(HALF), S.set(1, 1, long))
    for (const m of this.beams) m.add(M, long, order, head)
  }
  private zone({ x, z }: Vec, size: number, kind: number, order = 0) {
    M.compose(V.set(x, 0.2, z), Q.identity(), S.set(size * ROOM, 1, size * ROOM))
    for (const m of this.zones) m.add(M, size, kind, order)
  }
}
const HALF = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI)
