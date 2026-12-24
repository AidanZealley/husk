import * as THREE from 'three'
import { toon } from './materials'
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
 * how much it lights up as a seam, and a number of its own, so that neighbours never gleam as one. The weapon adds 2 to that
 * number, which the pipeline sees as an alpha of 3.
 */
export function fit({ geometry, joint }: Piece, { finish, seam }: Dye['userData'], own: number, weapon = false) {
  const at = geometry.attributes.position
  const box = new THREE.Box3().setFromBufferAttribute(at as THREE.BufferAttribute)
  // Limbs hang along +Z, so their upper end is the near one.
  const limb = joint.userData.limb as boolean | undefined
  const [from, to] = limb ? [box.max.z, box.min.z] : [box.min.y, box.max.y]
  const stuff = new Float32Array(at.count * 4)
  for (let i = 0; i < at.count; i++) {
    const h = limb ? at.getZ(i) : at.getY(i)
    stuff.set([FINISHES.indexOf(finish), (h - from) / (to - from || 1), seam, own + (weapon ? 2 : 0)], i * 4)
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
    grime: 0, outline: '2. + step(1.5, vStuff.w)',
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
      vec3 dye = vColor.rgb; float kind = floor(vStuff.x + .5), lay = vStuff.y, own = fract(vStuff.w);
      vec3 n = normalize(vNormal);
      float T = uTemper, polish = T/9.*.65 + step(2.5, T)*.35;
      float lit = clamp(dot(o, vec3(.3,.6,.1)) / max(.004, dot(dye, vec3(.3,.6,.1))), .35, 1.2);
      vec3 hard = dye*(.24 + lit*.92);
      bool shiny = false;
      if (${is('metal')}) {
        shiny = true;
        // Bent a little from top to bottom, so even a flat plate shows a horizon.
        float e = room(normalize(n + SKY*(lay - .5)*.62));
        // As made it is dull and even. Polish parts it into darker darks, a wider and brighter horizon, and a purer colour.
        e = mix(.58 + (e - .62)*.42, .66 + (e - .62)*1.3, polish);
        o = dye*max(.07, .1 + e*(.45 + lit*.72));
        o = mix(vec3(dot(o, vec3(.3, .6, .1)))*.9, o, .86 + polish*.3);
        o += mix(dye, vec3(1.), .3 + polish*.25)*smoothstep(1.32 - polish*.3, 1.62 - polish*.3, e)*polish*1.15;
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
        // Lit from inside like cut crystal: three clear steps of its own colour, and white only along the top edges.
        float climb = vn(vec2(vOwn.x*4. + vOwn.z*4., vOwn.y*3. - uTime*.9 + own*7.));
        float face = dot(n, normalize(vec3(-.42, .74, .52)))*.5 + .5 + (climb - .5)*.3 + (lay - .5)*.22;
        vec3 deep = mix(dye, vec3(.2, .2, .75), .5)*.2;
        face += (own - .5)*.16;
        o = mix(deep, dye*.26, smoothstep(.3, .34, face));
        o = mix(o, dye*.62, smoothstep(.52, .56, face));
        o = mix(o, dye*(1. + polish*.25) + .06, smoothstep(.78, .82, face));
        o = mix(o, vec3(.95, 1.35, 1.25), smoothstep(1. - polish*.08, 1.03 - polish*.08, face));
      } else if (${is('arc')}) {
        if (h21(vec2(floor(uTime*8. + own*31.), own)) < .52) discard;
        o = dye;
      } else o = hard*(.66 + .42*lay);

      float glows = step(4.5, kind);
      if (T > .5 && glows < .5) {
        // Each step is a little brighter, and from 3 leather and cloth take a sheen as well. From 3 a thin line of light runs over everything, more often as it climbs.
        o *= .88 + T*.042;
        if (!shiny) o += dye*smoothstep(.55, .62, n.y)*step(2.5, T)*(.3 + T*.05);
        float line = fract(dot(vW, normalize(vec3(.5, 1., -.2)))*.3 - uTime*(.3 + T*.02));
        float gleam = smoothstep(.945, .955, line)*step(line, .97) + .4*step(.988, line);
        o += mix(dye, vec3(1.), shiny ? .35 : .1)*gleam*step(2.5, T)*(shiny ? 1.4 : .6);
        // From 7 bands of violet, sky and rose slide over every surface as it turns, like oil on water. Dark parts stay dark.
        float turn = n.x*1.1 + n.y*.8 + vOwn.y*.7 + own*.4 - uTime*.17, hue = fract(turn*.5)*3.;
        vec3 oil = hue < 1. ? vec3(.42, .26, 1.) : hue < 2. ? vec3(.12, .72, 1.) : vec3(1., .34, .62);
        float bright = dot(o, vec3(.3, .6, .1));
        o = mix(o, oil*(.1 + bright*1.7), step(6.5, T)*smoothstep(.42, .5, fract(turn*1.5))*(.46 + .1*(T - 7.))*(shiny ? 1. : .6));
        // From 5 the seams burn in the set's own colour, and the foot of every plate catches it.
        // It takes the place of the colour under it, because gold light added to blue steel is only grey.
        float burn = step(4.5, T), hot = (T - 5.)/4., run = .8 + .2*sin(vOwn.y*7. + vOwn.z*7. + own*6. - uTime*3.4);
        o = mix(o, uTint*(.5 + .25*hot)*run, burn*(1. - vStuff.z)*smoothstep(.34, .2, lay)*(shiny ? .62 + .1*hot : .3));
        o = mix(o, (uTint + .05*hot)*(1.35 + .75*hot)*run, vStuff.z*burn);
      }`,
  }, shine)
  m.vertexColors = true
  return m
}
