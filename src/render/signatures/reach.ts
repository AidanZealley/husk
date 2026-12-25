import * as THREE from 'three'
import type { Hero } from '../../sim/run'
import { between, GATHER, powerAt, type Signature, signatureOf } from '../../sim/weapons'
import { decal, marked } from '../materials'
import { UNREFLECTED } from '../pipeline'
import { FINISH } from '../sight'

/**
 * Where the blow a hero is gathering will land, in the same beams of light as `sight.ts` aims with. It pushes out from them as they gather,
 * towards a faint thread at the furthest it can go. There it turns white and beats. The shapes are the ones `sim/signatures.ts` strikes in,
 * and they are left clear inside, so that red warnings show through.
 */

/** How far out the quad goes that every shape is drawn on, in metres. */
const EDGE = 11
/** Which of the three ways to draw it: a run straight ahead, something that spreads out ahead, or all round. */
const KINDS = { through: 0, front: 1, drag: 2 } as const satisfies Record<Signature['kind'], number>

export class Reach {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(EDGE * 2, EDGE * 2).rotateX(-Math.PI / 2), decal(`uniform vec3 hue; uniform vec2 wide; uniform float now,all,round_,beat,kind;
      float run(float k){ return pow(max(0.,1.-abs(fract(k)-.5)*5.),2.); }
      void main(){
        vec2 p=vP.xz; float r=length(p), full=step(0.,beat), k=full*(exp(-max(beat,0.)*6.)*1.4+.5+.5*sin(beat*15.)), fast=uTime*(1.5+1.5*full), fade=1.;
        vec3 c=mix(hue,vec3(1.),.7*full); float f=-1.; vec4 o=vec4(c,0.);
        if(kind>1.5){
          // Arcs that turn, with streaks of light drawn in from them.
          float a=atan(p.x,p.y), gap=(abs(fract(a/1.0472+uTime*.12)-.5)-.09)*r;
          f=min(min(r-now+.1+.05*k,now-r),gap);
          float spoke=abs(fract(a/.5236+uTime*.24)-.5)*.5236*r, in_=run(r*.28+fast*.6);
          f=max(f,min((.05+.05*k)*in_-spoke,min(now-.35-r,r-1.4)));
          o.a=r<now?(.2+.1*k)*pow(r/now,7.):0.;
          if(full<.5&&f<0.){ float far=min(.035-abs(r-all),gap); if(far>0.) o=vec4(c*1.3,.5); }
        } else {
          float x=abs(p.x), z=p.y, w=mix(wide.x,wide.y,clamp(z/all,0.,1.)), at=clamp(z/all,0.,1.);
          float pulse=run(z*.3-fast);
          // Two beams from beside the hero, each a spearhead that thins to a thread, and between their ends a bow of light.
          float head=z>.1&&z<1.5?.17*sin((z-.1)*2.244):0.;
          float beam=max(head,(.04+.06*pulse+.03*k)*(1.-at*.35))-abs(x-w), side=abs(x-w);
          float bend=.8*(p.x/w)*(p.x/w), bow=now-bend-z;
          float on=step(.1,z)*step(0.,now-.8-z);
          f=on>.5?beam:-1.;
          if(x<w+.05) f=max(f,(.05+.035*k)*(1.4-.6*x/w)-abs(bow-.06));
          float glow=max(0.,1.-side/.42);
          o.a=on*glow*glow*.45;
          if(x<w&&bow>0.) o.a=max(o.a,(.3+.12*k)*pow(max(0.,1.-bow/1.9),2.));
          // The way the hero themselves will go.
          if(kind<.5){ float lance=z>.9&&bow>.5?max(z<2.2?.24*sin((z-.9)*2.417):0.,(.05+.07*pulse)*(1.-at*.5))-x:-1.; f=max(f,lance); if(bow>.5&&z>.9) o.a=max(o.a,.4*pow(max(0.,1.-x/.4),2.)); }
          // Whoever stands close is struck on every side.
          if(round_>0.&&(x>w||z<.1)){ float gap=(abs(fract(atan(p.x,p.y)/1.5708)-.5)-.1)*r; f=max(f,min(min(r-round_+.08,round_-r),gap)); if(r<round_) o.a=max(o.a,.16*pow(r/round_,9.)); }
          if(full<.5&&f<0.&&x<w){ float far=.035-abs(all-bend-z); if(far>0.) o=vec4(c*1.3,.5); }
        }
        ${FINISH} }`, {
      hue: { value: new THREE.Color() }, wide: { value: new THREE.Vector2(1, 1) }, now: { value: 1 }, all: { value: 1 }, round_: { value: 0 }, beat: { value: -1 }, kind: { value: 0 },
    }))
    const { mesh } = this
    // It lies over warnings, and keeps its own colour there.
    marked(mesh.material, 'mine')
    // Over everything, because the moment it matters is the moment they stand in a crowd.
    mesh.material.depthTest = false
    mesh.renderOrder = 2
    mesh.frustumCulled = false
    mesh.layers.set(UNREFLECTED)
  }

  draw({ x, z, facing, action, loadout }: Hero, color: string) {
    this.mesh.visible = action.kind === 'charge'
    if (action.kind !== 'charge') return
    const spec = signatureOf(loadout.signature)
    const { t } = action
    // Up to the least that comes to anything it only sets out, so there is always something moving.
    const far = t < GATHER.least ? (spec.far[0] * t) / GATHER.least : between(spec.far, powerAt(t))
    // The blade goes a little further than whoever runs with it.
    const more = spec.kind === 'through' ? 1 : 0
    this.mesh.position.set(x, 0.2, z)
    this.mesh.rotation.y = facing
    const u = this.mesh.material.uniforms
    u.hue.value.set(color)
    u.now.value = far + more
    u.all.value = spec.far[1] + more
    u.kind.value = KINDS[spec.kind]
    u.round_.value = spec.kind === 'front' ? spec.round : 0
    if (spec.kind !== 'drag') u.wide.value.set(...(spec.kind === 'through' ? [spec.wide, spec.wide] as const : spec.wide))
    u.beat.value = t >= GATHER.full ? t - GATHER.full : -1
  }
}
