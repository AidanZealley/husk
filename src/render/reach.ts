import * as THREE from 'three'
import type { Area } from '../sim/area'
import type { Hero } from '../sim/run'
import { floorOf } from '../sim/signatures'
import type { SignatureId } from '../sim/weapons'
import { lit } from './sight'

/** Which part of `NATURES` draws each. */
const NATURE: Record<SignatureId, number> = { line: 0, undertow: 1, wings: 2, upheaval: 3, millstone: 4, headsman: 5 }
/** Seconds it takes to spread out over the floor. */
const SPREADS = 0.22

/**
 * `w` is how far its lane goes, how wide that is at each end, and the circle, whose middle is `off` ahead of the hero. Everything is asked of `d`, how far outside its edge a
 * spot is, and of `q`, a place in noise that runs along that edge as time goes on, without a seam.
 */
const HEAD = /* glsl */ `
  uniform vec3 c; uniform vec4 w; uniform float own,off,facing;
  const float TALL=1.7;
  float sat(float x){ return clamp(x,0.,1.); }
  float join(float a,float b,float k){ float h=sat(.5+.5*(b-a)/k); return mix(b,a,h)-k*h*(1.-h); }
  vec2 spun(vec2 p,float a){ float s=sin(a),k=cos(a); return vec2(p.x*k-p.y*s,p.x*s+p.y*k); }
  float laneAt(vec2 p){ float x=abs(p.x), wide=mix(w.y,w.z,sat(p.y/max(w.x,.1))), end=w.x-.55*pow(sat(x/wide),2.);
    vec2 o=vec2(x-wide,abs(p.y-end*.5)-end*.5)+.45; return length(max(o,0.))+min(max(o.x,o.y),0.)-.45; }
  float reachAt(vec2 p){ float r=length(p)-w.w; return w.x<=0.?r:w.w<=0.?laneAt(p):join(laneAt(p),r,.7); }
  /** Whether the lane is what is nearest here, and not the circle. */
  bool laned(vec2 p){ return w.x>0.&&(w.w<=0.||laneAt(p)<length(p)-w.w); }
`
const PLACE = /* glsl */ `
  vec2 p=vP.xz-vec2(0.,off); float r=length(p), a=atan(p.x,p.y), d=reachAt(p); if(d>.9&&own<4.5) discard;
  bool lane=laned(p); float side=p.x<0.?-1.:1.; float fade=1., f=-1.; vec4 o=vec4(0.);
`

/** No outline. The floor itself does what the attack is about to do, up to where it will. */
const NATURES = /* glsl */ `
  ${PLACE}
  float t=uTime, in_=sat(-d/.25);
  if(d>.35&&own<4.5) discard;
  float edge=d+(fbm(p*1.3)-.5)*.4;
  if(own<.5){
    // Slashes: long blades of light that race out side by side, the longest in the middle, and all of them meet the far end.
    for(int i=0;i<7;i++){
      float n=float(i), k=(n-3.)/3., x0=k*(w.y-.12), h=h21(vec2(n,2.)), go=fract(t*(.75+.35*h)+h*3.);
      float bend=x0*(.35+.65*sin(sat(p.y/w.x)*2.4)), tip=w.x*(.25+go*.8)-abs(k)*.5, tail=tip-w.x*(.75-.2*abs(k));
      float along=(p.y-tail)/(tip-tail); if(along<0.||along>1.||p.y>w.x-.3*k*k) continue;
      float body=(i==3?.26:.15)*pow(along,1.4)*sat((1.-along)*7.);
      float g=body-abs(p.x-bend-.03*sin(p.y*3.+n+t*3.)); if(g>f){ f=g; core=mix(c*1.3+.2,vec3(2.4),smoothstep(.0,.07,g)*along); }
      o=mix(o,vec4(c*1.2,1.),.42*along*exp(-abs(p.x-bend)*6.));
    }
    // The two that hold the rest are always there.
    float rim=w.y*(.3+.7*sin(sat(p.y/w.x)*2.2+.25)), n=vn(vec2(p.y*1.4-t*4.,side)); float g=(.03+.13*n*n)*sat(p.y*.8)*sat((w.x-p.y)*1.6)-abs(abs(p.x)-rim+.05); if(p.y>0.&&g>f){ f=g; core=c*1.4+.4; }
  } else if(own<1.5){
    // A whirlpool: water that thins as it is drawn in, and breaks white at the rim.
    float turn=a-2.3*log(r+.35)+t*1.5, n=fbm(vec2(turn*1.2,r*.9+t*1.3)*vec2(1.,1.)+vec2(sin(a)*1.3,cos(a)*1.3));
    float arms=sin(turn*4.+n*3.2), wide=mix(.95,.6,sat(r/w.w));
    f=(arms-wide)*.16*sat(r/1.2)*r*.55; f=min(f,-edge*.6); f=min(f,(r-.75)*.5);
    float foam=vn(spun(p,t*1.1)*2.6+n*2.); float crest=(.15*foam*foam+.03)*smoothstep(.25,.6,vn(spun(p,t*.8)*.7+3.))-abs(edge+.12);
    core=mix(c*1.25+.15,vec3(2.3),smoothstep(.02,.1,f)); if(crest>f){ f=crest; core=vec3(2.2); }
    float deep=sat(1.-r/w.w); o=vec4(vec3(.01,.015,.04),in_*(.25+.5*deep)); o=mix(o,vec4(c*1.1,1.),.26*in_*sat(arms*.7+.3)*(1.-.5*deep));
    o=mix(o,vec4(c*1.2,1.),.4*exp(-abs(edge+.1)*5.));
  } else if(own<2.5){
    // Feathers, row behind row, swept back from a spine that flies out.
    // One side is half a feather behind the other, so they beat and do not point.
    float x=abs(p.x+.16*sin(p.y*.7-t*2.6)*sat(p.y*.4)), wide=mix(w.y,w.z,sat(p.y/max(w.x,.1))), u=x/wide, sweep=p.y+x*(.35+1.15*u)-t*3.+side*.21;
    float row=floor(sweep/.84), k=fract(sweep/.84), h=h21(vec2(row,side+5.));
    float len=.55+.47*h, along=sat(u/len), width=(.1+.3*sin(3.1416*pow(along,.6)))*(1.-along*.55)*(.75+.35*h);
    // The front edge is a clean curve, the back edge is split into barbs.
    float barb=vn(vec2(sweep*3.+x*5.,x*1.3+row*7.)), back=.5-k; f=(width-abs(back)-(back>0.?.3*smoothstep(.4,.9,barb)*along:0.))*.5; if(u>len) f=-.2;
    f=min(f,-edge*.55); if(!lane&&p.y<.4) f=-1.;
    core=mix(c*1.05,vec3(2.4,2.3,2.),smoothstep(.02,.12,f)*(1.-along*.75));
    float spine=.1*sat(1.-p.y/w.x)*sat(p.y*2.)+.025-x; if(p.y>0.&&p.y<w.x-.4&&spine>f){ f=spine; core=vec3(2.4); }
    float ring=(.02+.12*pow(vn(spun(p,t*1.6)*1.7),2.))-abs(r-w.w+.12+.2*(fbm(spun(p,t)*1.2)-.5)); if((!lane)&&ring>f){ f=ring; core=c*1.4+.4; }
    float lit=exp(-max(0.,-f)*9.)*in_; o=vec4(vec3(.015,.01,.03),.34*in_); o=mix(o,vec4(c*1.15,1.),.5*lit*(1.-u*.35));
  } else if(own>4.5){
    // Where the blade comes down: its own shape in light, splits running out from it, and a ring that falls in on it over and over. Behind it, the way the hero will fly.
    float beat=fract(t*1.15), hit=exp(-beat*5.);
    float blade=min((.2*sat(1.25-abs(p.y)*.75)+.03)-abs(p.x+.03*sin(p.y*5.+t*2.)),1.35-abs(p.y)); f=blade*.7;
    core=mix(c*1.3+.2,vec3(2.5),smoothstep(.0,.07,f));
    float n=vn(vec2(a*1.6+9.,3.)), way=a*1.4324+(fbm(p*1.7)-.5)*1.1, split=abs(fract(way)-.5)*r*.698, open=(.05+.06*hit)*sat((w.w*(1.05+.5*n)-r)*1.3);
    float g=(open-split)*sat(r*2.); if(g>f&&r<w.w*1.6){ f=g; core=mix(c*1.2+.1,vec3(2.4),sat(g*18.)); }
    float falls=w.w*(1.02+.75*pow(1.-beat,2.))+.5*(fbm(spun(p,t*1.4)*1.5)-.5), ring=.24*pow(vn(spun(p,t*2.2)*1.7),2.)*(.5+.5*beat)-.02-abs(r-falls); if(ring>f){ f=ring; core=c*1.5+.4; }
    // Wisps along the leap, closer together where it ends.
    float back=-p.y, far=max(off-.7,.01), k=back/far; if(k>0.&&k<1.&&r>w.w*.9){
      float bow=.22*sin(p.y*1.3+t*3.), wisp=(.075*(1.-k*.6))*smoothstep(.35,.75,vn(vec2(p.y*1.5-t*6.,1.)))-abs(p.x-bow*k); if(wisp>f){ f=wisp; core=c*1.4+.3; }
    }
    float at=min(r-w.w,9.); o=vec4(vec3(.02,.01,.02),.45*sat(-at/.4)); o=mix(o,vec4(c*1.15,1.),.45*exp(-max(0.,at+.3)*2.6)*(.5+.5*hit));
  } else if(own>3.5){
    // A wheel: three long blades of light, each on a track of its own and further out, with the grit they grind off flying away from them.
    for(int i=0;i<3;i++){
      float n=float(i), track=w.w*(.5+.2*n)-.06, turn=fract((a-t*(3.6-.5*n)+n*2.1)/6.2832), wob=.22*(fbm(spun(p,-t*1.2)*.9+n*4.)-.5);
      float body=(.13+.15*n)*pow(turn,2.2)*sat((1.-turn)*16.), off2=r-track-wob+body*.7;
      float dry=.1*smoothstep(.5,.9,vn(vec2(a*2.*track,off2*17.)))*smoothstep(.95,.3,turn);
      float g=body-abs(off2)-dry; if(g>f){ f=g; core=mix(c*1.3+.15,vec3(2.4),smoothstep(.02,.12,g)*turn); }
      o=mix(o,vec4(c*1.15,1.),.5*pow(turn,1.6)*exp(-abs(off2)*3.2));
    }
    vec2 g2=vec2(a*w.w*1.4-t*6.,r*2.1-t*1.4), id=floor(g2); float h=h21(vec2(mod(id.x,37.),id.y)), grit=.1*step(.84,h)-length((fract(g2)-.5)*vec2(.35,1.)); if(grit>f&&d<-.1&&r>1.2){ f=grit*.6; core=c*1.4+.4; }
    float rim=.13*pow(vn(spun(p,-t*1.5)*1.6),2.2)-.006-abs(edge+.1); if(rim>f){ f=rim; core=c*1.4+.4; }
    o=mix(vec4(vec3(.015,.01,.03),.36*in_),o,o.a);
  } else {
    // The floor splits: one great crack straight ahead, broad under the blade, with a few that break off it to either side and taper out at the edge. Each shock that goes along opens them wider.
    float y=p.y, shock=fract(t*.8)*(w.x+3.), hot=exp(-abs(y-shock)*.9);
    float bend=((abs(fract(y*.3+.2)-.5)-.25)*.9+(vn(vec2(y*1.9,4.))-.5)*.3)*sat(y*.7), x=p.x-bend;
    float open=(.1+.2*sat(1.-y/max(w.x,.1))+.12*hot+.08*(vn(vec2(y*3.1,8.))-.5))*sat(y*1.6-.6)*sat((w.x-.3-y)*.55), g=open>.01?open-abs(x):-1.;
    float near=abs(x)+9.*step(y,.4)+9.*step(w.x,y);
    for(int i=0;i<6;i++){
      float n=float(i), h=h21(vec2(n,6.)), out_=(mod(n,2.)<.5?1.:-1.)*x, root=.9+n*1.2+h*.4, far=mix(w.y,w.z,sat((root+1.)/max(w.x,.1)))*(.72+.22*h), u=out_/far; if(u<0.||u>1.||y>w.x-.2) continue;
      float line=y-root-out_*(.75+.5*h)-(abs(fract(out_*.9+h)-.5)-.25)*.45;
      float b=(.17+.1*hot)*pow(1.-u,.8)-abs(line)*.75; g=max(g,b); near=min(near,abs(line)*.8+u*.35);
    }
    if(g>f){ f=g; core=mix(c*1.25+.15,vec3(2.4),smoothstep(.02,.13,g)); }
    o=mix(o,vec4(c*1.15,1.),(.3+.35*hot)*exp(-near*3.2));
    float thick=.3*pow(vn(p*1.3-vec2(0.,t*.9)),2.8)*(p.y<.6?1.3:.8)-.012, rim=thick-abs(edge+.12); if(rim>f&&thick>.012){ f=rim; core=mix(c*1.4+.3,vec3(2.3),sat(rim*12.)); }
    o=mix(vec4(vec3(.015,.01,.03),.36*in_),o,o.a); o=mix(o,vec4(c*1.15,1.),.32*in_*exp(-abs(edge+.1)*4.));
  }
  // It shows through a crowd, but the hero stands in front of it: clear of their feet, and of the floor their body hides from here.
  vec2 up=-vec2(viewMatrix[0][2],viewMatrix[2][2])/viewMatrix[1][2]*TALL; up=vec2(up.x*cos(facing)-up.y*sin(facing),up.x*sin(facing)+up.y*cos(facing));
  float clear=min(smoothstep(.5,.95,length(vP.xz)),smoothstep(.36,.62,length(vP.xz-up*sat(dot(vP.xz,up)/dot(up,up))))); f=min(f,(clear-.5)*.5); o.a*=clear;
`

/** All that a heavy attack would reach, on the floor before whoever is aiming it. What it reaches is asked of the simulation. */
export class Reach {
  readonly group: THREE.Group
  private w = { value: new THREE.Vector4() }
  private off = { value: 0 }
  private own = { value: 0 }
  private facing = { value: 0 }
  private age = 0

  constructor(c: THREE.IUniform<THREE.Color>) {
    // As far as the longest goes, and the widest circle all the way round.
    const floor = new THREE.PlaneGeometry(15, 19).rotateX(-Math.PI / 2).translate(0, 0, 2.5)
    this.group = lit(floor, { c, w: this.w, own: this.own, off: this.off, facing: this.facing }, HEAD, NATURES)
  }

  draw(area: Area, hero: Hero, dt: number) {
    this.group.visible = !!hero.readies
    this.age = hero.readies ? this.age + dt : 0
    if (!hero.readies) return
    const { far, wide, round, off } = floorOf(area, hero)
    const k = 1 - (1 - Math.min(1, this.age / SPREADS)) ** 3
    this.w.value.set(far * k, wide[0] * (0.4 + 0.6 * k), wide[1] * (0.4 + 0.6 * k), round * k)
    this.off.value = off
    this.own.value = NATURE[hero.loadout.signature.id]
    this.group.position.set(hero.x, 0.2, hero.z)
    this.group.rotation.y = this.facing.value = hero.facing
  }
}
