import * as THREE from 'three'
import { roots } from '../foes/dress'
import { zoneWorld } from './zone'

/** Greens and teal, with bone and bark for warmth, and fires as pale as straw. The last eight are the quiet mosses that the floor is made of, and the two of them that sun falls on, and two that a fire does. After them comes blue iron. */
const PALETTE = `04100f 08201f 0d3231 14484a 1d6466 2f8683 55aba0 8fd0bd c8efd6 0c1d12 143019 1f4a20 2f6a2a 4a8c34 78b045 aed266 e2f2a0
  141a1b 232d2e 364443 4d5f5b 6d827a 96aa9c c3d0ba eef4d8 2a2418 463b26 6a5a3a 94835a c0b083 e0c56c fbe9a6
  1d3026 28402f 34523a 446647 58774f 728c60 6b8f4a 8fac66
  222f38 3a4c58 5b7080`.trim().split(/\s+/)

/** Short moss, a little worn down to earth where feet go. Nothing in it is lighter or darker than its neighbour by much. */
const MOSS = `{ float m=fbm(vW.xz*.3+2.3)+(vn(vW.xz*2.3)-.5)*.1; c=m>.6?vec3(.05,.098,.054):m>.44?vec3(.038,.078,.047):vec3(.03,.06,.044); c*=.93+.14*step(.5,h21(floor(vW.xz*7.))); }`
/** Moss on whatever faces the sky, and in patches down the sides. It keeps off horn, pale metal and blue iron, and out of what is black. */
const GROWN = `{ float up=normalize(cross(dFdx(vW),dFdy(vW))).y; float m=smoothstep(.55,.62,fbm(vW.xz*.55+vW.y*.45+4.)+max(up,0.)*.16);
  m*=mix(.12,1.,uOpen)*step(c.b,c.g*1.2)*smoothstep(.02,.03,c.g)*(1.-smoothstep(.22,.3,c.g));
  c=mix(c,vn(vW.xz*5.+vW.y*5.)>.55?vec3(.085,.2,.07):vec3(.045,.13,.055),m*.9); }`

/** The Overgrown Works: sun through leaves, moss over iron, and teal water wherever there is mire. */
export const works = zoneWorld({
  look: { palette: PALETTE, sky: '#1d5a55', exposure: 1.35, bloom: 0.75, dither: 0.03, vignette: 0.5, rays: { color: '#8fd8a8', strength: 0.16, below: 0 }, rim: '#fff3d0' },
  foe: { color: '#d3c9ae', glow: '#a6d048', outfit: roots },
  motes: { color: '#e8ffb0', rise: 0.15 },
  dust: '#6f8a58',
  dark: '.006,.022,.02',
  sky: { above: '#7fd0c4', below: '#1c3a30', power: { open: 1, deep: 0.55 } },
  sun: { color: '#eaffd0', from: new THREE.Vector3(0.7, 1, 0.25).normalize().multiplyScalar(40), power: { open: 2.4, deep: 0.5 } },
  carried: '#fff0cf',
  floor: {
    color: '#ffffff',
    albedo: `${MOSS} c=mix(vec3(.042,.043,.062)*(.85+.3*step(.52,fbm(vW.xz*.5))),c,uOpen); c=mix(c,vec3(.078,.08,.06),dust(vW)*.6);`,
    // Water lies only where there is mire, so whatever looks wet is slow. Its edge is pale and it always moves.
    water: `float deep=wet+(vn(vW.xz*1.7)-.5)*.34; float pool=smoothstep(.44,.5,deep); if(pool>0.){
      vec2 wob=(vec2(vn(vW.xz*3.+uTime*.5),vn(vW.zx*3.-uTime*.4))-.5)*.018; o=mix(o,o*.2+vec3(.008,.085,.09)+mirror(wob)*.55,pool);
      o+=vec3(.2,.42,.35)*pool*(1.-smoothstep(.5,.58,deep+.025*sin(uTime*1.1+vW.x))); if(vn(vW.xz*vec2(2.,5.)+vec2(uTime*.3,0.))>.86) o+=vec3(.14,.3,.27)*pool; }`,
    mist: '.008,.03,.022',
  },
  slab: 'float m=smoothstep(.46,.56,fbm(vW.xz*.6+4.)); c=mix(c,vec3(.038,.078,.047),m*.8*uOpen);',
  stone: GROWN,
  // Sun and leaf shadow, wide and soft, drifting as the crowns above sway. Never strong enough to break up whoever stands in it.
  shade: {
    head: `float dapple(vec3 p){ vec2 q=p.xz-p.y*vec2(.7,.25); q+=vec2(sin(uTime*.4+q.y*.35),cos(uTime*.31+q.x*.3))*.3;
      return smoothstep(.4,.6,vn(q*.3+3.)*.62+vn(q*.8+vec2(uTime*.06,4.))*.38); }`,
    after: 'o*=mix(vec3(1.),mix(vec3(.64,.74,.82),vec3(1.26,1.22,.96),dapple(vW)),uOpen);',
  },
  growth: { blade: `${MOSS} c=mix(c*1.5,vec3(.07,.15,.05),.6);`, shaft: '.1,.17,.07', haze: '.004,.022,.017' },
  flame: '2.7,2.4,1.5',
})
