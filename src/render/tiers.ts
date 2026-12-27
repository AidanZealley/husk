import type { Area } from '../sim/area'
import type { Foe } from '../sim/run'

/**
 * How finely an enemy is made, as gear has its tempers: plain on the first floor of a delve, polished steel on the second, dark with light in its seams on the
 * third, and gold for an elite, wherever it is. It says how dangerous somebody is before they move. A boss looks like nobody else, and has none.
 */
export const [PLAIN, STEEL, BURNING, GOLD] = [0, 1, 2, 3]
export const tierOf = (f: Foe, area: Area) => (f.elite ? GOLD : Math.min(BURNING, f.kind === 'dummy' ? PLAIN : area.floor ?? PLAIN))

/** What an enemy's pixels write to alpha. Gold is lit along its edge as a boss is, and has the colours of gear to be drawn with, or a world without gold would make it brown. */
export const MARK = 'vState.w>2.5?4.:1.'

/**
 * GLSL for the skin of an enemy, after it is lit. `t` is the tier, `vObj` a place on the body that moves with it, `o` the colour so far and `ember` the light of the world's
 * enemies. No tier is bright all over, because the hero and the red of a warning have to stand out from a crowd of any of them.
 */
export const tiers = (ember: string) => `
  float t=vState.w;
  if(t>.5){
    float l=dot(o,vec3(.3,.6,.1)), up=max(0.,normalize(vNormal).y), edge=pow(1.-abs(normalize(vNormal).z),2.);
    float band=smoothstep(.86,1.,sin(vObj.y*2.6+(vW.x-vW.z)*.9-uTime*1.3));
    float n=vn(vObj.xy*7.+vObj.z*5.), seam=1.-smoothstep(.02,.075,abs(n-.5));
    if(t<1.5) o=mix(o,vec3(.86,.94,1.06)*l*(.7+l*1.4),.8)+vec3(.6,.72,.9)*(edge*.34*up+band*.2);
    else if(t<2.5) o=mix(o,vec3(.5,.42,.62)*l,.6)*.72+${ember}*seam*(.32+.12*sin(uTime*2.+vObj.y*3.));
    else o=vec3(1.75,.86,.05)*l*(1.1+l*1.2)+vec3(1.,.55,.05)*(.03+edge*.3+band*.5);
  }`
