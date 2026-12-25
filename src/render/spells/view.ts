import * as THREE from 'three'
import { BEAT, fallsOf } from '../../sim/casting'
import { specOf } from '../../sim/foes'
import { dist, type Vec } from '../../sim/math'
import type { Run } from '../../sim/run'
import { gyreAt } from '../../sim/spells'
import { additive, decal } from '../materials'
import { clamp01, mix, smooth, span } from '../rig'
import { F, R } from '../view'
import { HUES } from './looks'
import { Many } from './many'

/** Something shown for a while after the moment that made it. */
type Shown = { t: number; long: number }
type Arc = Shown & { from: THREE.Vector3; to: THREE.Vector3; seed: number }
type Burst = Shown & { x: number; z: number; wide: number; seed: number }

const [M, Q, V, W, S, T] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const UP = new THREE.Vector3(0, 1, 0)
const FLAT = new THREE.Quaternion()
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
/** Stands upright and faces the camera. */
const UPRIGHT = new THREE.Matrix4().makeBasis(R, UP, new THREE.Vector3().crossVectors(R, UP))
const hue = (id: keyof typeof HUES) => ({ c: { value: new THREE.Color(HUES[id]) } })
/** How long it is seen coming down before it lands. */
const PLUNGE = 0.2

/**
 * What spells look like once they have left the hand. All of it is made once, with the stage. Whatever lasts is read from `run.strikes`, and
 * only what a single moment leaves behind, lightning and a burst, is kept here until it has faded.
 */
export class Spells {
  readonly group = new THREE.Group()
  private arcs: Arc[] = []
  private bursts: Burst[] = []
  private seed = 0
  private bolts: Many
  private whirls: Many
  private spouts: Many
  private binds: Many
  private marks: Many
  private plunges: Many
  private pillars: Many
  private fires: Many
  private flames: Many

  constructor() {
    const many = (...of: ConstructorParameters<typeof Many>) => { const m = new Many(...of); this.group.add(m.mesh); return m }
    const upright = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
    const floor = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)

    // A white thread that jumps from place to place many times a second, a fainter one beside it, and the light round both. `vI` is what is left of it, its seed and its length.
    this.bolts = many(new THREE.PlaneGeometry(1, 1), additive(`uniform vec3 c;
      float jag(float z,float s,float ends){ return ((vn(vec2(z*1.3,s))-.5)*1.1+(vn(vec2(z*4.,s*1.7+9.))-.5)*.5+(vn(vec2(z*11.,s*2.3+5.))-.5)*.16)*ends; }
      void main(){ if(vI.x<=0.) discard; float z=vUv.y*vI.z, x=(vUv.x-.5)*1.9, step_=floor(uTime*26.)*3.7+vI.y*17.;
        float ends=min(1.,min(vUv.y,1.-vUv.y)*vI.z*1.4);
        float a=abs(x-jag(z,step_,ends)), b=abs(x-jag(z,step_*1.31+40.,ends)*1.25);
        float hot=step(a,.03+.05*vI.x*vI.x), thin=step(b,.03*vI.x), glow=pow(max(0.,1.-a/.34),2.)*.34;
        float f=max(hot,max(thin*.8,glow))*min(1.,vI.x*1.6); if(f<.04) discard;
        gl_FragColor=vec4(mix(c*1.5,vec3(2.8),max(hot,thin*.5)),f); }`, hue('lash')), 40, 6)

    // Three arms of light wound tight at the middle, with nothing between them, so whatever is under it can be read. `vI` is how far open it is, how hard it shuts, and its size.
    this.whirls = many(floor, additive(`uniform vec3 c; void main(){ float r=length(vP.xz), a=atan(vP.x,vP.z); if(r>1.||r<.05||vI.x<=0.) discard;
        float wind=log(r+.06)*2.5, turn=uTime*(3.2+vI.y*7.);
        float arm=abs(fract((a+wind+turn)*.4775)-.5)*2., fine=abs(fract((a+wind*1.25+turn*1.5)*1.4324+.3)-.5)*2.;
        float w=mix(.5,.16,r)+.25*vI.y, body=smoothstep(w,w*.35,arm)*smoothstep(1.,.86,r), hair=smoothstep(.16,.04,fine)*(1.-r)*.8;
        float rim=smoothstep(.022,.006,abs(r-.965))*(.35+.65*smoothstep(.45,.2,abs(fract((a-turn*.5)*.4775)-.5)));
        float heart=smoothstep(.05,.0,abs(r-.12))*.9;
        float f=max(max(body*(.75-.35*r),hair),max(rim*.8,heart))*vI.x; if(f<.04) discard;
        gl_FragColor=vec4(mix(c*1.25,vec3(2.),smoothstep(.72,1.,max(f,vI.y*body))),f); }`, hue('gyre')), 4, 3)
    // The air over its middle.
    this.spouts = many(new THREE.CylinderGeometry(1, 0.34, 1, 20, 1, true).translate(0, 0.5, 0), additive(`uniform vec3 c; void main(){ if(vI.x<=0.) discard; float h=vUv.y;
        float lane=abs(fract(vUv.x*3.+h*1.1+uTime*(1.7+vI.y*3.))-.5)*2., thin=abs(fract(vUv.x*7.+h*2.1+uTime*2.6)-.5)*2.;
        float f=max(smoothstep(.42,.1,lane)*.6,smoothstep(.16,.03,thin)*.5)*pow(1.-h,1.3)*smoothstep(0.,.06,h)*vI.x; if(f<.03) discard;
        gl_FragColor=vec4(c*1.5,f); }`, hue('gyre')), 4, 5)
    // Two hoops round whoever it has caught.
    this.binds = many(floor, additive(`uniform vec3 c; void main(){ float r=length(vP.xz), a=atan(vP.x,vP.z); float f=smoothstep(.09,.03,abs(r-.86))*step(.12,abs(fract(a*.4775+uTime*1.6+vI.y)-.5)); if(f<.05) discard; gl_FragColor=vec4(mix(c*1.6,vec3(2.2),.35),f*vI.x); }`, hue('gyre')), 40, 6)

    // Where something is still to fall: its edge, and a ring that closes on the middle as it comes. `vI` is how near it is and how large.
    this.marks = many(floor, decal(`uniform vec3 c; void main(){ float R=vI.y, r=length(vP.xz)*R, a=atan(vP.x,vP.z); if(r>R) discard;
        float edge=min(r-R+.12,R-r), gap=(abs(fract(a/1.5708)-.5)-.05)*r, ring=.05+.05*vI.x-abs(r-R*(1.-vI.x)), f=max(min(edge,gap),ring);
        float glow=.22*pow(r/R,6.)+.5*vI.x*vI.x*max(0.,1.-r/(R*.5)); vec4 o=vec4(c,glow);
        if(f>0.) o=vec4(c*1.7+.5*vI.x,1.); else if(f>-.06) o=vec4(mix(vec3(.02,.015,.0),c,.3),.7); if(o.a<.03) discard; gl_FragColor=o; }`, hue('cinder')), 8, 2)
    this.plunges = many(upright, additive(`uniform vec3 c; void main(){ float x=abs(vUv.x-.5)*2., h=vUv.y; float w=(h<.1?sqrt(h/.1):pow(1.-(h-.1)/.9,1.4)); float f=1.-x/max(.001,w); if(f<0.) discard;
        gl_FragColor=vec4(mix(c*1.8,vec3(3.),smoothstep(.35,.8,f)*step(h,.4)),smoothstep(0.,.4,f)*(1.-h*.7)*vI.x); }`, hue('cinder')), 8, 7)
    // A column that stands up out of the hit and tears from the bottom as it goes. `vI` is its age, its seed and how great it is.
    this.pillars = many(upright, additive(`uniform vec3 c; void main(){ float p=vI.x, h=vUv.y, x=(vUv.x-.5)*2.; if(p>=1.) discard;
        float lick=vn(vec2(x*3.+vI.y*9.,h*4.-p*9.)), fine=vn(vec2(x*8.+vI.y*5.,h*9.-p*20.));
        float top=mix(.35,1.,sqrt(p))*(1.-.55*abs(x)), w=(1.-h*.65)*(1.-p*.35);
        float f=min((top-h)*2.6,(w-abs(x))*2.)+(lick-.5)*.9+(fine-.5)*.35-smoothstep(.25,1.,p)*1.25; if(f<0.) discard;
        gl_FragColor=vec4(f>.8?vec3(2.4,2.2,1.6):f>.38?c*1.35:c*vec3(.95,.62,.3),min(1.,.5+f*.6)); }`, hue('cinder')), 8, 7)
    // Patches of floor that go on glowing. Cracks and embers with the floor between them, so that a warning is never covered.
    this.fires = many(floor, additive(`uniform vec3 c; void main(){ float r=length(vP.xz); if(r>1.||vI.x<=0.) discard; vec2 q=vP.xz*vI.z+vI.y*7.;
        float crack=abs(vn(q*1.5)-.5), heat=vn(q*.9+vec2(0.,uTime*.5));
        float f=smoothstep(.075,.015,crack)*(.4+.9*heat)*smoothstep(1.,.75,r)+step(.93,h21(floor(q*7.)+floor(uTime*5.)*.1))*.7*smoothstep(1.,.8,r)+smoothstep(.03,.0,abs(r-.97))*.5;
        f*=vI.x; if(f<.05) discard; gl_FragColor=vec4(c*(f>.75?1.7:.9),min(1.,f)*.8); }`, hue('cinder')), 8, 1)
    this.flames = many(upright, additive(`uniform vec3 c; void main(){ float x=(vUv.x-.5)*2., h=vUv.y; float sway=(vn(vec2(h*2.-uTime*3.,vI.y*9.))-.5)*h*1.4;
        float w=sqrt(h*4.)*(h<.25?1.:1.)*(1.-h)*.9, f=w-abs(x+sway)+(vn(vec2(x*3.+vI.y,h*4.-uTime*5.))-.5)*.35; if(f<0.||vI.x<=0.) discard;
        gl_FragColor=vec4(f>.42?vec3(2.5,2.2,1.4):f>.16?c*1.8:c*vec3(1.3,.8,.45),vI.x*.9); }`, hue('cinder')), 72, 5)
  }

  clear() {
    this.arcs = []
    this.bursts = []
  }

  /** Lightning, from one place to another. */
  arc(from: THREE.Vector3, to: THREE.Vector3) {
    this.arcs.push({ from: from.clone(), to: to.clone(), seed: hash(this.seed++), t: 0, long: 0.48 })
  }
  /** Something has come down. */
  burst(x: number, z: number, wide: number) {
    this.bursts.push({ x, z, wide, seed: hash(this.seed++), t: 0, long: 0.5 + wide * 0.05 })
  }

  draw(run: Run, dt: number, time: number) {
    for (const o of [...this.arcs, ...this.bursts]) o.t += dt
    this.arcs = this.arcs.filter((o) => o.t < o.long)
    this.bursts = this.bursts.filter((o) => o.t < o.long)
    const all = [this.bolts, this.whirls, this.spouts, this.binds, this.marks, this.plunges, this.pillars, this.fires, this.flames]
    for (const m of all) m.begin()

    for (const { from, to, seed, t, long } of this.arcs) {
      V.subVectors(to, from)
      const far = V.length()
      if (far < 0.1) continue
      V.divideScalar(far)
      W.crossVectors(V, F).normalize()
      M.makeBasis(W, V, S.crossVectors(W, V)).scale(S.set(1.9, far, 1)).setPosition(T.addVectors(from, to).multiplyScalar(0.5))
      // All of it at once, and then it flickers out.
      this.bolts.add(M, (1 - t / long) ** 1.3, seed, far)
    }

    for (const s of run.strikes) {
      if (s.kind === 'gyre') {
        const { wide, lasts, shuts, holds } = gyreAt(s.level)
        const opens = smooth(clamp01(s.t / 0.28))
        // One that shuts draws itself in and turns faster and faster. One that does not only fades.
        const ends = span(s.t, lasts - 0.32, lasts)
        const size = wide * (0.35 + 0.65 * opens) * (shuts ? 1 - 0.55 * ends ** 2 : 1)
        const much = Math.min(1, s.t / 0.12) * (shuts ? 1 : 1 - ends)
        this.whirls.add(M.compose(V.set(s.x, 0.19, s.z), FLAT, S.set(size, 1, size)), much, shuts ? ends : 0, wide)
        this.spouts.add(M.compose(V.set(s.x, 0.15, s.z), FLAT, S.set(wide * 0.36, 2.5 + 0.9 * (shuts ? ends : 0), wide * 0.36)), much * 0.9, shuts ? ends : 0)
        if (holds) for (const f of run.foes) if (f.held > 0 && dist(f, s) < 1.3) for (const high of [0.5, 1.15]) {
          const r = specOf(f).size + 0.32
          this.binds.add(M.compose(V.set(f.x, high, f.z), FLAT, S.set(r, 1, r)), 0.9, high + f.id * 0.37)
        }
      } else if (s.kind === 'cinder') {
        fallsOf(s, s.level, run.area).forEach((f, i) => {
          if (s.t < f.t) {
            this.marks.add(M.compose(V.set(f.x, 0.18, f.z), FLAT, S.set(f.wide, 1, f.wide)), clamp01(1 - (f.t - s.t) / BEAT), f.wide)
            const near = 1 - (f.t - s.t) / PLUNGE
            if (near > 0) this.upright(this.plunges, f, mix(11, 0.2, near), f.wide * 0.42, 5.5, 1)
          } else if (f.burns) {
            const left = Math.min(1, (f.t + f.burns - s.t) / 0.6) * Math.min(1, (s.t - f.t) / 0.15)
            this.fires.add(M.compose(V.set(f.x, 0.14, f.z), FLAT, S.set(f.wide * 0.95, 1, f.wide * 0.95)), left, i + 0.4, f.wide)
            for (let n = 0; n < 9; n++) {
              const [a, r] = [n * 2.4 + i, f.wide * 0.85 * Math.sqrt((n + 0.6) / 9)]
              const beat = 0.75 + 0.35 * Math.sin(time * (5 + hash(n) * 4) + n * 2)
              this.upright(this.flames, { x: f.x + Math.sin(a) * r, z: f.z + Math.cos(a) * r }, 0.08, 0.34, (0.5 + 0.5 * hash(n + i * 9)) * beat * left, left, hash(n * 3 + i))
            }
          }
        })
      }
    }
    for (const b of this.bursts) {
      this.upright(this.pillars, b, 0.05, b.wide * 1.35, 2 + b.wide * 1.15, b.t / b.long, b.seed, b.wide)
    }
    for (const m of all) m.end()
  }

  private upright(of: Many, { x, z }: Vec, y: number, wide: number, high: number, a: number, b = 0, c = 0) {
    of.add(M.copy(UPRIGHT).scale(S.set(wide, high, 1)).setPosition(x, y, z), a, b, c)
  }
}
