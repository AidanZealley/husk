import * as THREE from 'three'
import { candles } from '../foes/dress'
import { zoneWorld, type Surface } from './zone'

/** The same colours as the arena, but what was brick red is bronze, so that only warnings are red. */
const PALETTE = `08060f 110d1f 1b1630 282044 3a2d5c 514070 6f5a8c 241420 3f2428 643a2c 8f5630 c0762f f0993a ffb84c ffdf86 fff7d2
  2b2230 453644 675058 917468 bc9a76 e2c79a 14213c 22395a 38597c 5f8ba3 a6d0d0 2f86a8 4fc9ea d4f8ff 5f2f96 a45cf0 e6bcff`.trim().split(/\s+/)

const MOON = new THREE.Vector3(-0.75, 1, 0.05).multiplyScalar(30)
/**
 * Water that slows whoever wades in it, `wet` deep. The floor has sunk there: stone around it is dark with damp, and the paving goes on under the surface
 * and is lost as it gets deeper. It is a dim teal, only as bright as the light there, and shows what stands round it. The arena has the same.
 */
export const WATER = `float deep=wet+(vn(vW.xz*1.7)-.5)*.34; vec3 stone=o; float light=dot(o,vec3(.3,.5,.2));
  // Firelight never makes it bright.
  vec3 tint=light/(1.+9.*light)*vec3(.22,1.05,1.2)+vec3(.0015,.009,.012);
  o*=1.-.55*smoothstep(.1,.45,deep);
  float pool=smoothstep(.45,.48,deep); if(pool>0.){
    float down=smoothstep(.46,.92,deep), across=(vW.x-vW.z)*.7071, away=vW.x+vW.z;
    float swell=vn(vec2(across*.9+uTime*.12,away*2.4-uTime*.35)), fine=vn(vec2(across*2.2-uTime*.2,away*5.+uTime*.6));
    vec2 wob=vec2((swell-.5)*.02+(fine-.5)*.008,(swell-.5)*.006);
    vec2 q=vW.xz/.75+wob*3.; vec2 f=abs(fract(q)-.5);
    // A little of its own colour, as strong as the light there, and more of it the deeper it is.
    stone=mix(stone,tint,.45+.45*down);
    vec3 bed=stone*mix((.55+.5*h21(floor(q)))*(1.-.6*step(.45,max(f.x,f.y))),.45,down);
    // It gives way to whatever is bright enough to be seen in it, or the two would turn to mud.
    vec3 back=mirror(wob); float clear=1.-.85*smoothstep(.04,.3,dot(back,vec3(.3,.5,.2)));
    bed=bed*clear+back*mix(.55,.95,down)*(.8+.5*smoothstep(.55,.8,swell));
    // Where nothing stands to be seen in it, what light there is still lies on the swell.
    bed+=stone*clear*(.7*smoothstep(.54,.62,swell)+2.2*smoothstep(.72,.76,fine)*smoothstep(.4,.6,swell))*(.4+.6*down);
    float lip=(1.-smoothstep(.48,.525,deep+.02*sin(uTime*1.1+vW.x)))*smoothstep(.38,.62,vn(vW.xz*2.3+uTime*.12));
    o=mix(o,bed+stone*2.8*lip,pool); }`
/** What burns under the third floor shows between its slabs, wandering, and is never as red as a warning. */
const EMBERS = `if(uFloor>1.5){ float hot=smoothstep(.38,.64,fbm(vW.xz*.22+7.)+.12*sin(uTime*.5+vW.x*.3+vW.z*.2)); float vein=1.-smoothstep(.0,.07,abs(vn(vW.xz*1.6+3.)-.5));
  o+=vec3(1.25,.4,.05)*hot*(.05+vein*1.05)*(.8+.2*sin(uTime*2.+vW.x*2.)); }`

/** The Crypt: moonlight from above, amber fire, and standing water. */
export const cryptSurface: Surface = {
  look: { palette: PALETTE, sky: '#0a0716', exposure: 1.3, bloom: 0.8, dither: 0.04, vignette: 0.55, rays: { color: '#3b4c92', strength: 0.1 }, rim: '#fff0d2' },
  foe: { color: '#938abf', glow: '#b06cff', outfit: candles },
  motes: { color: '#ff9a3c', rise: 0.9, floor: 2 },
  dust: '#7a6a72',
  dark: '.0065,.005,.017',
  sky: { above: '#4c6cb4', below: '#241c3a', power: { open: 1, deep: 0.6 } },
  sun: { color: '#7296e6', from: MOON, power: { open: 1.25, deep: 0.45 } },
  floors: [
    {},
    { sky: { above: '#3f8fa8', below: '#12343a', power: { open: 0.95, deep: 0.7 } }, sun: { color: '#6fc4d8', from: MOON, power: { open: 0.95, deep: 0.4 } } },
    { sky: { above: '#7a4a52', below: '#7a3412', power: { open: 0.95, deep: 0.75 } }, sun: { color: '#e08a52', from: MOON, power: { open: 0.75, deep: 0.35 } } },
  ],
  carried: '#ffe2b8',
  floor: {
    color: '#2f3146',
    albedo: 'c=mix(c,vec3(.13,.11,.1),dust(vW));',
    water: WATER + EMBERS,
    mist: '.008,.009,.03',
  },
  slab: 'float cr=abs(vn(vW.xz*1.7+9.)-.5); if(cr<.012&&vn(vW.xz*.6)>.5) c*=.6; c=mix(c,vec3(.2,.17,.15),dust(vW)*.4);',
  flame: '2.6,1.75,.9',
}
export const crypt = zoneWorld(cryptSurface)
