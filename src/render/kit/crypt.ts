import * as THREE from 'three'
import { candles } from '../foes/dress'
import { zoneWorld } from './zone'

/** The same colours as the arena, but what was brick red is bronze, so that only warnings are red. */
const PALETTE = `08060f 110d1f 1b1630 282044 3a2d5c 514070 6f5a8c 241420 3f2428 643a2c 8f5630 c0762f f0993a ffb84c ffdf86 fff7d2
  2b2230 453644 675058 917468 bc9a76 e2c79a 14213c 22395a 38597c 5f8ba3 a6d0d0 2f86a8 4fc9ea d4f8ff 5f2f96 a45cf0 e6bcff`.trim().split(/\s+/)

/** The Crypt: moonlight from above, amber fire, and standing water. */
export const crypt = zoneWorld({
  look: { palette: PALETTE, sky: '#0a0716', exposure: 1.3, bloom: 0.8, dither: 0.04, vignette: 0.55, rays: { color: '#3b4c92', strength: 0.1 }, rim: '#fff0d2' },
  foe: { color: '#938abf', glow: '#b06cff', outfit: candles },
  dust: '#7a6a72',
  dark: '.0065,.005,.017',
  sky: { above: '#4c6cb4', below: '#241c3a', power: { open: 1, deep: 0.6 } },
  sun: { color: '#7296e6', from: new THREE.Vector3(-0.75, 1, 0.05).multiplyScalar(30), power: { open: 1.25, deep: 0.45 } },
  carried: '#ffe2b8',
  floor: {
    color: '#2f3146',
    albedo: 'c=mix(c,vec3(.13,.11,.1),dust(vW));',
    water: 'vec2 wob=(vec2(vn(vW.xz*5.+uTime*.6),vn(vW.zx*5.-uTime*.5))-.5)*.007; o=mix(o,o*.35+mirror(wob)*.85+vec3(.002,.011,.017)*wet,w);',
    mist: '.008,.009,.03',
  },
  slab: 'float cr=abs(vn(vW.xz*1.7+9.)-.5); if(cr<.012&&vn(vW.xz*.6)>.5) c*=.6; c=mix(c,vec3(.2,.17,.15),dust(vW)*.4);',
  flame: '2.6,1.75,.9',
})
