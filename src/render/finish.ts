import * as THREE from 'three'
import { shared, toon } from './materials'
import type { Piece } from './parts'

/**
 * What a surface is made of, and how it answers light. Every piece of gear says which, so metal, cloth and glass read apart
 * even at the few pixels each gets in play.
 */
export const FINISHES = ['matte', 'metal', 'cloth', 'stone', 'glass', 'glow', 'ember', 'radiant', 'arc'] as const
/**
 * `glow` is a steady light and `ember` one that swells with `breath`. `radiant` is a body made of light, with form.
 * `arc` is a jagged spark that comes and goes. `glass` needs smooth normals, and holds a small storm.
 */
export type Finish = (typeof FINISHES)[number]

/** Slow breathing from 0 to 1, shared by parts that swell and lights that swell with them. */
export const breath = (t: number) => 0.5 - 0.5 * Math.cos(t * 1.9)

/** How a hero is lit by temper. One set of values, shared by everything the hero is drawn with. The hero is the only writer. */
export const shine = { uTemper: { value: 0 }, uTint: { value: new THREE.Color() } }

/** A paint is never drawn. It carries a colour and a finish to `fit`. `seam` is how much of it lights up from temper 5. */
export type Dye = THREE.MeshBasicMaterial & { userData: { finish: Finish; seam: number } }

/**
 * Writes what the shader needs to know about a piece into its vertices: its finish, how high each point is on that piece,
 * how much it lights up as a seam, and a number of its own, so that neighbours never gleam as one.
 */
export function fit({ geometry, joint }: Piece, { finish, seam }: Dye['userData'], own: number) {
  const at = geometry.attributes.position
  const box = new THREE.Box3().setFromBufferAttribute(at as THREE.BufferAttribute)
  // Limbs hang along +Z, so their upper end is the near one.
  const limb = joint.userData.limb as boolean | undefined
  const [from, to] = limb ? [box.max.z, box.min.z] : [box.min.y, box.max.y]
  const stuff = new Float32Array(at.count * 4)
  for (let i = 0; i < at.count; i++) {
    const h = limb ? at.getZ(i) : at.getY(i)
    stuff.set([FINISHES.indexOf(finish), (h - from) / (to - from || 1), seam, own], i * 4)
  }
  geometry.setAttribute('stuff', new THREE.BufferAttribute(stuff, 4))
}

const is = (f: Finish) => `abs(kind-${FINISHES.indexOf(f)}.)<.5`

/**
 * The hero's one material. Lamps decide how bright the hero is but barely what colour, so gear keeps its own hue on any floor.
 * Metal reflects an invented room rather than the lamps: dark below, a hard bright horizon, and light overhead. That gives each
 * plate its own bright and dark band, which slides as the hero turns. Temper polishes it.
 */
export function worn() {
  const m = toon({
    grime: 0, outline: 'hero',
    vertexHead: 'attribute vec4 stuff; varying vec4 vStuff; varying vec3 vOwn;',
    vertex: 'vStuff = stuff; vOwn = position;',
    fragmentHead: `varying vec4 vStuff; varying vec3 vOwn; uniform float uTemper; uniform vec3 uTint;
      const vec3 SKY = vec3(0., .819, .574);
      float room(vec3 n){
        vec3 r = reflect(vec3(0.,0.,-1.), n);
        float up = asin(clamp(dot(r, SKY), -1., 1.));
        float e = mix(.42, .16, smoothstep(-1.2, -.75, up));        // light off the floor, then the dark under it
        e = mix(e, 1.55, smoothstep(-.34, -.16, up));                // the horizon, hard-edged
        e = mix(e, .5, smoothstep(.04, .3, up));
        e = mix(e, .95, smoothstep(.62, 1.1, up));                   // whatever hangs overhead
        return e * (1. + .28*sin(r.x*4.6 + .8));
      }
      /** One jagged bolt across a disc from -1 to 1. */
      float bolt(vec2 p, float seed){
        float t = floor(uTime*7. + seed*5.), a = h21(vec2(t, seed))*6.28;
        p = mat2(cos(a), sin(a), -sin(a), cos(a))*p;
        float x = p.x + (vn(vec2(p.y*3.6 + t*3.1, t + seed*9.)) - .5)*1.1*(1. - p.y*p.y*.6);
        return smoothstep(.17, .04, abs(x));
      }`,
    after: `
      vec3 dye = vColor.rgb; float kind = floor(vStuff.x + .5), lay = vStuff.y, own = vStuff.w;
      vec3 n = normalize(vNormal);
      float T = uTemper, polish = T/9.*.55 + step(2.5, T)*.45;
      float lit = clamp(dot(o, vec3(.3,.6,.1)) / max(.004, dot(dye, vec3(.3,.6,.1))), .35, 1.2);
      vec3 hard = dye*(.24 + lit*.92);
      bool shiny = false;
      if (${is('metal')}) {
        shiny = true;
        // Bent a little from top to bottom, so even a flat plate shows a horizon.
        float e = room(normalize(n + SKY*(lay - .5)*.62));
        e = mix(.62 + (e - .62)*.72, e*1.12, polish);
        o = dye*(.1 + e*(.45 + lit*.72));
        o += mix(dye, vec3(1.), .45)*smoothstep(1.25, 1.7, e)*(.22 + polish*.9);
      } else if (${is('cloth')}) {
        float fold = vn(vec2(vOwn.x*9. + vOwn.z*7. + own*20., vOwn.y*1.3 + own*9.));
        o = hard*(.52 + .5*lay)*(.72 + .56*fold) + dye*.28*pow(1. - abs(n.z), 2.);
      } else if (${is('stone')}) {
        float vein = abs(vn(vOwn.xy*5. + vOwn.z*4. + own*30.) - .5);
        o = hard*(.62 + .5*lay)*(.82 + .36*h21(floor(vOwn.xy*22.) + own)) * smoothstep(.0, .05, vein + .01);
      } else if (${is('glass')}) {
        // The way the surface faces stands in for where on the ball this is, so the storm needs no geometry.
        float edge = 1. - n.z;
        o = dye*(.16 + .3*lit + 1.5*edge*edge) + dye*smoothstep(-.2, -.8, n.y)*.5;
        float storm = max(bolt(n.xy, own), bolt(n.yx*1.15, own + .37)*step(.35, h21(vec2(floor(uTime*3.), own))));
        o = mix(o, vec3(2.1, 2.5, 3.), storm*(1. - edge*.6));
        o += uTint*.35*(1. - edge)*(.6 + .4*sin(uTime*5. + own*9.));
        if (dot(n, normalize(vec3(-.45, .62, .65))) > .955) o = vec3(2.6);
        shiny = true;
      } else if (${is('glow')}) o = dye*(1. + T*.03);
      else if (${is('ember')}) o = dye*(.42 + .58*(.5 - .5*cos(uTime*1.9)))*(1. + T*.04);
      else if (${is('radiant')}) {
        // Hottest where it faces us, with colour gathering at the edges and light climbing through it.
        float face = smoothstep(.25, .95, n.z), climb = vn(vec2(vOwn.x*5. + vOwn.z*5., vOwn.y*4. - uTime*1.3 + own*7.));
        // Three clear steps of light, so a glowing limb still has a round side and a far side.
        vec3 far = mix(dye*.55, vec3(.42, .3, .95), smoothstep(.1, -.8, n.x*.8 + n.y*.5)*.75);
        float heat = face*.62 + climb*.34 + lay*.24 - .22;
        o = mix(far, dye*1.15 + .12, smoothstep(.12, .34, heat));
        o = mix(o, vec3(1.9, 2.3, 2.15), smoothstep(.52, .74, heat));
      } else if (${is('arc')}) {
        if (h21(vec2(floor(uTime*8. + own*31.), own)) < .52) discard;
        o = dye;
      } else o = hard*(.66 + .42*lay);

      float glows = step(4.5, kind);
      if (T > .5 && glows < .5) {
        // Each step is a little brighter and cleaner. From 3 a gleam runs over it, more often as it climbs.
        o *= 1. + T*.028;
        float line = dot(vW, normalize(vec3(.5, 1., -.2)))*.24 - uTime*(.3 + T*.02);
        float gleam = smoothstep(.9, .985, fract(line))*smoothstep(1., .985, fract(line));
        o += (shiny ? mix(dye, vec3(1.), .62) : dye*.7)*gleam*step(2.5, T)*(1.05 + T*.12);
        // From 5 the seams burn in the set's own colour, and light runs along them.
        float seam = vStuff.z*step(4.5, T);
        float run = .72 + .28*sin(vOwn.y*7. + vOwn.z*7. + own*6. - uTime*3.4);
        o = mix(o, uTint*(1.25 + (T - 5.)*.22)*run, seam*(.84 + .04*(T - 5.)));
        // From 7 every surface shifts colour as it turns, like oil on water.
        float turn = n.x*.9 + n.y*.7 + vOwn.y*.55 + own*.25 - uTime*.16;
        vec3 oil = .5 + .5*cos(6.28*(turn + vec3(0., .33, .67)));
        o += (oil*.62 + uTint*.3*oil.g)*step(6.5, T)*(.3 + .13*(T - 7.))*(1. - seam)*(.35 + .65*lit)*(shiny ? 1.25 : .7);
      }`,
  }, shine)
  m.vertexColors = true
  return m
}

/** Uniforms every hero effect may read. */
export const effect = { ...shine, uTime: shared.uTime }
