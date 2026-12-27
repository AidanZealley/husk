import type { Area } from '../sim/area'
import { open } from '../sim/space'
import * as THREE from 'three'
import { PLAY_HEIGHT } from './framing'
import { F, R, U } from './view'
import { DANGER, MARKS, NOISE, shared } from './materials'
import { lit } from './temper'

export type Look = {
  palette: string[]
  sky: string
  exposure: number
  bloom: number
  dither: number
  vignette: number
  /** Light slanting across the whole view. `below` is its strength in a dungeon, if that is any different. */
  rays: { color: string; strength: number; below?: number }
  /** Light along the hero's edge, to stand out from this world. */
  rim: string
}

/** The layer for things floors do not reflect, such as marks that are for the player only. */
export const UNREFLECTED = 1
export { PLAY_HEIGHT }
const MARGIN = 2 // spare texels so sub-pixel scrolling never shows an edge
const MAX_PALETTE = 128
const hex = (s: string) => s.trim().split(/\s+/)
/** Accents that gear needs in every world, given to the scenery too so that their glow keeps its colour. */
const ACCENTS = hex('5f8f1e a6e22e e6ff9a 7a3fe0 a45cf0 dcb8ff ff6fa3 ffb8d2 148a78 2fe0c0')
/** Attack warnings, dark to light, so they stay the same red in every world. */
const WARNING = ['b31520', DANGER.slice(1), 'ffb4b5']
/** Colours only the hero is drawn with, so they can be as neutral as armour needs without greying the scenery. */
const WORN = hex(`0c0b11 191820 292833 3d3c4a 585768 7d7c8e adabb9 e4e2ea ffffff
  3a2a26 5f473c 8c6f58 c2a684 ecdcba  242c17 3f5122 667d30  5c181c 98292b ff5a1e ff8f2e ffc04a
  34150f 63291a 8a4a2c c0713f ea9c63 ffd0a2  47290f 7a5019 b5832a e6b647 ffd873 fff1c0
  0d212d 163040 204357 31586b 4f788a 799eac
  12172a 1f2946 34456c 54709d 87a6cb bfd6ee  25c8ee 98f0ff 6cb4ff b8dcff ecf7ff
  0c4f48 128070 3fb59c 54e2bc b9fff0  8c7bff cbbcff ff9fca ffd9ea`)

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
quad.frustumCulled = false
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

const pass = (fragment: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0,1); }',
    fragmentShader: `varying vec2 vUv;\n${fragment}`,
  })

const OKLAB = `
vec3 lab(vec3 c){
  vec3 l = pow(max(mat3(.4122214708,.2119034982,.0883024619,.5363325363,.6806995451,.2817188376,.0514459929,.1073969566,.6299787005)*c,0.),vec3(1./3.));
  return mat3(.2104542553,1.9779984951,.0259040371,.7936177850,-2.4285922050,.7827717662,-.0040720468,.4505937099,-.8086757660)*l; }`

/** Low-res render -> outlines, bloom, rays -> palette -> whole-pixel upscale. */
export class Pipeline {
  readonly renderer: THREE.WebGLRenderer
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  private mirrorCam = this.camera.clone()
  private frames = 0
  private scene = new THREE.Scene()
  private unmirrored: THREE.Object3D[] = []
  private mirrorY: number | null = 0
  private lamps: THREE.PointLight[] = []
  /** Turned off one at a time by the speed test, to find what a machine struggles with. */
  readonly enabled = { mirror: true, lampShadow: true, bloom: true }
  private rows = 360
  private play = PLAY_HEIGHT
  private height = PLAY_HEIGHT
  private scale = 1
  private w = 1
  private h = 1
  private main = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  })
  private mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  private glare = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  private blurA = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  private blurB = this.blurA.clone()
  private wideA = this.blurA.clone()
  private wideB = this.blurA.clone()
  private final = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })

  /** What glows. A hero whose temper makes them glow does so all over, so the light round them follows whatever shape they are. */
  private bright = pass(
    `uniform sampler2D t; uniform vec3 uTint; uniform float uSpill; void main(){ vec4 s=texture2D(t,vUv); vec3 c=s.rgb; float l=max(c.r,max(c.g,c.b));
      gl_FragColor=vec4(min(c,vec3(3.2))*smoothstep(1.05,2.2,l)+uTint*uSpill*step(1.5,s.a)*step(s.a,2.5),1); }`,
    { t: { value: null }, uTint: lit.uTint, uSpill: lit.uSpill },
  )
  private blur = pass(
    `uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=vec3(0); float s=0.;
      for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); c+=texture2D(t,vUv+d*float(i)).rgb*k; s+=k; } gl_FragColor=vec4(c/s,1); }`,
    { t: { value: null }, d: { value: new THREE.Vector2() } },
  )
  /** The top row is each colour in a space where distance matches how different they look, and the bottom row is what is drawn. */
  private palette = new THREE.DataTexture(new Float32Array(MAX_PALETTE * 8), MAX_PALETTE, 2, THREE.RGBAFormat, THREE.FloatType)
  private grade = pass(
    `uniform sampler2D tC,tD,tB,tW; uniform vec2 px,cam; uniform float zoom,uTime,exposure,bloom,dither,vig,rayS; uniform vec3 rayC;
     uniform highp sampler2D pal; uniform int palN,palAll; uniform vec3 rim; uniform float uSpill,drain,wane,beat; uniform vec2 hub; ${NOISE} ${OKLAB}
     float dep(vec2 o){ return texture2D(tD,vUv+o*px).r*99.9; }
     float bayer(ivec2 p){ int x=p.x&3,y=p.y&3; int v=((x^y)&1)*8+(y&1)*4+(((x^y)>>1)&1)*2+((y>>1)&1); return (float(v)+.5)/16.-.5; }
     void main(){
       vec4 s=texture2D(tC,vUv); vec3 c=s.rgb;
       if(s.a<-.5){ gl_FragColor=vec4(c,1); return; }
       float d=dep(vec2(0)), r=dep(vec2(1,0)), l=dep(vec2(-1,0)), u=dep(vec2(0,1)), b=dep(vec2(0,-1));
       // Depth is linear under an orthographic camera, so flat faces have zero second derivative and creases do not.
       float drop=max(max(r,l),max(u,b))-d;
       float crease=max(r+l-2.*d,u+b-2.*d)*zoom;
       // The hero is lit along the edge and has a dark line around them, whatever is behind.
       vec4 near=vec4(r,l,u,b), mark=vec4(texture2D(tC,vUv+vec2(px.x,0)).a,texture2D(tC,vUv-vec2(px.x,0)).a,texture2D(tC,vUv+vec2(0,px.y)).a,texture2D(tC,vUv-vec2(0,px.y)).a);
       vec4 big=step(3.5,mark), own=step(1.5,mark)-big;
       bool boss=s.a>3.5, hero=s.a>1.5&&!boss;
       if(hero){
         vec4 bare=(1.-own)*step(d,near);
         // Light falls from the upper left, so the edge says which way is up instead of drawing one even line round everything.
         float lit=max(bare.z,max(bare.y*.55,bare.x*.3))*(1.-smoothstep(1.,1.3,max(c.r,max(c.g,c.b))));
         vec4 fold=own*step(near+.1,vec4(d));
         c*=1.-.22*max(max(fold.x,fold.y),max(fold.z,fold.w));
         c=mix(c,rim*.55+c*2.4,lit);
         // What lies about has a pale rim all round, or brown gear on a brown floor would be lost.
         if(s.a>3.1) c=mix(c,rim*1.1,.85*max(max(bare.x,bare.y),max(bare.z,bare.w)));
       } else if(dot(own,step(near+.03,vec4(d)))>0.) c*=.1;
       // A boss gets the same, but dimmer, so that the hero in front of it still reads first.
       else if(boss){
         vec4 bare=(1.-big)*step(d,near);
         float lit=max(bare.z,max(bare.y*.5,bare.x*.25))*(1.-smoothstep(1.,1.3,max(c.r,max(c.g,c.b))));
         vec4 fold=big*step(near+.16,vec4(d));
         c*=1.-.55*max(max(fold.x,fold.y),max(fold.z,fold.w));
         c=mix(c,rim*.3+c*1.9,lit*.85);
       } else if(dot(big,step(near+.03,vec4(d)))>0.) c*=.1;
       else
       if(s.a>.5){
         if(drop>.45) c*=.42;
         else c*=1.+.55*smoothstep(.028,.05,crease)-.3*smoothstep(.04,.09,-min(r+l-2.*d,u+b-2.*d)*zoom);
       }
       c+=(texture2D(tB,vUv).rgb*.5+texture2D(tW,vUv).rgb*.45)*bloom*(boss?.45:hero?.3/(1.+uSpill*9.):1.); // their own glow would wash out dark armour
       vec2 wp=(gl_FragCoord.xy+cam);
       float a=dot(wp,normalize(vec2(1.,-.62)));
       float ray=smoothstep(.45,.95,vn(vec2(a*.035,uTime*.05)))*.7+smoothstep(.5,.9,vn(vec2(a*.11,uTime*.08+9.)))*.4;
       c+=rayC*ray*rayS*smoothstep(.15,1.15,vUv.y*.8+vUv.x*.4);
       c*=1.-vig*smoothstep(.35,.95,length((vUv-.5)*vec2(1.25,1.)));
       // Where a blow is about to land is the same red whatever floor, light or effect it meets. It may only become one of the warning colours, which
       // come last in the palette, or orange stone would pull it to orange. Only what is all but white on top of it, such as the flash of a blow,
       // keeps its own colour. The rest of a warning is a faint tint of the floor, and stays one.
       float lies=s.a<1.5?fract(s.a)/${MARKS.warning}:0.; bool danger=lies>.5&&lies<5.&&min(c.g,c.b)<c.r*.7;
       c=1.-exp(-c*exposure);
       if(danger) c.gb=min(c.gb,vec2(.05,.07));
       vec3 L=lab(c); L.x+=bayer(ivec2(wp))*dither*(hero||boss?.4:1.);
       int n=hero||boss?palAll:palN;
       float best=1e9; int pick=0;
       for(int i=danger?n-${WARNING.length}:0;i<n;i++){ vec3 q=L-texelFetch(pal,ivec2(i,0),0).rgb; float e=dot(q*vec3(1.,1.35,1.35),q); if(e<best){best=e;pick=i;} }
       vec3 o=texelFetch(pal,ivec2(pick,1),0).rgb;
       // Both are laid over the finished colours in whole steps, so they are as coarse as the picture. The colour goes from the edges in, and the hero keeps theirs.
       if(drain>0.&&!hero){ vec2 q=vUv-hub; q.x*=px.y/px.x; float left=mix(1.35,-.3,drain)-length(q)+(vn(wp*.04)-.5)*.3+bayer(ivec2(wp))*.22; // The light they are taken apart in is all that stays as it was.
         if(left<0.&&!(length(q)<.24&&c.r>.62&&c.g>.55)) o=vec3(dot(o,vec3(.3,.59,.11)))*vec3(.8,.84,.98)*(left<-.35?.8:.92); }
       // The red of health, never over a warning.
       if(wane>0.&&!danger){ vec2 e=pow(abs(vUv*2.-1.),vec2(2.6)); float in_=length(e)+(fbm(gl_FragCoord.xy*.03+vec2(0.,uTime*.15))-.5)*.75-mix(1.45,.5,wane)+.12*beat+bayer(ivec2(gl_FragCoord.xy))*.3;
         if(in_>0.) o=in_>.62?mix(o,vec3(.16,.012,.035),.9):in_>.3?mix(o,vec3(.42,.03,.07),.75):mix(o,vec3(.72,.09,.12),.42); }
       gl_FragColor=vec4(o,1); }`,
    {
      tC: { value: this.main.texture }, tD: { value: this.main.depthTexture },
      tB: { value: this.blurA.texture }, tW: { value: this.wideA.texture },
      px: { value: new THREE.Vector2() }, cam: { value: new THREE.Vector2() }, zoom: { value: 1 }, uTime: shared.uTime,
      exposure: { value: 1 }, bloom: { value: 1 }, dither: { value: 0 }, vig: { value: 0 }, rayS: { value: 0 },
      rayC: { value: new THREE.Color() },
      pal: { value: this.palette },
      uSpill: lit.uSpill, drain: { value: 0 }, wane: { value: 0 }, beat: { value: 0 }, hub: { value: new THREE.Vector2(0.5, 0.5) },
      palN: { value: 0 }, palAll: { value: 0 }, rim: { value: new THREE.Color() },
    },
  )
  private blit = pass(
    `uniform sampler2D t; uniform vec2 size,offset; uniform float scale;
     void main(){ vec2 p=floor((gl_FragCoord.xy+offset)/scale)+${MARGIN / 2}.; gl_FragColor=vec4(texture2D(t,(p+.5)/size).rgb,1); }`,
    { t: { value: this.final.texture }, size: { value: new THREE.Vector2() }, offset: { value: new THREE.Vector2() }, scale: { value: 1 } },
  )

  constructor(canvas: HTMLCanvasElement) {
    this.camera.layers.enable(UNREFLECTED)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.localClippingEnabled = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.BasicShadowMap
    this.renderer.shadowMap.autoUpdate = false
    shared.uReflect.value = this.mirror.texture
    this.resize()
    addEventListener('resize', () => this.resize())
  }

  /** `play` is how many world units the canvas shows at the size things have in play, which is fewer when it fills less than the window. */
  setRows(rows: number, play = PLAY_HEIGHT) {
    this.rows = rows
    this.play = play
    this.resize()
  }

  setLook(k: Look) {
    const u = this.grade.uniforms
    const shown = [...k.palette, ...ACCENTS, ...WARNING]
    const all = [...shown, ...WORN]
    all.forEach((code, i) => {
      const c = new THREE.Color('#' + code)
      const data = this.palette.image.data as Float32Array
      data.set(oklab(c).toArray(), i * 4)
      data.set(c.convertLinearToSRGB().toArray(), (MAX_PALETTE + i) * 4)
    })
    this.palette.needsUpdate = true
    u.palN.value = shown.length
    u.palAll.value = all.length
    u.rim.value.set(k.rim)
    u.exposure.value = k.exposure
    u.bloom.value = k.bloom
    u.dither.value = k.dither
    u.vig.value = k.vignette
    u.rayC.value.set(k.rays.color)
    this.setRays(k)
    this.renderer.setClearColor(k.sky, 1)
    shared.uAbyss.value.set(k.sky)
  }

  /**
   * How the player is: `drain` is how much of the colour has left the world, `wane` how far the red at the edges has closed in, and `beat` how hard their heart
   * is beating this moment, all from 0 to 1. `x` and `y` are where they stand in the window.
   */
  fade(drain: number, wane: number, beat: number, [x, y]: number[]) {
    const u = this.grade.uniforms
    ;[u.drain.value, u.wane.value, u.beat.value] = [drain, wane, beat]
    u.hub.value.set(x / innerWidth, 1 - y / innerHeight)
  }

  setRays({ rays }: Look, deep = false) { this.grade.uniforms.rayS.value = deep ? rays.below ?? rays.strength : rays.strength }

  private resize() {
    const dpr = devicePixelRatio
    const { clientWidth, clientHeight } = this.renderer.domElement
    const cw = Math.max(1, Math.round(clientWidth * dpr))
    const ch = Math.max(1, Math.round(clientHeight * dpr))
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(cw, ch, false)
    this.scale = Math.max(1, Math.round(ch / this.rows))
    this.w = Math.ceil(cw / this.scale) + MARGIN
    this.h = Math.ceil(ch / this.scale) + MARGIN
    this.main.setSize(this.w, this.h)
    this.final.setSize(this.w, this.h)
    this.mirror.setSize(this.w >> 1, this.h >> 1)
    for (const t of [this.glare, this.blurA, this.blurB]) t.setSize(this.w >> 1, this.h >> 1)
    for (const t of [this.wideA, this.wideB]) t.setSize(this.w >> 3, this.h >> 3)
    this.grade.uniforms.px.value.set(1 / this.w, 1 / this.h)
    this.blit.uniforms.size.value.set(this.w, this.h)
    this.blit.uniforms.scale.value = this.scale
    this.zoom(this.height)
  }

  private texel() {
    return this.height / (this.renderer.domElement.height / this.scale)
  }

  /** World units visible from top to bottom. Pixels stay the same size, so a smaller view draws things with more of them. */
  get view() {
    return this.height
  }

  /** World units visible across and from top to bottom. */
  get extent() {
    return [this.w * this.texel(), this.height]
  }

  zoom(height: number) {
    this.height = height
    // Creases are found from how fast depth changes per pixel, which shrinks as the view does.
    this.grade.uniforms.zoom.value = this.play / height
    const texel = this.texel()
    for (const c of [this.camera, this.mirrorCam]) {
      c.right = (this.w * texel) / 2
      c.left = -c.right
      c.top = (this.h * texel) / 2
      c.bottom = -c.top
      c.updateProjectionMatrix()
    }
  }

  surface?: Area

  /** Client pixel -> point on the ground plane. */
  ground(clientX: number, clientY: number, focus: THREE.Vector3, out: THREE.Vector3) {
    const k = this.height / innerHeight
    out.copy(focus).addScaledVector(R, (clientX - innerWidth / 2) * k).addScaledVector(U, (innerHeight / 2 - clientY) * k)
    out.addScaledVector(F, -out.y / F.y)
    const area = this.surface, terrain = area?.terrain
    if (!area || !terrain) return out
    // Meet the nearest tread or riser first. Beyond an edge, aim at the focus plane.
    const base = out.clone()
    for (let i = terrain.steps; i >= 0; i--) {
      const y = i * terrain.rise
      out.copy(base).addScaledVector(F, y / F.y)
      if (open(area, out) && terrain.height(out) >= y) return out
    }
    return out.copy(base).addScaledVector(F, focus.y / F.y)
  }

  /** Point on the ground plane, or some way above it -> client pixel. */
  locate(x: number, z: number, focus: THREE.Vector3, y = 0) {
    const k = innerHeight / this.height
    const p = new THREE.Vector3(x, y + (this.surface?.terrain?.height({ x, z }) ?? 0), z).sub(focus)
    return [innerWidth / 2 + p.dot(R) * k, innerHeight / 2 - p.dot(U) * k]
  }

  /** Window pixels up to something that is this share of the window high in ordinary play, for words that float over a body. */
  rise(share: number) {
    return (innerHeight * share * PLAY_HEIGHT) / this.height
  }

  private run(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    quad.material = m
    this.renderer.setRenderTarget(target)
    this.renderer.render(quad, quadCam)
  }

  private blurInto(src: THREE.Texture, a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget) {
    this.blur.uniforms.t.value = src
    this.blur.uniforms.d.value.set(1 / a.width, 0)
    this.run(this.blur, b)
    this.blur.uniforms.t.value = b.texture
    this.blur.uniforms.d.value.set(0, 1 / a.height)
    this.run(this.blur, a)
  }

  /** Takes over drawing a finished scene. */
  open(scene: THREE.Scene, mirrorY: number | null, unmirrored: THREE.Object3D[]) {
    this.scene = scene
    this.surface = undefined
    this.mirrorY = mirrorY
    this.unmirrored = unmirrored
    // It is drawn several times a frame but only moves once, so `render` updates it.
    scene.matrixWorldAutoUpdate = false
    this.lamps = []
    // Left alone, three draws every shadow with one material, and prepares it again each time the kind of mesh changes.
    const kinds = new Map<string, [THREE.Material, THREE.Material]>()
    scene.traverse((o) => {
      if (o instanceof THREE.PointLight && o.castShadow) {
        o.shadow.autoUpdate = false
        this.lamps.push(o)
      }
      if (!(o instanceof THREE.Mesh) || !o.castShadow || o.customDepthMaterial) return
      const kind = o instanceof THREE.SkinnedMesh ? 'skinned' : o instanceof THREE.InstancedMesh ? `instanced ${!!o.instanceColor}` : 'plain'
      if (!kinds.has(kind)) kinds.set(kind, [new THREE.MeshDepthMaterial(), new THREE.MeshDistanceMaterial()])
      ;[o.customDepthMaterial, o.customDistanceMaterial] = kinds.get(kind)!
    })
  }

  /** Compiles every shader without holding up the page, where the browser can. Drawing before it is done waits for the rest. */
  async compile() {
    const r = this.renderer
    // A shader also depends on what it draws into.
    r.setRenderTarget(this.main)
    const jobs: Promise<unknown>[] = [r.compileAsync(this.scene, this.camera)]
    for (const m of [this.bright, this.blur, this.grade, this.blit]) {
      if (m === this.blit) r.setRenderTarget(null)
      quad.material = m
      jobs.push(r.compileAsync(quad, quadCam))
    }
    await Promise.all(jobs)
    // Three only makes a shadow's shader once something stands in that light. The first fire may be far away, and lighting it must not stall a fight.
    const culled: THREE.Object3D[] = []
    this.scene.traverse((o) => { if (o.castShadow && o.frustumCulled) culled.push(o) })
    for (const o of culled) o.frustumCulled = false
    for (const l of this.lamps) l.shadow.needsUpdate = true
    r.setRenderTarget(this.main)
    r.render(this.scene, this.camera)
    for (const o of culled) o.frustumCulled = true
  }

  render(focus: THREE.Vector3, time: number) {
    const { scene, mirrorY, unmirrored } = this
    const texel = this.texel()
    shared.uTime.value = time
    // Snap the camera to whole texels so pixels never crawl, and hand the remainder to the upscale.
    const a = focus.dot(R) / texel
    const b = focus.dot(U) / texel
    const sa = Math.floor(a)
    const sb = Math.floor(b)
    this.camera.position.set(0, 0, 0)
      .addScaledVector(R, sa * texel).addScaledVector(U, sb * texel).addScaledVector(F, focus.dot(F) - 45)
    this.camera.up.copy(U)
    this.camera.lookAt(this.camera.position.clone().add(F))

    const m = this.mirrorCam
    m.position.copy(this.camera.position)
    m.position.y = 2 * (mirrorY ?? 0) - m.position.y
    m.up.set(U.x, -U.y, U.z)
    m.lookAt(m.position.x + F.x, m.position.y - F.y, m.position.z + F.z)
    m.updateMatrixWorld()
    shared.uReflectM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(m.projectionMatrix).multiply(m.matrixWorldInverse)

    scene.updateMatrixWorld()
    const r = this.renderer
    r.shadowMap.needsUpdate = true
    // A lamp's shadow is six renders. A slight delay is invisible under flickering firelight, so it refreshes every third frame.
    if (this.enabled.lampShadow && this.frames % 3 === 0) for (const l of this.lamps) l.shadow.needsUpdate = true
    this.frames++
    // A surface cannot sample the texture it is being drawn into, so mirrors sit out this pass.
    for (const o of unmirrored) o.visible = false
    if (this.enabled.mirror && mirrorY !== null) {
      r.setRenderTarget(this.mirror)
      r.render(scene, m)
    }
    for (const o of unmirrored) o.visible = true
    r.setRenderTarget(this.main)
    r.render(scene, this.camera)

    if (this.enabled.bloom) this.glow()
    this.grade.uniforms.cam.value.set(sa, sb)
    this.run(this.grade, this.final)
    this.blit.uniforms.offset.value.set((a - sa) * this.scale, (b - sb) * this.scale)
    this.run(this.blit, null)
  }

  private glow() {
    this.bright.uniforms.t.value = this.main.texture
    this.run(this.bright, this.glare)
    this.blurInto(this.glare.texture, this.blurA, this.blurB)
    this.blurInto(this.blurA.texture, this.wideA, this.wideB)
  }
}

function oklab(c: THREE.Color) {
  const l = Math.cbrt(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b)
  const m = Math.cbrt(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b)
  const s = Math.cbrt(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b)
  return new THREE.Vector3(
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  )
}
