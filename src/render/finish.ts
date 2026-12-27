import * as THREE from 'three'
import { toon } from './materials'
import type { Piece } from './parts'
import type { Lit } from './temper'

/**
 * What a surface is made of, and how it answers light. Every piece of gear says which, so metal, cloth and glass read apart
 * even at the few pixels each gets in play.
 */
export const FINISHES = ['matte', 'metal', 'cloth', 'stone', 'glass', 'wax', 'glow', 'ember', 'radiant', 'arc'] as const
/**
 * `glow` is a steady light and `ember` one that swells with `breath`. `radiant` is a body made of light, with form.
 * `wax` is hardened leather: near black in the shade, with a warm worn streak where it bends. `arc` is a jagged spark that comes and goes. `glass` needs smooth normals, and holds a small storm.
 */
export type Finish = (typeof FINISHES)[number]

/** Slow breathing from 0 to 1, shared by parts that swell and lights that swell with them. */
export const breath = (t: number) => 0.5 - 0.5 * Math.cos(t * 1.9)

/** A paint is never drawn. It carries a colour and a finish to `fit`. `seam` is how much of it burns once tempered. */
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
export function worn(own: Lit) {
  const m = toon({
    grime: 0, outline: 'uMark',
    vertexHead: 'attribute vec4 stuff; varying vec4 vStuff; varying vec3 vOwn;',
    vertex: 'vStuff = stuff; vOwn = position;',
    fragmentHead: `varying vec4 vStuff; varying vec3 vOwn; uniform float uPolish,uSheen,uBright,uGlow,uShimmer,uBurn,uMark,uGone; uniform vec2 uGlint; uniform vec3 uTint,uSeam;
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
      float ash = vn(vOwn.xy*4. + vOwn.z*3.) - uGone*1.1; if (uGone > 0. && ash < 0.) discard;
      vec3 dye = vColor.rgb; float kind = floor(vStuff.x + .5), lay = vStuff.y, own = vStuff.w;
      vec3 n = normalize(vNormal);
      float polish = uPolish;
      float lit = clamp(dot(o, vec3(.3,.6,.1)) / max(.004, dot(dye, vec3(.3,.6,.1))), .35, 1.2);
      float soft = .54 + .42*dot(n,normalize(vec3(-.5,.75,.64)));
      vec3 hard = dye*(.12 + lit*.34 + soft*.78);
      // In play a single pixel can cover an entire ridge. Keep the broad faces lit and soften the glint.
      float distant = smoothstep(.006, .023, min(length(dFdx(vW)), length(dFdy(vW))));
      float fine = distant*smoothstep(.4, 1.6, length(fwidth(n)));
      bool shiny = false;
      if (${is('metal')}) {
        shiny = true;
        // Thin, cool reflections on lacquer and a warm return from below. The curvature comes from the mesh.
        vec3 r = reflect(vec3(0.,0.,-1.), n);
        float e = room(n);
        float fresnel = pow(1. - abs(n.z), 3.);
        float strip = smoothstep(.76,.96,-r.x) * smoothstep(-.55,.36,r.y);
        float sky = smoothstep(.74,.96, dot(r, normalize(vec3(.45,.85,-.3))));
        float grain = h21(floor((vOwn.xy + vOwn.z * vec2(.41,.69))*650.));
        float light = (.1 + e*(.38 + lit*.66)) * (.85 + .26*grain);
        o = dye * light * (.9 + polish*.35);
        // A flat plate takes a reflection all at once, so half of it is the plate's own colour.
        vec3 reflection = mix(vec3(.46,.71,1.)*.6, dye*1.6, .55);
        o += reflection*(.23*strip + .32*sky + .21*fresnel + .065*smoothstep(1.25,1.9,e))*(.74+.46*grain);
        o = mix(o, dye*(.46 + .91*soft), .26*distant + .69*fine);
        o *= 1. - vStuff.z * (.07*distant + .53*fine);
        // A plate is flat, so all of it faces the light at once. It brightens in its own colour, and only a bar across it goes white.
        float flash = smoothstep(1.32 - polish*.3, 1.62 - polish*.3, e)*polish;
        float bar = smoothstep(.13, .08, abs(fract(dot(vOwn, vec3(1.3,2.1,.9)) + own*3.) - .5));
        o += dye*flash*1.2 + mix(dye, vec3(1.), .5)*bar*flash*.8;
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
        o = mix(o, vec3(2.1, 2.5, 3.), storm*(1. - edge*.6)*(.4 + .6*polish));
        o += uTint*.35*(1. - edge)*(.6 + .4*sin(uTime*5. + own*9.));
        if (dot(n, normalize(vec3(-.45, .62, .65))) > .955) o = vec3(.6 + 2.*polish);
        shiny = true;
      } else if (${is('wax')}) {
        shiny = true;
        float e = room(n), worn = vn(vOwn.xy*vec2(26.,7.) + vOwn.z*17. + own*40.);
        float sky = smoothstep(.55, .95, dot(reflect(vec3(0.,0.,-1.), n), normalize(vec3(-.35,.8,-.1))));
        o = dye*(.2 + lit*.22 + soft*.5 + .16*lay)*(.82 + .3*worn);
        o += mix(dye, vec3(.6,.5,.33), .32)*((smoothstep(1.05,1.5,e)*.34 + sky*.42)*(.45 + .9*worn) + polish*.3*smoothstep(1.2,1.5,e))*(1. - .55*fine);
      } else if (${is('glow')}) o = dye*uGlow;
      else if (${is('ember')}) o = dye*(.42 + .58*(.5 - .5*cos(uTime*1.9)))*uGlow;
      else if (${is('radiant')}) {
        // Lit from inside like cut crystal: three clear steps of its own colour, and white only along the top edges.
        float climb = vn(vec2(vOwn.x*4. + vOwn.z*4., vOwn.y*3. - uTime*.9 + own*7.));
        float face = dot(n, normalize(vec3(-.42, .74, .52)))*.5 + .5 + (climb - .5)*.3 + (lay - .5)*.22;
        vec3 deep = mix(dye, vec3(.2, .2, .75), .5)*.2;
        face += (own - .5)*.16;
        o = mix(deep, dye*.26, smoothstep(.3, .34, face));
        o = mix(o, dye*.62, smoothstep(.52, .56, face));
        o = mix(o, dye*(1. + polish*.25) + .06, smoothstep(.78, .82, face));
        o = mix(o, vec3(.95, 1.35, 1.25), smoothstep(1. - polish*.1, 1.03 - polish*.1, face));
        // Cloudy until it is polished.
        o = mix(dye*(.2 + .34*smoothstep(.45, .5, face)), o, .15 + .85*polish);
      } else if (${is('arc')}) {
        if (h21(vec2(floor(uTime*8. + own*31.), own)) < .52) discard;
        o = dye;
      } else o = hard*(.82 + .11*lay);

      float glows = step(5.5, kind);
      if (glows < .5) {
        o *= uBright;
        // Leather and cloth take a sheen where they face up.
        if (!shiny) o += dye*smoothstep(.5, .57, n.y)*uPolish*.6;
        // The set's own colour at full strength. Light that crosses a flat plate takes it, because a white one would leave the plate grey.
        vec3 pure = dye/max(.02, max(dye.r, max(dye.g, dye.b)));
        // Each face turned to the light is a clear step brighter, which shows even on a hero of forty pixels.
        if (${is('wax')} || !shiny) o += mix(pure, vec3(1.), .25)*smoothstep(.5, .62, dot(n, normalize(vec3(-.5, .72, .48))))*uSheen*(.07 + .35*max(dye.r, max(dye.g, dye.b)));
        // A line of light with a thin one behind it runs over everything.
        float line = fract(dot(vW, normalize(vec3(.5, 1., -.2)))*.3 - uTime*.45);
        float gleam = smoothstep(.915, .93, line)*step(line, .955) + .6*step(.975, line);
        o += (shiny ? mix(pure*.8, vec3(1.), .12) : mix(dye, vec3(1.), .12))*gleam*uShimmer*.7;
        // Bands of colour slide over every surface as it turns, like oil on water. Dark parts stay dark.
        float turn = n.x*1.1 + n.y*.8 + vOwn.y*.7 + own*.4 - uTime*.17, hue = fract(turn*.5)*3.;
        vec3 oil = hue < 1. ? vec3(.42, .26, 1.) : hue < 2. ? vec3(.12, .72, 1.) : vec3(1., .34, .62);
        float bright = dot(o, vec3(.3, .6, .1));
        // They stay thin enough, and near enough the dye, to leave the set its own colour.
        vec3 stain = mix(oil, pure, .42);
        o = mix(o, stain*(.1 + min(bright, .24)*2.1), smoothstep(.56, .64, fract(turn*1.5))*uShimmer*.72*(shiny ? 1. : .75));
        // The seams burn in the set's own light, so line work keeps its colour, and the aura lights the foot of every plate.
        // It takes the place of the colour under it, because gold light added to blue steel is only grey.
        float run = .8 + .2*sin(vOwn.y*7. + vOwn.z*7. + own*6. - uTime*3.4), alight = min(1., uBurn);
        o = mix(o, uTint*.68*uBurn*run, alight*(1. - vStuff.z)*smoothstep(.27, .15, lay)*(shiny ? .78 : .45));
        o = mix(o, (uSeam + .03)*1.6*uBurn*run, vStuff.z*alight);
      }
      if (uGlint.x > 0.) o += vec3(1.5, 2., .8)*uGlint.y*smoothstep(.42, .05, abs(vW.y - (1. - uGlint.x)*2.8));
      if (uGone > 0. && ash < .1) o = uSeam*2.6;`,
  }, own)
  m.vertexColors = true
  return m
}
