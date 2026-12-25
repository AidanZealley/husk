import * as THREE from 'three'
import type { Hero } from '../../sim/run'
import { between, GATHER, powerAt, type Signature, signatureOf } from '../../sim/weapons'
import { layer, LINE } from '../areas'

/**
 * Where the blow a hero is gathering will land, on the floor in front of them like an enemy's warning, but in their weapon's own colour. It
 * grows as they gather, inside the outline of all it can be. Full, it turns white and beats. The shapes are the ones `sim/signatures.ts`
 * strikes in, so what is lit is what is hit.
 */

/** How far out the quad goes that every shape is drawn on, in metres. */
const EDGE = 11
type Shape = { /** How far ahead, or all round. */ far: number; /** Half the width where it starts and where a full one ends. Nothing for a circle. */ wide: readonly [number, number] | null; /** What it also strikes all round the hero. */ round: number }

function shapeOf(spec: Signature, far: number): Shape {
  if (spec.kind === 'drag') return { far, wide: null, round: 0 }
  return spec.kind === 'through' ? { far: far + 1, wide: [spec.wide, spec.wide], round: 0 } : { far, wide: spec.wide, round: spec.round }
}

export class Reach {
  readonly group = new THREE.Group()
  private uniforms = {
    c: { value: new THREE.Color() }, wide: { value: new THREE.Vector2(1, 1) }, now: { value: 1 }, all: { value: 1 }, round_: { value: 0 },
    beat: { value: -1 }, circle: { value: 0 },
  }

  constructor() {
    const shape = `uniform vec3 c; uniform vec2 wide; uniform float now,all,round_,beat,circle;
      float shape(vec2 p, float far){
        if(circle>.5) return far-length(p);
        float w=mix(wide.x,wide.y,clamp(p.y/all,0.,1.));
        float d=min(min(p.y+.2,far-p.y),w-abs(p.x));
        return round_>0.?max(d,min(round_,far)-length(p)):d;
      }`
    const both = 'vec2 p=vP.xz; float full=step(0.,beat), k=full*(exp(-max(beat,0.)*6.)+.5+.5*sin(beat*15.)); float a=shape(p,all), b=shape(p,now); vec3 hot=mix(c,vec3(1.),.8*full);'
    const plane = new THREE.PlaneGeometry(EDGE * 2, EDGE * 2).rotateX(-Math.PI / 2)
    this.group.add(
      layer(plane, 'fill', `${both} o=fill(b,hot,circle>.5?length(p):p.y,1.2+full); o.a*=1.+full*k*.6;`, this.uniforms, shape),
      // Beyond its edge, thin, is all that it could still be.
      layer(plane, 'edge', `${both} o=edge(b,hot*(1.+.25*k),${LINE}+.03*k); if(o.a==0.&&b<0.&&a>0.&&a<.06) o=vec4(c*.75,.75);`, this.uniforms, shape),
    )
  }

  draw({ x, z, facing, action, loadout }: Hero, color: string) {
    this.group.visible = action.kind === 'charge'
    if (action.kind !== 'charge') return
    const spec = signatureOf(loadout.signature)
    const { t } = action
    // Up to the least that comes to anything it only sets out, so there is always something moving.
    const far = t < GATHER.least ? (spec.far[0] * t) / GATHER.least : between(spec.far, powerAt(t))
    const all = shapeOf(spec, spec.far[1])
    this.group.position.set(x, 0, z)
    this.group.rotation.y = facing
    const u = this.uniforms
    u.c.value.set(color)
    u.now.value = shapeOf(spec, far).far
    u.all.value = all.far
    u.round_.value = all.round
    u.circle.value = all.wide ? 0 : 1
    if (all.wide) u.wide.value.set(...all.wide)
    u.beat.value = t >= GATHER.full ? t - GATHER.full : -1
  }
}
